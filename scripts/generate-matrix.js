// SPDX-License-Identifier: GPL-3.0-or-later
import {EFFECTS, EVENTS} from '../src/catalog.js';

console.log('# Effect compatibility\n');
console.log('Each event also offers System Default, No Animation and a weighted Random Pool.\n');
console.log('| Effect | ' + Object.values(EVENTS).join(' | ') + ' |');
console.log('| --- | ' + Object.keys(EVENTS).map(() => '---').join(' | ') + ' |');
for (const item of Object.values(EFFECTS).sort((a, b) => a.name.localeCompare(b.name)))
    console.log('| ' + item.name + ' | ' + Object.keys(EVENTS).map(event => item.events.includes(event) ? 'Yes' : '—').join(' | ') + ' |');

console.log(`
Visibility shaders use the Burn My Windows opening direction for open and restore and its closing direction for close and minimize. They require a usable compositor texture. The real window stays alive until the owned operation completes.

Magic Lamp requires a taskbar, dock, or monitor-edge destination. The geometry transitions interpolate actual old and new bounds. Edge Glow adds a shader that keeps the window visible throughout that interpolation.

Focus raising, fullscreen transitions, half-tiling and interactive resizing follow GNOME Shell.
`);
