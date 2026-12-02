// SPDX-License-Identifier: GPL-3.0-or-later
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {callerEvent, geometryEvent} from './compat.js';
import {captureGeometry, startGeometry} from './geometry.js';
import {windowScope, windowIdentity} from './identity.js';
import {prepareLamp} from './lamp.js';
import {hasForeignHook, isTaskbarHook, replacement, restoreRetiredHook} from './hook-ownership.js';
import {AnimationLifecycle} from './lifecycle.js';
import {ProfileResolver} from './profiles.js';

const timer = {
    add(interval, callback) {
        return GLib.timeout_add(GLib.PRIORITY_DEFAULT, interval, () => {
            callback();
            return GLib.SOURCE_REMOVE;
        });
    },
    remove(id) {
        if (GLib.MainContext.default().find_source_by_id(id))
            GLib.Source.remove(id);
    },
};

export class Compositor {
    constructor(store, diagnostics, shaders, preview, desktopSettings, power) {
        Object.assign(this, {store, diagnostics, shaders, preview, desktopSettings, power});
        this.lifecycle = new AnimationLifecycle(timer, (error, where) => diagnostics.error(error, where),
            (state, reason) => diagnostics.count(state.event, state.effect, reason));
        this.resolver = new ProfileResolver();
        this.disconnect = [];
        this.pendingCompletions = new Map();
        this.lampMeshes = new Map();
        this.enabled = false;
        this.wm = Main.wm;
        this.shellwm = global.window_manager;
    }

    connect(object, signal, callback) {
        const id = object.connect(signal, callback);
        this.disconnect.push(() => object.disconnect(id));
    }

    install() {
        const wm = this.wm;
        restoreRetiredHook(wm, '_shouldAnimateActor');
        restoreRetiredHook(wm, '_prepareAnimationInfo');
        const taskbar = Main.extensionManager.lookup('simple-taskbar@sultech')
            ?.stateObj?._windowMinimizeEffectController;
        const unsupportedHook = (object, key) =>
            hasForeignHook(object, key) && !isTaskbarHook(taskbar, object, key);
        if (unsupportedHook(wm, '_shouldAnimateActor') || unsupportedHook(wm, '_prepareAnimationInfo'))
            return 'An animation extension owns one of the required Shell methods.';
        if (['map', 'destroy', 'minimize', 'unminimize', 'size_change']
            .some(name => unsupportedHook(this.shellwm, 'completed_' + name)))
            return 'An animation extension owns a compositor completion method.';
        const shouldAnimate = wm._shouldAnimateActor;
        const prepare = wm._prepareAnimationInfo;
        const controller = this;
        function shouldAnimateWindow(actor, types) {
            const skipped = wm._skippedActors.has(actor);
            const native = shouldAnimate.call(this, actor, types);
            if (!controller.enabled || wm._shouldAnimateActor !== shouldAnimateWindow || skipped || !native)
                return native;
            const event = callerEvent(new Error().stack);
            if (!event)
                return native;
            try {
                return controller.simple(actor, event, native);
            } catch (error) {
                controller.diagnostics.error(error, event[0]);
                return native;
            }
        }
        function prepareWindowGeometry(shellwm, actor, oldFrame, which) {
            if (controller.enabled && wm._prepareAnimationInfo === prepareWindowGeometry) {
                try {
                    if (controller.prepareSize(actor, oldFrame, which))
                        return;
                } catch (error) {
                    controller.diagnostics.error(error, 'geometry preparation');
                }
            }
            prepare.call(this, shellwm, actor, oldFrame, which);
        }

        this.ownsHooks = () => wm._shouldAnimateActor === shouldAnimateWindow &&
            wm._prepareAnimationInfo === prepareWindowGeometry;
        this.disconnect.push(replacement(wm, '_shouldAnimateActor', shouldAnimateWindow, true));
        this.disconnect.push(replacement(wm, '_prepareAnimationInfo', prepareWindowGeometry, true));
        this.connect(this.shellwm, 'kill-window-effects', (_wm, actor) => this.lifecycle.cancel(actor, 'mutter-kill'));
        this.connect(this.shellwm, 'size-changed', (_wm, actor) => this.sizeChanged(actor));
        this.connect(Main.overview, 'showing', () => this.lifecycle.clear('overview'));
        this.connect(global.workspace_manager, 'active-workspace-changed', () => this.lifecycle.clear('workspace'));
        this.connect(Main.layoutManager, 'monitors-changed', () => this.lifecycle.clear('monitors'));
        this.connect(Main.sessionMode, 'updated', () => {
            if (Main.sessionMode.isLocked)
                this.lifecycle.clear('locked');
        });
        this.enabled = true;
        return '';
    }

    choice(actor, event) {
        const config = this.store.current;
        const window = actor.meta_window;
        const scope = window && windowScope(window);
        const performance = config.performance;
        if (!scope || Main.sessionMode.isLocked || !this.wm._shouldAnimate())
            return {id: 'default'};
        const preview = this.preview.override(window, event);
        if (performance.reducedMotion && (!this.desktopSettings.get_boolean('enable-animations') ||
            St.Settings.get().reducedMotion === St.ReducedMotion.REDUCE))
            return {id: 'default'};
        if (!preview && performance.batterySaver && this.power.onBattery)
            return {id: 'default'};
        if (!preview && performance.bypassFullscreen &&
            (window.fullscreen || Main.layoutManager.monitors[window.get_monitor()]?.inFullscreen))
            return {id: 'default'};
        const limit = performance.quality === 'low' ? Math.min(3, performance.concurrency) : performance.concurrency;
        const identity = !preview && this.store.hasRules ? windowIdentity(window) : undefined;
        const choice = this.resolver.resolve(config, event, identity, scope, preview);
        if (choice.duration && this.lifecycle.active.size >= limit && !this.lifecycle.active.has(actor))
            return {id: 'default'};
        return choice;
    }

