// SPDX-License-Identifier: GPL-3.0-or-later
import {compatible, EFFECTS, EVENTS} from './catalog.js';

function asOverride({id, duration, easing, params, seed}) {
    return {selection: id, duration, effects: Object.hasOwn(EFFECTS, id) ? {[id]: {easing, params, seed}} : {}};
}

export function planPreview(event, resolve, makeSeed = () => Math.floor(Math.random() * 2147483648)) {
    if (!Object.hasOwn(EVENTS, event))
        throw new Error('Unknown preview event.');
    const selected = resolve(event);
    const effect = EFFECTS[selected.id];
    const seed = effect?.seed && selected.seed === undefined ? makeSeed() : selected.seed;
    const override = asOverride({...selected, seed});
    const overrides = {open: override, close: override};
    for (const step of ['open', 'close']) {
        if (effect && !compatible(selected.id, step))
            overrides[step] = asOverride(resolve(step));
    }
    for (const step of effect?.events ?? [event])
        overrides[step] = override;
    return {effect: selected.id, overrides};
}
