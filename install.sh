#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
set -euo pipefail
umask 077

if (( EUID == 0 )); then
    printf 'Run the installer as your desktop user without sudo.\n' >&2
    exit 1
fi
uuid=windowfx@windowfx.dev
here=$(cd -- "$(dirname -- "$0")" && pwd)
enable=false
latest=false
archive=
while (( $# )); do
    case "$1" in
        --enable) enable=true ;;
        --latest) latest=true ;;
        --rollback)
            if [[ -n "$archive" || $# -lt 2 || ! -d "$2" ]]; then
                printf 'Pass the previous-version backup directory to --rollback.\n' >&2
                exit 2
            fi
            archive="$2/extension.zip"
            shift
            ;;
        -h|--help)
            printf 'Usage: %s [--enable] [--latest | extension.zip]\n       %s --rollback BACKUP_DIRECTORY\n' "$0" "$0"
            exit
            ;;
        -*) printf 'Unknown option %s\n' "$1" >&2; exit 2 ;;
        *)
            if [[ -n "$archive" ]]; then
                printf 'Pass one WindowFX archive.\n' >&2
                exit 2
            fi
            archive=$1
            ;;
    esac
    shift
done
if "$latest" && [[ -n "$archive" ]]; then
    printf 'Use --latest by itself or supply a local archive.\n' >&2
    exit 2
fi
if ! "$latest" && [[ -z "$archive" ]]; then
    archive="$here/$uuid.zip"
    [[ -f "$archive" ]] || archive="$here/dist/$uuid.zip"
fi
version=$(gnome-shell --version)
if [[ ! "$version" =~ ^GNOME\ Shell\ 46([.[:space:]]|$) ]]; then
    printf 'WindowFX requires GNOME Shell 46. Detected %s.\n' "$version" >&2
    exit 1
fi
target="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$uuid"
state="${XDG_STATE_HOME:-$HOME/.local/state}/windowfx"
mkdir -p -- "$(dirname -- "$target")" "$state"
if [[ -L "$target" || ( -e "$target" && ! -d "$target" ) ]]; then
    printf 'The WindowFX installation path is not an ordinary directory.\n' >&2
    exit 1
