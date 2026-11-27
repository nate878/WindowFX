#!/usr/bin/env python3
"""Build the runtime effect catalog and copy upstream reference frames from v49."""
import ast
import json
from pathlib import Path
import re
import shutil
import sys
import xml.etree.ElementTree as ET

upstream = Path(sys.argv[1])
project = Path(__file__).resolve().parents[1]
profile = ET.parse(next((upstream / 'schemas').glob('*-profile.gschema.xml')))
keys = {key.attrib['name']: key for key in profile.findall('.//key')}
controls = {}
for ui in (upstream / 'resources/ui/adw').glob('*.ui'):
    tree = ET.parse(ui)
    for obj in tree.findall('.//object'):
        if 'id' not in obj.attrib:
            continue
        adjustment = obj.find("./property[@name='adjustment']/object")
        if adjustment is None:
            continue
        data = {prop.attrib['name']: prop.text for prop in adjustment.findall('property')}
        if 'upper' in data:
            controls[obj.attrib['id']] = {
                'min': float(data.get('lower', 0)), 'max': float(data['upper']),
                'step': float(data.get('step-increment', 1)),
            }

categories = {
    'Motion': 'apparition doom focus glide pixel-wipe team-rocket',
    'Digital': 'energize-a energize-b glitch hexagon matrix pixel-wheel pixelate rgbwarp tv tv-glitch',
    'Particles': 'aura-glow broken-glass fire incinerate mushroom paint-brush portal snap trex wisps',
}
effects = {}
for source in sorted((upstream / 'src/effects').glob('*.js')):
    code = source.read_text()
    nick = re.search(r"static getNick\(\)\s*{\s*return '([^']+)'", code)[1]
    label = re.search(r"static getLabel\(\)\s*{\s*return _\('([^']+)'\)", code)[1]
    category = next(category for category, names in categories.items() if nick in names.split())
    names = sorted(keys, key=len, reverse=True)
    effect_ids = [ident for ident in (k.removesuffix('-enable-effect') for k in keys)
                  if ident + '-enable-effect' in keys]
    def belongs(key):
        return next((ident for ident in sorted(effect_ids, key=len, reverse=True)
                     if key.startswith(ident + '-')), None) == nick
    params = {}
    for key in names:
        if not belongs(key) or key.endswith(('-enable-effect', '-animation-time')):
            continue
        node = keys[key]
        kind = node.attrib['type']
        raw = node.findtext('default')
        default = {'b': lambda: raw == 'true', 's': lambda: ast.literal_eval(raw),
                   'd': lambda: float(raw), 'i': lambda: int(raw)}[kind]()
        entry = {
            'type': kind, 'default': default,
            'label': node.findtext('summary').removeprefix(label).strip(),
            'description': node.findtext('description'),
        }
        if kind in ('d', 'i'):
            entry.update(controls.get(key, {'min': min(0, default),
                                           'max': max(1, abs(default) * 4),
                                           'step': 1 if kind == 'i' else .01}))
        params[key] = entry
    preview_id = {'rgbwarp': 'rgb-warp'}.get(nick, nick)
    candidates = sorted((upstream / 'tests/references').glob(preview_id + '-close-*.png'))
    preview = None
    if candidates:
        preview = nick + '.png'
        shutil.copyfile(candidates[-1], project / 'resources/previews' / preview)
    effects[nick] = {
        'name': label, 'category': category, 'module': source.name,
        'description': {
          'Motion': 'Transforms the window silhouette with animated movement.',
          'Digital': 'Distorts the window image with a digital display or pixel effect.',
          'Particles': 'Reveals or dissolves the window with procedural detail.',
        }[category],
        'duration': int(keys[nick + '-animation-time'].findtext('default')),
        'preview': preview, 'seed': 'Math.random()' in code, 'params': dict(sorted(params.items())),
    }

output = project / 'src/upstream-catalog.js'
output.write_text('// SPDX-License-Identifier: CC0-1.0\n'
                  '// Adapted from Burn My Windows v49 by Simon Schneegans and contributors.\n'
                  '// Generated with scripts/import-catalog.py.\n'
                  + 'export const upstreamEffects = ' + json.dumps(effects, indent=2) + ';\n')
