// SPDX-License-Identifier: GPL-3.0-or-later
import {upstreamEffects} from './upstream-catalog.js';

export const EVENTS = Object.freeze({
    open: 'Opening', close: 'Closing', minimize: 'Minimizing',
    restore: 'Restoring', maximize: 'Maximizing', unmaximize: 'Unmaximizing',
});
const windowEvents = Object.keys(EVENTS).slice(0, 4);
const geometryEvents = ['maximize', 'unmaximize'];

const number = (label, value, min, max, step) => ({label, default: value, type: 'd', min, max, step});
const geometry = (name, description, duration, params = {}) =>
    ({name, description, duration, params, events: geometryEvents, category: 'Geometry'});

export const EFFECTS = Object.freeze({
    ...Object.fromEntries(Object.entries(upstreamEffects).map(([id, definition]) =>
        [id, {...definition, events: windowEvents}])),
    'magic-lamp': {
        name: 'Magic Lamp', category: 'Geometry', duration: 420,
        description: 'Draws the window toward its taskbar icon, or reverses from the same location.',
        events: ['minimize', 'restore'],
        params: {'squeeze': number('Funnel strength', 0.7, 0, 1, .05)},
    },
    smooth: geometry('Smooth Scale', 'Interpolates the window bounds with an ease-out curve.', 260),
    spring: geometry('Spring', 'Overshoots the target bounds once, then settles.', 350,
        {bounce: number('Overshoot', 1.3, .2, 2.5, .05)}),
    'fade-scale': geometry('Fade and Scale', 'Blends the old and new window textures as the bounds move.', 280,
        {fade: number('Crossfade', 1, .2, 1, .05)}),
    elastic: geometry('Elastic', 'Uses a damped oscillation to settle at the new bounds.', 430,
        {bounce: number('Elasticity', 1, .2, 1.6, .05)}),
    'geometry-glow': geometry('Edge Glow', 'Highlights the transitioning bounds with a GPU-rendered rim.', 310,
        {intensity: number('Glow intensity', .45, 0, 1, .05),
            color: {type: 's', label: 'Glow color', default: '#8dbaff'}}),
});

export const MODES = Object.freeze({default: 'System Default', none: 'No Animation', random: 'Random Pool'});
export const EASINGS = Object.freeze({natural: 'Effect Default', linear: 'Linear', ease: 'Ease In and Out', out: 'Ease Out'});
export const DEFAULT_SELECTIONS = Object.freeze({
    open: 'glide', close: 'glide', minimize: 'magic-lamp', restore: 'magic-lamp',
    maximize: 'smooth', unmaximize: 'smooth',
});

export const compatible = (id, event) => Object.hasOwn(EFFECTS, id) && EFFECTS[id].events.includes(event);
export const effectsFor = event => Object.keys(EFFECTS).filter(id => compatible(id, event))
    .sort((a, b) => EFFECTS[a].name.localeCompare(EFFECTS[b].name));
export const supportedChoices = event => [...Object.keys(MODES), ...effectsFor(event)];

export function incompatibility(id, event) {
    if (compatible(id, event))
        return '';
    if (EFFECTS[id].module)
        return 'This shader uses window visibility as its progress. Geometry changes keep the window visible.';
    if (id === 'magic-lamp')
        return 'Magic Lamp needs a taskbar destination and runs when minimizing or restoring.';
    return 'This transition interpolates old and new window bounds during maximization.';
}
