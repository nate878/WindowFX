// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

import {EFFECTS, EVENTS, compatible} from '../src/catalog.js';
import {normalizeConfiguration, parseConfiguration, sanitizeEffect} from '../src/config.js';
import {AnimationLifecycle} from '../src/lifecycle.js';
import {replacement, restoreRetiredHook} from '../src/hook-ownership.js';
import {ProfileResolver} from '../src/profiles.js';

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
    assert.equal(config.version, 2);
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
