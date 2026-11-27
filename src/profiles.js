// SPDX-License-Identifier: GPL-3.0-or-later
import {compatible, EFFECTS} from './catalog.js';
import {materialize, mergeTuning} from './config.js';

export class ProfileResolver {
    constructor(random = Math.random) {
        this.random = random;
        this.previous = new Map();
    }

    resolve(config, event, identity = [], scope = 'normal', preview) {
        if (!config.enabled && !preview)
            return {id: 'default'};
        const rule = preview ? null : identity.map(id => Object.hasOwn(config.rules, id) && config.rules[id]).find(Boolean);
        if (rule?.excluded || rule?.[scope]?.excluded)
            return {id: 'default'};
        const base = config.events[event];
        const override = rule?.[scope]?.events[event];
        let id = preview?.selection ?? override?.selection ?? base.selection;
        let vary = false;
        if (id === 'random') {
            const pool = config.pools[event];
            const history = preview ? 'preview:' + event : event;
            const candidates = Object.entries(pool.weights).filter(([effect]) =>
                compatible(effect, event) && (!pool.favoritesOnly || config.favorites.includes(effect)));
            const previous = this.previous.get(history);
            const eligible = pool.avoidRepeat && candidates.length > 1
                ? candidates.filter(([effect]) => effect !== previous) : candidates;
            const total = eligible.reduce((sum, [, weight]) => sum + weight, 0);
            let roll = this.random() * total;
            id = eligible.find(([, weight]) => (roll -= weight) < 0)?.[0] ?? eligible.at(-1)?.[0] ?? 'default';
            if (id !== 'default')
                this.previous.set(history, id);
            vary = pool.varyParams;
        }
        if (!compatible(id, event))
            return {id: id === 'none' ? 'none' : 'default'};
        const tuning = mergeTuning(base.effects[id], override?.effects[id], preview?.effects[id]);
        const choice = materialize(id, tuning, preview?.duration ?? override?.duration ?? base.duration);
        if (vary) {
            for (const [key, value] of Object.entries(choice.params)) {
                const spec = EFFECTS[id].params[key];
                if (spec.type === 's') {
                    const rgb = Math.floor(this.random() * 0x1000000).toString(16).padStart(6, '0');
                    const alpha = value.match(/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/)?.[1];
                    const opacity = alpha === undefined ? '' : Math.round(Number(alpha) * 255).toString(16).padStart(2, '0');
                    choice.params[key] = '#' + rgb + opacity;
                } else if (typeof value === 'number') {
                    const delta = Math.min((spec.max - spec.min) * .07, Math.abs(value) * .2);
                    const next = Math.max(spec.min, Math.min(spec.max, value + delta * (2 * this.random() - 1)));
                    choice.params[key] = spec.type === 'i' ? Math.round(next) : next;
                }
            }
        }
        return choice;
    }
}
