// SPDX-License-Identifier: GPL-3.0-or-later
import {compatible, EFFECTS, isGeometry} from './catalog.js';
import {eventPool, eventProfile, materialize} from './config.js';

export class ProfileResolver {
    constructor(random = Math.random) {
        this.random = random;
        this.previous = new Map();
    }

    resolve(config, event, identity = [], scope = 'normal', preview) {
        if (!config.enabled && !preview)
            return {id: 'default'};
        const ruleId = preview ? null : identity.find(id => Object.hasOwn(config.rules, id));
        const rule = ruleId ? config.rules[ruleId] : null;
        if (rule?.excluded || rule?.[scope]?.excluded)
            return {id: 'default'};
        const base = eventProfile(config, event);
        const override = rule?.[scope]?.events[event];
        let id = preview?.selection ?? override?.selection ?? base.selection;
        let vary = false;
        if (id === 'random') {
            const pool = eventPool(config, event);
            const history = (preview ? 'preview:' : '') + (config.mode === 'unified' ? 'shared' : event);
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
            vary = id !== 'default' && pool.varyParams;
            if (id === 'default' && config.mode === 'unified' && isGeometry(event))
                id = config.unified.geometryFallback;
        }
        if (!compatible(id, event))
            return {id: id === 'none' ? 'none' : 'default'};
        const choice = materialize(id, base.effects[id], preview?.duration ?? override?.duration ?? base.duration,
            override?.effects[id], preview?.effects[id]);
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
