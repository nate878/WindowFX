#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
set -euo pipefail
cd -- "$(dirname -- "$0")/.."

sandbox=$(mktemp -d)
trap 'rm -rf -- "$sandbox"' EXIT
assets="$sandbox/assets"
bin="$sandbox/bin"
mkdir -p "$assets" "$bin"
./scripts/release "$assets"
./scripts/build --store "$assets/store.zip"
(cd "$assets" && sha256sum --quiet --check SHA256SUMS)

python3 - "$assets" <<'PY'
import json
from pathlib import Path
import re
import sys
from xml.etree import ElementTree
from zipfile import ZipFile

assets = Path(sys.argv[1])
with ZipFile(assets / 'store.zip') as store, ZipFile(assets / 'windowfx@windowfx.dev.zip') as standalone:
    assert store.testzip() is None
    assert set(standalone.namelist()) - set(store.namelist()) == {'REUSE.toml'}
    assert set(store.namelist()) <= {
        'extension.js', 'prefs.js', 'studio.js', 'metadata.json', 'LICENSE',
        *(name for name in store.namelist() if name.startswith(('src/', 'resources/', 'schemas/', 'LICENSES/'))),
    }
    for name in standalone.namelist():
        if name not in {'REUSE.toml', 'metadata.json', 'src/protocol.js'}:
            assert store.read(name) == standalone.read(name), name
    metadata = json.loads(store.read('metadata.json'))
    assert metadata['uuid'] == 'windowfx@windowfx.dev'
    assert metadata['shell-version'] == ['46'] and 'version' not in metadata
    assert re.search(rb'<method name="Metrics">', standalone.read('src/protocol.js'))
    assert not re.search(rb'<method name="Metrics">', store.read('src/protocol.js'))
    xml_files = [name for name in store.namelist() if name.startswith('schemas/') and name.endswith('.xml')]
    for name in xml_files:
        schema = ElementTree.fromstring(store.read(name)).find('schema')
        assert schema.attrib['id'].startswith('org.gnome.shell.extensions.')
        assert Path(name).name == schema.attrib['id'] + '.gschema.xml'
        assert 'path' not in schema.attrib or schema.attrib['path'].startswith('/org/gnome/shell/extensions/')
    assert all(name.endswith(('.js', '.xml', '.compiled', '.gresource', '.md', '.json', '.txt', 'LICENSE'))
               for name in store.namelist())
    assert 'resources/credits/Upstream.md' in store.namelist()
PY

cat > "$bin/gnome-shell" <<'MOCK'
#!/bin/sh
printf 'GNOME Shell 46.0\n'
MOCK
cat > "$bin/gnome-extensions" <<'MOCK'
#!/bin/sh
test "$1" = list
MOCK
cat > "$bin/dconf" <<'MOCK'
#!/bin/sh
printf "[/]\nconfiguration='{}'\n"
MOCK
cat > "$bin/curl" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
while [[ "$1" != -o ]]; do shift; done
case "$3" in
    */releases/latest)
        printf '{"tag_name":"%s","assets":[{"name":"SHA256SUMS"},{"name":"windowfx@windowfx.dev.zip"}]}' "$WINDOWFX_TEST_TAG" > "$2"
        ;;
    */releases/download/"$WINDOWFX_TEST_TAG"/SHA256SUMS)
        if [[ "${WINDOWFX_TEST_CORRUPTED:-false}" == true ]]; then
            printf '%064d  windowfx@windowfx.dev.zip\n' 0 > "$2"
        else
            cp -- "$WINDOWFX_TEST_ASSETS/SHA256SUMS" "$2"
        fi
        ;;
    */releases/download/"$WINDOWFX_TEST_TAG"/windowfx@windowfx.dev.zip)
        cp -- "$WINDOWFX_TEST_ASSETS/windowfx@windowfx.dev.zip" "$2"
        ;;
    *) exit 1 ;;
esac
MOCK
chmod +x "$bin/"*
export PATH="$bin:$PATH" WINDOWFX_TEST_ASSETS="$assets"
export WINDOWFX_TEST_TAG
WINDOWFX_TEST_TAG=$(python3 -c "import json; print('v' + json.load(open('metadata.json'))['version-name'])")
export XDG_DATA_HOME="$sandbox/data" XDG_STATE_HOME="$sandbox/state"
installer="$assets/install-windowfx.sh"
destination="$XDG_DATA_HOME/gnome-shell/extensions/windowfx@windowfx.dev"
bash "$installer" --latest
cmp metadata.json "$destination/metadata.json"
bash "$installer" --latest
backup=$(find "$XDG_STATE_HOME/windowfx" -name 'previous-*' -type d)
test -s "$backup/extension.zip" && test -s "$backup/settings-v1.dconf" && test -s "$backup/settings-v1.1.dconf"
if WINDOWFX_TEST_CORRUPTED=true bash "$installer" --latest > "$sandbox/corrupted.log" 2>&1; then
    printf 'A bad SHA-256 digest was accepted.\n' >&2
    exit 1
fi
grep -Fq 'failed SHA-256 verification' "$sandbox/corrupted.log"
cmp metadata.json "$destination/metadata.json"
printf 'Release manifest, store contents, latest install, upgrade backup, and digest rejection passed.\n'
