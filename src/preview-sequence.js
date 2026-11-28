// SPDX-License-Identifier: GPL-3.0-or-later
import {compatible, EFFECTS, EVENTS} from './catalog.js';

const pairs = {
    open: ['open', 'close'], close: ['open', 'close'],
    minimize: ['open', 'minimize', 'restore'], restore: ['open', 'minimize', 'restore'],
    maximize: ['open', 'maximize', 'unmaximize'], unmaximize: ['open', 'maximize', 'unmaximize'],
};

export const previewEvents = event => pairs[event];

function asOverride(choice) {
    const {id, duration, easing, params, seed} = choice;
    return {selection: id, duration, effects: Object.hasOwn(EFFECTS, id) ? {[id]: {easing, params, seed}} : {}};
}

export function planPreview(event, configuredPair, resolve, makeSeed = () => Math.floor(Math.random() * 2147483648)) {
    if (!Object.hasOwn(EVENTS, event))
        throw new Error('Unknown preview event.');
    const selection = resolve(event);
    if (EFFECTS[selection.id]?.seed && selection.seed === undefined)
        selection.seed = makeSeed();
    return Object.fromEntries(previewEvents(event).map(step => {
        const sharesEffect = compatible(selection.id, step) ||
            (step !== 'open' && ['default', 'none'].includes(selection.id));
        const useSelection = step === event || (!configuredPair && sharesEffect);
        return [step, asOverride(useSelection ? selection : resolve(step))];
    }));
}

export function transitionSettled(event, state) {
    if (state.animating || state.pendingGeometry)
        return false;
    switch (event) {
    case 'open':
    case 'restore':
        return state.mapped && state.visible && !state.minimized;
    case 'close':
        return !state.mapped;
    case 'minimize':
        return state.mapped && state.minimized && !state.visible;
    case 'maximize':
        return state.mapped && state.maximized;
    case 'unmaximize':
        return state.mapped && !state.maximized;
    default:
        return false;
    }
}

export async function runPreview(event, transition, dwell, check) {
    const steps = previewEvents(event);
    for (const [index, step] of steps.entries()) {
        check();
        await transition(step);
        check();
        if (index < steps.length - 1)
            await dwell();
    }
}

// A new preview or Stop invalidates queued work immediately. The current operation
// reaches its next checkpoint before the successor can touch the shared test window.
export class PreviewQueue {
    pending = Promise.resolve();
    generation = 0;

    enqueue(run, replace = true) {
        const generation = replace ? ++this.generation : this.generation;
        const check = () => {
            if (generation !== this.generation)
                throw new PreviewCancelled();
        };
        const work = this.pending.then(() => {
            check();
            return run(check);
        });
        this.pending = work.catch(() => {});
        return work;
    }
}

export class PreviewCancelled extends Error {}