    newState(actor, event, id, complete, timeout) {
        const state = this.lifecycle.begin(actor, event, complete, timeout);
        state.effect = id;
        this.diagnostics.count(event, id, 'started');
        const destroy = actor.connect('destroy', () => state.finish('actor-destroy'));
        state.defer(() => {
            if (GObject.signal_handler_is_connected(actor, destroy))
                actor.disconnect(destroy);
        });
        return state;
    }

    replay(actor) {
        if (!this.enabled || !this.ownsHooks() || this.lifecycle.active.has(actor) ||
            !actor.visible || !actor.get_texture() || actor.width < 1 || actor.height < 1)
            return;
        const event = 'open';
        const choice = this.choice(actor, event);
        if (!choice.duration)
            return;
        const start = this.shaders.prepare(actor, choice, true, this.diagnostics.sampler());
        const state = this.newState(actor, event, choice.id, () => {}, choice.duration + 650);
        try {
            start(state);
        } catch (error) {
            this.diagnostics.error(error, event);
            state.finish('renderer-error');
        }
    }

    simple(actor, [event, method], native) {
        this.lifecycle.cancel(actor, 'superseded');
        const choice = this.choice(actor, event);
        if (choice.id === 'default')
            return native;
        if (choice.id === 'none') {
            this.diagnostics.count(event, 'none', 'bypassed');
            return false;
        }
        if (!actor.get_texture() || actor.width < 1 || actor.height < 1)
            return native;
        const revealing = event === 'open' || event === 'restore';
        if (!revealing && !actor.visible)
            return native;

        const sample = this.diagnostics.sampler();
        const start = choice.id === 'magic-lamp'
            ? prepareLamp(actor, choice, revealing, this.store.current.performance.quality, sample, this.lampMeshes)
            : this.shaders.prepare(actor, choice, revealing, sample);
        const shellwm = this.shellwm;
        const complete = shellwm[method];
        const controller = this;
        let idle = 0;
        const restore = replacement(shellwm, method, function (target) {
            if (target !== actor)
                return complete.call(this, target);
            restore();
            GLib.Source.remove(idle);
            controller.pendingCompletions.delete(idle);
            // The stock handler has already performed its normal map or destroy bookkeeping.
            const state = controller.newState(actor, event, choice.id,
                () => complete.call(shellwm, actor), choice.duration + 650);
            try {
                start(state);
                if (revealing)
                    actor.show();
            } catch (error) {
                controller.diagnostics.error(error, event);
                state.finish('renderer-error');
            }
            return undefined;
        });
        // The non-animated completion is synchronous on stock Shell 51. Drop a stale replacement if
        // a patched handler unexpectedly defers it.
        idle = GLib.idle_add(GLib.PRIORITY_HIGH_IDLE, () => {
            restore();
            this.pendingCompletions.delete(idle);
            this.diagnostics.error(new Error('Shell completion was deferred'), event);
            return GLib.SOURCE_REMOVE;
        });
        this.pendingCompletions.set(idle, restore);
        return false;
    }

    prepareSize(actor, oldFrame, which) {
        this.lifecycle.cancel(actor, 'superseded');
        // Compiz owns interactive deformation and its maximize/unmaximize effects.
        // Let the stock geometry handler complete those events when it is active.
        if (Main.extensionManager.lookup('compiz-windows-effect@hermes83.github.com')
            ?.stateObj?.grabOpBeginId)
            return false;
        const event = geometryEvent(actor, which, oldFrame);
        if (!event)
            return false;
        const choice = this.choice(actor, event);
        if (choice.id === 'default')
            return false;
        if (choice.id === 'none') {
            this.diagnostics.count(event, 'none', 'bypassed');
            this.shellwm.completed_size_change(actor);
            return true;
        }
        if (!actor.visible || actor.__animationInfo)
            return false;
        const capture = captureGeometry(actor, oldFrame);
        if (!capture)
            return false;
        const complete = this.shellwm.completed_size_change;
        const state = this.newState(actor, event, choice.id,
            () => complete.call(this.shellwm, actor), choice.duration + 900);
        state.geometry = {capture, choice};
        state.defer(() => capture.snapshot.destroy());
        try {
            actor.freeze();
            state.geometry.frozen = true;
            state.defer(() => this.thaw(state));
        } catch (error) {
            this.diagnostics.error(error, event);
            state.finish('renderer-error');
        }
        return true;
    }

    thaw(state) {
        if (state.geometry.frozen) {
            state.geometry.frozen = false;
            state.actor.thaw();
        }
    }

    sizeChanged(actor) {
        const state = this.lifecycle.active.get(actor);
        if (!state?.geometry || state.geometry.started)
            return;
        const {capture, choice} = state.geometry;
        state.geometry.started = true;
        try {
            startGeometry(state, capture, choice, actor, this.diagnostics.sampler());
            this.thaw(state);
        } catch (error) {
            this.diagnostics.error(error, state.event);
            state.finish('renderer-error');
        }
    }

    destroy() {
        this.enabled = false;
        for (const [id, restore] of this.pendingCompletions) {
            GLib.Source.remove(id);
            restore();
        }
        this.pendingCompletions.clear();
        for (const disconnect of this.disconnect.splice(0).reverse()) {
            try {
                disconnect();
            } catch (error) {
                this.diagnostics.error(error, 'disconnect');
            }
        }
        this.lifecycle.clear('disabled');
        this.lampMeshes.clear();
    }
}