fi
exec 9>"$state/install.lock"
flock -x 9
stage=$(mktemp -d "$(dirname -- "$target")/.windowfx-install.XXXXXXXX")
backup=
previous=
download=
success=false
disabled=()
cleanup() {
    local result=$?
    if [[ ! -e "$stage" && -d "$target" ]]; then
        success=true
    fi
    if ! "$success"; then
        if [[ -n "$previous" && -d "$previous" && ! -e "$target" ]]; then
            mv -- "$previous" "$target"
        fi
        for id in "${disabled[@]}"; do
            gnome-extensions enable "$id" || true
        done
        if (( result != 0 )); then
            printf 'WindowFX installation failed. No settings were changed.\n' >&2
        fi
    elif [[ -n "$previous" ]]; then
        rm -rf -- "$previous"
    fi
    rm -rf -- "$stage"
    if [[ -n "$download" ]]; then
        rm -rf -- "$download"
    fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
if "$latest"; then
    download=$(mktemp -d)
    fetch=(curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https'
        --connect-timeout 10 --max-time 120 --retry 2)
    printf 'Downloading the latest WindowFX release from GitHub.\n'
    "${fetch[@]}" -o "$download/release.json" https://api.github.com/repos/nate878/WindowFX/releases/latest
    tag=$(python3 - "$download/release.json" <<'PY'
import json
import re
import sys

with open(sys.argv[1]) as source:
    release = json.load(source)
tag = release.get('tag_name', '')
if not isinstance(tag, str) or not re.fullmatch(r'v[0-9]+\.[0-9]+\.[0-9]+', tag):
    sys.exit('GitHub did not return a stable WindowFX release tag.')
names = {asset['name'] for asset in release.get('assets', [])}
if not {'windowfx@windowfx.dev.zip', 'SHA256SUMS'} <= names:
    sys.exit('The latest release is missing the installable ZIP or its checksums.')
print(tag)
PY
    )
    archive="$download/$uuid.zip"
    base="https://github.com/nate878/WindowFX/releases/download/$tag"
    "${fetch[@]}" -o "$download/SHA256SUMS" "$base/SHA256SUMS"
    "${fetch[@]}" -o "$archive" "$base/$uuid.zip"
    python3 - "$archive" "$download/SHA256SUMS" <<'PY'
import hashlib
import re
import sys
from pathlib import Path

archive, manifest = map(Path, sys.argv[1:])
matches = [
    match[1] for line in manifest.read_text().splitlines()
    if (match := re.fullmatch(r'([0-9a-f]{64}) [ *](.+)', line)) and match[2] == archive.name
]
with archive.open('rb') as package:
    actual = hashlib.file_digest(package, 'sha256').hexdigest()
if matches != [actual]:
    sys.exit('The downloaded WindowFX ZIP failed SHA-256 verification.')
PY
    printf 'Verified WindowFX %s with SHA-256.\n' "$tag"
fi
if [[ ! -f "$archive" ]]; then
    printf 'WindowFX archive not found at %s\n' "$archive" >&2
    exit 1
fi
schema=$(python3 - "$archive" "$stage" "$uuid" <<'PY'
import json
import stat
import sys
from pathlib import PurePosixPath
from zipfile import ZipFile
archive, target, uuid = sys.argv[1:]
with ZipFile(archive) as package:
    names = set()
    total = 0
    for item in package.infolist():
        name = PurePosixPath(item.filename)
        total += item.file_size
        file_type = stat.S_IFMT(item.external_attr >> 16)
        if (name.is_absolute() or '..' in name.parts or '\\' in item.filename or
                str(name) != item.filename.rstrip('/') or file_type not in (0, stat.S_IFREG, stat.S_IFDIR) or
                str(name) in names or total > 50_000_000):
            sys.exit('Invalid path or size in the WindowFX archive.')
        names.add(str(name))
    metadata = json.loads(package.read('metadata.json'))
    if (metadata['uuid'] != uuid or metadata['shell-version'] != ['46'] or
            metadata['settings-schema'] not in ('org.gnome.shell.extensions.windowfx', 'dev.windowfx')):
        sys.exit('This archive is not WindowFX for GNOME Shell 46.')
    required = {'prefs.js', 'extension.js', 'studio.js', 'resources/windowfx.gresource', 'schemas/gschemas.compiled'}
    if not required.issubset(names):
        sys.exit('The WindowFX archive is incomplete.')
    package.extractall(target)
    print(metadata['settings-schema'])
PY
)
glib-compile-schemas --strict --dry-run "$stage/schemas"
gsettings --schemadir "$stage/schemas" list-keys "$schema" | grep -Fx 'configuration' >/dev/null
gresource list "$stage/resources/windowfx.gresource" | grep -Fx '/dev/windowfx/shaders/common.glsl' >/dev/null
printf 'Detected %s (%s)\n' "$version" "${XDG_SESSION_TYPE:-unknown session}"
if ! enabled=$(gnome-extensions list --enabled 2>/dev/null); then
    if [[ -e "$target" ]] || "$enable"; then
        printf 'Could not reach GNOME Shell. Log into GNOME to upgrade or enable WindowFX safely.\n' >&2
        exit 1
    fi
    printf 'Could not check active extensions. Check for conflicts in Extensions after login.\n'
fi
conflicts=()
while IFS= read -r id; do
    if [[ "$id" =~ [Bb]urn.?[Mm]y.?[Ww]indows|[Mm]agic.?[Ll]amp|[Ww]obbly.?[Ww]indows|[Ww]indow.?[Aa]nimation|[Aa]nimation.?[Tt]weaks ]]; then
        conflicts+=("$id")
    fi
done <<< "$enabled"
resolve=false
if (( ${#conflicts[@]} )); then
    printf 'Potential animation conflicts:\n  %s\n' "${conflicts[@]}"
    printf 'Choose [d]isable these extensions, [i]nstall without enabling WindowFX, or [c]ancel: '
    if ! read -r choice; then
        choice=c
    fi
    case "$choice" in
        d|D) resolve=true ;;
        i|I) enable=false ;;
        *) printf 'Installation cancelled.\n'; exit 0 ;;
    esac
fi
was_enabled=false
if grep -qxF "$uuid" <<< "$enabled"; then
    was_enabled=true
fi
if [[ -e "$target" ]]; then
    backup=$(mktemp -d "$state/previous-XXXXXXXX")
    dconf dump /dev/windowfx/ > "$backup/settings-v1.dconf"
    dconf dump /org/gnome/shell/extensions/windowfx/ > "$backup/settings-v1.1.dconf"
    python3 - "$target" "$backup/extension.zip" <<'PY'
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root, archive = map(Path, sys.argv[1:])
with ZipFile(archive, 'w', ZIP_DEFLATED) as package:
    for path in sorted(root.rglob('*')):
        if path.is_file() and not path.is_symlink():
            package.write(path, path.relative_to(root))
PY
    printf 'Backed up installed files and settings to %s\n' "$backup"
fi
if "$resolve"; then
    for id in "${conflicts[@]}"; do
        gnome-extensions disable "$id"
        disabled+=("$id")
    done
fi
if "$was_enabled"; then
    gnome-extensions disable "$uuid"
    disabled+=("$uuid")
fi
if [[ -n "$backup" ]]; then
    previous=$(mktemp -d "$(dirname -- "$target")/.windowfx-previous.XXXXXXXX")
    mv -T -- "$target" "$previous"
fi
mv -T -- "$stage" "$target"
success=true
printf 'Installed WindowFX in %s\n' "$target"
if "$enable" && [[ -z "$backup" ]] && gnome-extensions info "$uuid" >/dev/null 2>&1 &&
    gnome-extensions enable "$uuid"; then
    printf 'WindowFX enabled. Open Extensions to verify that it is active.\n'
else
    printf 'Log out and back in when convenient, then run:\n  gnome-extensions enable %s\n' "$uuid"
    if (( ${#conflicts[@]} )) && ! "$resolve"; then
        printf 'Disable the listed conflicts in Extensions before enabling WindowFX.\n'
    fi
fi
