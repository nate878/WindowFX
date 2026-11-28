// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

import {EFFECTS, EVENTS, compatible} from '../src/catalog.js';
import {CONFIG_VERSION, copyEvent, normalizeConfiguration, parseConfiguration, sanitizeEffect} from '../src/config.js';
import {AnimationLifecycle} from '../src/lifecycle.js';
import {replacement, restoreRetiredHook} from '../src/hook-ownership.js';
import {PreviewCancelled, PreviewQueue, planPreview, runPreview, transitionSettled} from '../src/preview-sequence.js';
import {ProfileResolver} from '../src/profiles.js';
import {SettingsStore} from '../src/settings.js';

test('the v49 effect catalog covers every renderer module and parameter', () => {
    const shaders = Object.entries(EFFECTS).filter(([, effect]) => effect.module);
    assert.equal(shaders.length, 26);
    for (const [id, definition] of shaders) {
        const source = readFileSync(new URL('../src/vendor/effects/' + definition.module, import.meta.url), 'utf8');
        const keys = [...source.matchAll(/settings\.get_(?:boolean|double|int|string)\(\s*'([^']+)'\s*\)/g)]
            .map(match => match[1]);
        for (const key of keys)
            assert.ok(definition.params[key], id + ' lacks ' + key);
        for (const event of ['open', 'close', 'minimize', 'restore'])
            assert.ok(compatible(id, event));
        for (const event of ['maximize', 'unmaximize'])
            assert.ok(!compatible(id, event));
        assert.ok(readFileSync(new URL('../resources/shaders/' + id + '.frag', import.meta.url), 'utf8').includes('void main'));
    }
});

test('configuration migrates older event strings, clamps inputs, and rejects future versions', () => {
    const config = parseConfiguration('{"version":1,"animations":{"open":"fire","maximize":"fire"}}');
    assert.equal(config.version, CONFIG_VERSION);
    assert.equal(config.mode, 'individual');
    assert.equal(config.events.open.selection, 'fire');
    assert.equal(config.events.maximize.selection, 'smooth');
    assert.throws(() => normalizeConfiguration({version: 99}), /newer version/);
    assert.throws(() => parseConfiguration('[]'), /JSON object/);
    const sanitized = sanitizeEffect('fire', {seed: 7, duration: 99999, params: {'fire-scale': -999, ignored: 7}});
    assert.equal(sanitized.seed, 7);
    assert.equal(sanitized.duration, 3000);
    assert.ok(sanitized.params['fire-scale'] > 0);
    assert.equal(sanitized.params.ignored, undefined);
    const imported = parseConfiguration('{"rules":{"__proto__":{},"constructor":{}},"presets":{"__proto__":{"effect":"fire"}}}');
    assert.deepEqual(imported.rules, {});
    assert.deepEqual(imported.presets, {});
    assert.deepEqual(parseConfiguration(JSON.stringify(config)), config);
});

test('event and application profiles resolve through independent effect tuning', () => {
    const config = normalizeConfiguration({
        events: {
            open: {selection: 'fire', effects: {fire: {duration: 250, params: {'fire-color-1': '#0011ff'}}}},
            close: {selection: 'fire', effects: {fire: {duration: 500, params: {'fire-color-1': '#ff6622'}}}},
        },
        rules: {
            'org.example.App.desktop': {normal: {events: {open: {duration: 300}}},
                dialog: {excluded: true}, utility: {events: {open: {selection: 'none'}}}},
        },
    });
    const resolver = new ProfileResolver();
    const identity = ['org.example.App.desktop', 'FallbackClass'];
    assert.equal(resolver.resolve(config, 'open', identity).duration, 300);
    assert.equal(resolver.resolve(config, 'open', identity).params['fire-color-1'], '#0011ff');
    assert.equal(resolver.resolve(config, 'close', identity).duration, 500);
    assert.equal(resolver.resolve(config, 'close', identity).params['fire-color-1'], '#ff6622');
    assert.deepEqual(resolver.resolve(config, 'open', identity, 'dialog'), {id: 'default'});
    assert.deepEqual(resolver.resolve(config, 'open', identity, 'utility'), {id: 'none'});
    const scoped = {selection: 'fire', effects: {fire: {duration: 650, params: {'fire-color-1': '#fff'}}}};
    assert.equal(resolver.resolve(config, 'open', identity, 'dialog', scoped).duration, 650);
});

test('random pools honor weighting, favorites, event filtering and repeat prevention', () => {
    const config = normalizeConfiguration({
        events: {open: {selection: 'random'}, close: {selection: 'random'}},
        pools: {open: {weights: {fire: 1, glitch: 3, smooth: 10}}, close: {weights: {fire: 1, glitch: 3},
            favoritesOnly: true}},
        favorites: ['fire'],
    });
    const resolver = new ProfileResolver(() => .6);
    assert.equal(resolver.resolve(config, 'open').id, 'glitch');
    assert.equal(resolver.resolve(config, 'open').id, 'fire');
    assert.equal(resolver.resolve(config, 'close').id, 'fire');
    assert.equal(resolver.resolve(config, 'close').id, 'fire');
    config.pools.open.weights = {};
    assert.equal(resolver.resolve(config, 'open').id, 'default');
    assert.deepEqual(Object.keys(config.events), Object.keys(EVENTS));
});

test('upgrading a v1.0 account keeps individual settings and leaves the rollback schema untouched', () => {
    const legacy = {
        version: 2, enabled: false,
        events: {open: {selection: 'fire', duration: 457, effects: {fire: {
            duration: 637, easing: 'ease', seed: 123, params: {'fire-scale': 1.25},
        }}}, close: {selection: 'random'}},
        rules: {'org.example.App.desktop': {normal: {events: {open: {selection: 'glitch', duration: 420}}},
            dialog: {excluded: true}}},
        pools: {close: {weights: {fire: 7, glitch: 3}, favoritesOnly: true, avoidRepeat: false, varyParams: true}},
        presets: {'Soft Fire': {effect: 'fire', duration: 526, params: {'fire-scale': 1.5}}},
        favorites: ['fire', 'glitch'],
        performance: {quality: 'low', concurrency: 2, reducedMotion: false, batterySaver: true, bypassFullscreen: false},
    };
    const source = JSON.stringify(legacy);
    let saved;
    const backend = {
        get_user_value: () => saved === undefined ? null : {get_string: () => [saved]},
        get_string: () => '{}', set_string: (_key, value) => { saved = value; return true; },
        connect: () => 1, disconnect: () => {},
    };
    const original = {get_user_value: () => ({get_string: () => [source]})};
    const store = new SettingsStore(backend, assert.fail, original);
    const migrated = store.current;
    assert.equal(saved, undefined);
    assert.equal(migrated.mode, 'individual');
    assert.equal(migrated.enabled, false);
    assert.deepEqual(migrated.events.open, legacy.events.open);
    assert.deepEqual(migrated.pools.close, legacy.pools.close);
    assert.deepEqual(migrated.favorites, legacy.favorites);
    assert.deepEqual(migrated.presets, legacy.presets);
    assert.deepEqual(migrated.performance, legacy.performance);
    const resolver = new ProfileResolver();
    assert.equal(resolver.resolve(migrated, 'open', ['org.example.App.desktop']).id, 'default');
    store.update(next => { next.enabled = true; next.mode = 'unified'; });
    assert.equal(resolver.resolve(store.current, 'open', ['org.example.App.desktop']).id, 'glitch');
    assert.equal(resolver.resolve(store.current, 'open', ['org.example.App.desktop'], 'dialog').id, 'default');
    store.update(next => { next.mode = 'individual'; });
    assert.equal(resolver.resolve(store.current, 'open').duration, 457);
    assert.equal(original.get_user_value().get_string()[0], source);
    assert.deepEqual(new SettingsStore(backend, assert.fail, original).current, store.current);
    saved = undefined;
    const untouched = {get_user_value: key => key === 'diagnostics' ? {} : null};
    assert.equal(new SettingsStore(backend, assert.fail, untouched).current.mode, 'individual');
    assert.equal(new SettingsStore(backend, assert.fail).current.mode, 'unified');
});

test('unified tuning and duration apply to compatible events with a geometry fallback', () => {
    const config = normalizeConfiguration({
        version: CONFIG_VERSION, mode: 'unified',
        unified: {selection: 'portal', geometryFallback: 'spring', duration: 410, effects: {
            portal: {params: {'portal-color': '#ccaaff'}, easing: 'linear', seed: 9},
            spring: {params: {bounce: 1.8}},
        }},
        events: {close: {selection: 'fire', duration: 620}},
        rules: {'org.example.App.desktop': {normal: {events: {
            close: {duration: 750, effects: {portal: {easing: 'out'}}},
        }}}},
    });
    const resolver = new ProfileResolver();
    const opening = resolver.resolve(config, 'open');
    for (const event of ['close', 'minimize', 'restore'])
        assert.deepEqual(resolver.resolve(config, event), opening);
    assert.equal(opening.id, 'portal');
    assert.equal(opening.duration, 410);
    assert.equal(opening.params['portal-color'], '#ccaaff');
    for (const event of ['maximize', 'unmaximize']) {
        const choice = resolver.resolve(config, event);
        assert.equal(choice.id, 'spring');
        assert.equal(choice.duration, 410);
        assert.equal(choice.params.bounce, 1.8);
    }
    const identity = ['org.example.App.desktop'];
    assert.equal(resolver.resolve(config, 'close', identity).duration, 750);
    assert.equal(resolver.resolve(config, 'close', identity).easing, 'out');
    const preview = {selection: 'portal', duration: 300, effects: {portal: {params: {'portal-color': '#ffbb33'}}}};
    const draft = resolver.resolve(config, 'close', identity, 'normal', preview);
    assert.equal(draft.duration, 300);
    assert.equal(draft.easing, 'linear');
    assert.equal(draft.params['portal-color'], '#ffbb33');
    config.mode = 'individual';
    assert.equal(resolver.resolve(config, 'close').id, 'fire');
    assert.equal(resolver.resolve(config, 'close').duration, 620);
    assert.ok(copyEvent(config, 'close', 'open'));
    assert.equal(resolver.resolve(config, 'open').duration, 620);
    assert.equal(copyEvent(config, 'close', 'maximize'), false);
});

test('unified Random filters one shared pool and uses its resize fallback for empty matches', () => {
    const config = normalizeConfiguration({
        version: CONFIG_VERSION, unified: {selection: 'random', geometryFallback: 'smooth',
            pool: {weights: {fire: 1, portal: 1, 'magic-lamp': 1, spring: 1}}},
    });
    const resolver = new ProfileResolver(() => 0);
    assert.equal(resolver.resolve(config, 'open').id, 'fire');
    assert.equal(resolver.resolve(config, 'close').id, 'portal');
    assert.equal(resolver.resolve(config, 'maximize').id, 'spring');
    config.unified.pool.weights = {'magic-lamp': 1};
    assert.equal(resolver.resolve(config, 'open').id, 'default');
    assert.equal(resolver.resolve(config, 'minimize').id, 'magic-lamp');
    assert.equal(resolver.resolve(config, 'unmaximize').id, 'smooth');
    config.unified.pool.weights = {};
    assert.equal(resolver.resolve(config, 'restore').id, 'default');
});

test('copying a random assignment copies only the target event’s eligible selections and tuning', () => {
    const config = normalizeConfiguration({
        version: CONFIG_VERSION, mode: 'individual',
        events: {
            minimize: {selection: 'random', effects: {fire: {duration: 350}}},
            open: {effects: {glide: {duration: 700}, 'aura-glow': {duration: 199}}},
        },
        pools: {minimize: {weights: {fire: 2, glide: 3, 'magic-lamp': 8}}},
    });
    assert.equal(copyEvent(config, 'minimize', 'open'), true);
    assert.deepEqual(config.pools.open.weights, {fire: 2, glide: 3});
    assert.equal(config.events.open.effects.fire.duration, 350);
    assert.equal(config.events.open.effects.glide, undefined);
    assert.equal(config.events.open.effects['aura-glow'].duration, 199);
});

test('preview plans use matching directional tuning and a compatible opening', () => {
    const resolve = event => ({
        open: {id: 'fire', duration: 500, params: {}},
        close: {id: 'portal', duration: 310, easing: 'out', params: {'portal-color': '#abcdef'}},
        minimize: {id: 'magic-lamp', duration: 320, params: {squeeze: .45}},
        restore: {id: 'glide', duration: 510, params: {}},
        maximize: {id: 'smooth', duration: 220, params: {}},
        unmaximize: {id: 'spring', duration: 350, params: {bounce: 1.7}},
    })[event];
    const close = planPreview('close', false, resolve, () => 42);
    assert.deepEqual(Object.keys(close), ['open', 'close']);
    assert.deepEqual(close.open, close.close);
    assert.equal(close.open.effects.portal.seed, 42);
    assert.equal(planPreview('close', true, resolve).open.selection, 'fire');
    const lamp = planPreview('minimize', false, resolve);
    assert.deepEqual(Object.keys(lamp), ['open', 'minimize', 'restore']);
    assert.equal(lamp.open.selection, 'fire');
    assert.deepEqual(lamp.minimize, lamp.restore);
    const resize = planPreview('unmaximize', false, resolve);
    assert.equal(resize.open.selection, 'fire');
    assert.deepEqual(resize.maximize, resize.unmaximize);
    assert.equal(transitionSettled('maximize', {mapped: true, maximized: true, pendingGeometry: true}), false);
    assert.equal(transitionSettled('close', {mapped: false, animating: true}), false);
    assert.equal(transitionSettled('close', {mapped: false, animating: false}), true);
});

test('preview sequencing waits for transitions and cancels before another window can run', async () => {
    const queue = new PreviewQueue();
    const calls = [];
    let finish;
    const pending = new Promise(resolve => { finish = resolve; });
    await queue.enqueue(check => runPreview('close', async step => {
        calls.push(step);
    }, async () => { calls.push('dwell'); }, check));
    assert.deepEqual(calls, ['open', 'dwell', 'close']);

    calls.length = 0;
    const preview = queue.enqueue(check => runPreview('restore', async step => {
        calls.push(step);
        await pending;
    }, async () => { calls.push('dwell'); }, check));
    await Promise.resolve();
    const replaced = assert.rejects(preview, PreviewCancelled);
    const firstStop = queue.enqueue(async () => { calls.push('stale stop'); });
    const stale = assert.rejects(firstStop, PreviewCancelled);
    const finalStop = queue.enqueue(async () => { calls.push('stop'); });
    assert.deepEqual(calls, ['open']);
    finish();
    await Promise.all([replaced, stale, finalStop]);
    assert.deepEqual(calls, ['open', 'stop']);
});

test('lifecycle completes once through stale callbacks, errors, watchdogs and disablement', () => {
    const pending = new Map();
    let next = 0;
    const errors = [];
    const activity = [];
    const lifecycle = new AnimationLifecycle({
        add(_timeout, callback) { pending.set(++next, callback); return next; },
        remove(id) { pending.delete(id); },
    }, (error, phase) => errors.push([error.message, phase]), (_, reason) => activity.push(reason));
    const completed = [];
    const first = lifecycle.begin('window 1', 'open', () => completed.push('map'), 10);
    const stale = pending.get(1);
    first.defer(() => completed.push('remove shader'));
    first.defer(() => { throw new Error('cleanup still continues'); });
    const second = lifecycle.begin('window 1', 'close', () => completed.push('destroy'), 10);
    const third = lifecycle.begin('window 2', 'minimize', () => completed.push('minimize'), 10);
    stale();
    first.finish();
    assert.equal(lifecycle.active.size, 2);
    pending.get(2)();
    lifecycle.clear('disabled');
    second.finish();
    third.finish();
    assert.deepEqual(completed, ['remove shader', 'map', 'destroy', 'minimize']);
    assert.deepEqual(errors, [['cleanup still continues', 'cleanup']]);
    assert.deepEqual(activity, ['superseded', 'watchdog', 'disabled']);
    assert.equal(pending.size, 0);
    assert.equal(lifecycle.active.size, 0);
});

test('a competing wrapper stays intact and a retired WindowFX hook can be recovered later', () => {
    const native = () => 'native';
    const windowManager = Object.create({animate: native});
    const extension = () => 'WindowFX';
    const restore = replacement(windowManager, 'animate', extension, true);
    const foreign = () => 'foreign';
    windowManager.animate = foreign;
    restore();
    restoreRetiredHook(windowManager, 'animate');
    assert.equal(windowManager.animate, foreign);
    windowManager.animate = extension;
    restoreRetiredHook(windowManager, 'animate');
    assert.equal(windowManager.animate, native);
    assert.equal(Object.hasOwn(windowManager, 'animate'), false);
});
