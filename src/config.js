// SPDX-License-Identifier: GPL-3.0-or-later
import {compatible, DEFAULT_SELECTIONS, EASINGS, EFFECTS, EVENTS, MODES, effectsFor,
    geometryFallbacks, isGeometry, sharedEffects} from './catalog.js';

export const CONFIG_VERSION = 3;
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const read = (value, key) => isObject(value) && Object.hasOwn(value, key) ? value[key] : undefined;
const entries = value => isObject(value) ? Object.entries(value) : [];
const cleanKey = key => typeof key === 'string' && /^[\p{L}\p{N}][\p{L}\p{N} ._@:+\-]{0,127}$/u.test(key) &&
    !Object.hasOwn(Object.prototype, key);
const number = (value, fallback, min, max) => typeof value === 'number' && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value)) : fallback;
const bool = (value, fallback) => typeof value === 'boolean' ? value : fallback;
const defaultParams = Object.fromEntries(Object.entries(EFFECTS).map(([id, effect]) => [
    id, Object.fromEntries(Object.entries(effect.params).map(([key, spec]) => [key, spec.default])),
]));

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
    const allowed = id => event === null ? Object.hasOwn(EFFECTS, id) : compatible(id, event);
    if (Object.hasOwn(MODES, selection) || allowed(selection))
        result.selection = selection;
    else if (!inherited)
        result.selection = DEFAULT_SELECTIONS[event];
    for (const [id, values] of entries(read(raw, 'effects'))) {
        if (allowed(id))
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
        for (const id of event === null ? sharedEffects : effectsFor(event))
            weights[id] = 1;
    } else {
        for (const [id, value] of entries(read(raw, 'weights'))) {
            if ((event === null ? Object.hasOwn(EFFECTS, id) : compatible(id, event)) &&
                typeof value === 'number' && value > 0)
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
    const legacy = (input.version ?? 0) < 3 && Object.keys(input).length > 0;
    const unified = sanitizeEvent(null, input.unified, true);
    unified.selection ??= 'glide';
    unified.geometryFallback = geometryFallbacks.includes(input.unified?.geometryFallback)
        ? input.unified.geometryFallback : 'smooth';
    unified.pool = normalizePool(input.unified?.pool, null);
    const config = {
        version: CONFIG_VERSION, enabled: bool(input.enabled, true),
        mode: legacy || input.mode === 'individual' ? 'individual' : 'unified',
        unified,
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

export function eventProfile(config, event) {
    if (config.mode === 'individual')
        return config.events[event];
    const profile = config.unified;
    const id = profile.selection;
    const selection = Object.hasOwn(MODES, id) || compatible(id, event) ? id
        : isGeometry(event) ? profile.geometryFallback : DEFAULT_SELECTIONS[event];
    return selection === id ? profile : {...profile, selection};
}

export const eventPool = (config, event) => config.mode === 'unified' ? config.unified.pool : config.pools[event];
export const durationFor = (profile, id) => profile.duration ?? profile.effects[id]?.duration ?? EFFECTS[id]?.duration;

export function copyEvent(config, source, target) {
    const original = config.events[source];
    if (!Object.hasOwn(MODES, original.selection) && !compatible(original.selection, target))
        return false;
    const copy = config.events[target];
    copy.selection = original.selection;
    if (original.duration === undefined)
        delete copy.duration;
    else
        copy.duration = original.duration;
    if (original.selection === 'random') {
        config.pools[target] = normalizePool(config.pools[source], target);
        for (const id of Object.keys(config.pools[target].weights)) {
            if (original.effects[id])
                copy.effects[id] = sanitizeEffect(id, original.effects[id]);
            else
                delete copy.effects[id];
        }
    } else if (original.effects[original.selection]) {
        copy.effects[original.selection] = sanitizeEffect(original.selection, original.effects[original.selection]);
    } else {
        delete copy.effects[original.selection];
    }
    return true;
}

export function parseConfiguration(text) {
    if (typeof text !== 'string' || text.length > 1024 * 1024)
        throw new Error('The configuration exceeds 1 MiB.');
    return normalizeConfiguration(JSON.parse(text));
}

export function materialize(id, tuning, eventDuration, rule, preview) {
    return {
        id, duration: eventDuration ?? preview?.duration ?? rule?.duration ?? tuning?.duration ?? EFFECTS[id].duration,
        easing: preview?.easing ?? rule?.easing ?? tuning?.easing ?? 'natural',
        seed: preview?.seed ?? rule?.seed ?? tuning?.seed,
        params: {...defaultParams[id], ...tuning?.params, ...rule?.params, ...preview?.params},
    };
}
