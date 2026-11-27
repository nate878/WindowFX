// SPDX-License-Identifier: GPL-3.0-or-later
import {compatible, DEFAULT_SELECTIONS, EASINGS, EFFECTS, EVENTS, MODES, effectsFor} from './catalog.js';

export const CONFIG_VERSION = 2;
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const read = (value, key) => isObject(value) && Object.hasOwn(value, key) ? value[key] : undefined;
const entries = value => isObject(value) ? Object.entries(value) : [];
const cleanKey = key => typeof key === 'string' && /^[\p{L}\p{N}][\p{L}\p{N} ._@:+\-]{0,127}$/u.test(key) &&
    !Object.hasOwn(Object.prototype, key);
const number = (value, fallback, min, max) => typeof value === 'number' && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value)) : fallback;
const bool = (value, fallback) => typeof value === 'boolean' ? value : fallback;

function paramValue(value, declaration) {
    const {type, default: fallback, min, max} = declaration;
    if (type === 'b')
        return bool(value, fallback);
    if (type === 's')
        return typeof value === 'string' && /^(?:#[\da-f]{3,8}|rgba?\(\s*[\d.%\s,]+\s*\))$/i.test(value)
            ? value.slice(0, 80) : fallback;
    const valid = number(value, fallback, min, max);
    return type === 'i' ? Math.round(valid) : valid;
}

export function sanitizeEffect(id, raw) {
    if (!Object.hasOwn(EFFECTS, id))
        return {};
    const params = {};
    for (const [key, definition] of Object.entries(EFFECTS[id].params)) {
        const value = read(read(raw, 'params'), key);
        if (value !== undefined)
            params[key] = paramValue(value, definition);
    }
    const result = {params};
    const duration = read(raw, 'duration');
    if (typeof duration === 'number' && Number.isFinite(duration))
        result.duration = Math.round(number(duration, EFFECTS[id].duration, 60, 3000));
    const easing = read(raw, 'easing');
    if (Object.hasOwn(EASINGS, easing))
        result.easing = easing;
    const seed = read(raw, 'seed');
    if (EFFECTS[id].seed && Number.isInteger(seed) && seed >= 0 && seed <= 2147483647)
        result.seed = seed;
    return result;
}

export function sanitizeEvent(event, raw, inherited = false) {
    const result = {effects: {}};
    const selection = read(raw, 'selection');
    if (Object.hasOwn(MODES, selection) || compatible(selection, event))
        result.selection = selection;
    else if (!inherited)
        result.selection = DEFAULT_SELECTIONS[event];
    for (const [id, values] of entries(read(raw, 'effects'))) {
        if (compatible(id, event))
            result.effects[id] = sanitizeEffect(id, values);
    }
    const duration = read(raw, 'duration');
    if (typeof duration === 'number' && Number.isFinite(duration))
        result.duration = Math.round(number(duration, 250, 60, 3000));
    return result;
}

function normalizePool(raw, event) {
    const weights = {};
    if (raw === undefined) {
        for (const id of effectsFor(event))
            weights[id] = 1;
    } else {
        for (const [id, value] of entries(read(raw, 'weights'))) {
            if (compatible(id, event) && typeof value === 'number' && value > 0)
                weights[id] = Math.round(number(value, 1, 1, 20));
        }
    }
    return {
        weights,
        favoritesOnly: bool(read(raw, 'favoritesOnly'), false),
        avoidRepeat: bool(read(raw, 'avoidRepeat'), true),
        varyParams: bool(read(raw, 'varyParams'), false),
    };
}

export function normalizeConfiguration(input = {}) {
    if (!isObject(input))
        throw new Error('A WindowFX configuration must be a JSON object.');
    if (Number.isInteger(input.version) && input.version > CONFIG_VERSION)
        throw new Error('This configuration requires a newer version of WindowFX.');
    const config = {
        version: CONFIG_VERSION, enabled: bool(input.enabled, true),
        events: {}, pools: {}, favorites: [], rules: {}, presets: {},
        performance: {
            quality: ['balanced', 'high', 'low'].includes(input.performance?.quality)
                ? input.performance.quality : 'balanced',
            concurrency: Math.round(number(input.performance?.concurrency, 6, 1, 16)),
            reducedMotion: bool(input.performance?.reducedMotion, true),
            batterySaver: bool(input.performance?.batterySaver, false),
            bypassFullscreen: bool(input.performance?.bypassFullscreen, true),
        },
    };
    const sourceEvents = input.events ?? input.animations;
    for (const event of Object.keys(EVENTS)) {
        const raw = read(sourceEvents, event);
        config.events[event] = sanitizeEvent(event, typeof raw === 'string' ? {selection: raw} : raw);
        config.pools[event] = normalizePool(read(input.pools, event), event);
    }
    if (Array.isArray(input.favorites))
        config.favorites = [...new Set(input.favorites.filter(id => typeof id === 'string' && Object.hasOwn(EFFECTS, id)))];
    for (const [id, rule] of entries(input.rules).slice(0, 250)) {
        if (!cleanKey(id) || !isObject(rule))
            continue;
        const scopes = {};
        for (const scope of ['normal', 'dialog', 'utility']) {
            const raw = read(rule, scope);
            const overrides = {};
            for (const event of Object.keys(EVENTS)) {
                if (read(raw?.events, event) !== undefined)
                    overrides[event] = sanitizeEvent(event, raw.events[event], true);
            }
            scopes[scope] = {excluded: bool(raw?.excluded, false), events: overrides};
        }
        config.rules[id] = {excluded: bool(rule.excluded, false), ...scopes};
    }
    for (const [name, preset] of entries(input.presets).slice(0, 150)) {
        if (cleanKey(name) && isObject(preset) && Object.hasOwn(EFFECTS, preset.effect))
            config.presets[name] = {effect: preset.effect, ...sanitizeEffect(preset.effect, preset)};
    }
    return config;
}

export function parseConfiguration(text) {
    if (typeof text !== 'string' || text.length > 1024 * 1024)
        throw new Error('The configuration exceeds 1 MiB.');
    return normalizeConfiguration(JSON.parse(text));
}

export function mergeTuning(...layers) {
    const result = {params: {}};
    for (const layer of layers) {
        if (layer)
            Object.assign(result, {...layer, params: {...result.params, ...layer.params}});
    }
    return result;
}

export function materialize(id, tuning, eventDuration) {
    const defaults = EFFECTS[id];
    return {
        id, duration: eventDuration ?? tuning?.duration ?? defaults.duration,
        easing: tuning?.easing ?? 'natural', seed: tuning?.seed,
        params: {...Object.fromEntries(Object.entries(defaults.params).map(([key, spec]) => [key, spec.default])),
            ...tuning?.params},
    };
}
