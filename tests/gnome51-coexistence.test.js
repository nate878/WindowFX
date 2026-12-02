// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import test from 'node:test';
import {hasForeignHook, isTaskbarHook, replacement, restoreRetiredHook} from '../src/hook-ownership.js';

test('a restored native method is not a foreign hook', () => {
    const proto = {hook() { return true; }};
    const object = Object.create(proto);
    assert.equal(hasForeignHook(object, 'hook'), false);
    object.hook = proto.hook;
    assert.equal(hasForeignHook(object, 'hook'), false);
    object.hook = () => false;
    assert.equal(hasForeignHook(object, 'hook'), true);
});

test('recognize only the inspected taskbar wrappers and preserve the previous method', () => {
    const wm = Object.create({_shouldAnimateActor() { return true; }});
    const shellwm = Object.create({completed_minimize() {}, completed_unminimize() {}});
    const controller = {
        _windowManager: wm,
        _shellWindowManager: shellwm,
        _originalShouldAnimateActor: wm._shouldAnimateActor,
        _originalCompletedMinimize: shellwm.completed_minimize,
        _originalCompletedUnminimize: shellwm.completed_unminimize,
        _isMinimizeWindowTypes: () => true,
        _pendingActors: new Map(),
    };
    wm._shouldAnimateActor = (actor, types) => {
        if (!controller._originalShouldAnimateActor.call(wm, actor, types) ||
            !controller._isMinimizeWindowTypes(types))
            return false;
        controller._pendingActors.set(actor, true);
        return false;
    };
    shellwm.completed_minimize = actor => {
        if (!controller._pendingActors.has(actor))
            controller._originalCompletedMinimize.call(shellwm, actor);
    };
    shellwm.completed_unminimize = actor => {
        if (!controller._pendingActors.has(actor))
            controller._originalCompletedUnminimize.call(shellwm, actor);
    };
    assert.equal(isTaskbarHook(controller, wm, '_shouldAnimateActor'), true);
    assert.equal(isTaskbarHook(controller, shellwm, 'completed_minimize'), true);
    assert.equal(isTaskbarHook(controller, shellwm, 'completed_unminimize'), true);
    assert.equal(isTaskbarHook(null, wm, '_shouldAnimateActor'), false);
    assert.equal(isTaskbarHook(controller, wm, '_prepareAnimationInfo'), false);
    const previous = wm._shouldAnimateActor;
    const restore = replacement(wm, '_shouldAnimateActor', () => true, true);
    restore();
    assert.equal(wm._shouldAnimateActor, previous);
    wm._shouldAnimateActor = () => true;
    assert.equal(isTaskbarHook(controller, wm, '_shouldAnimateActor'), false);
});

test('a retired WindowFX hook can be restored after taskbar releases its wrapper', () => {
    const proto = {hook() { return true; }};
    const object = Object.create(proto);
    const windowfx = () => false;
    const restore = replacement(object, 'hook', windowfx, true);
    const taskbar = () => windowfx();
    object.hook = taskbar;
    restore();
    assert.equal(object.hook, taskbar);
    object.hook = windowfx;
    restoreRetiredHook(object, 'hook');
    assert.equal(object.hook, proto.hook);
    assert.equal(hasForeignHook(object, 'hook'), false);
});
