// SPDX-License-Identifier: GPL-3.0-or-later
import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Config from 'resource:///org/gnome/shell/misc/config.js';

export const simpleEvents = {
    _mapWindow: ['open', 'completed_map'],
    _destroyWindow: ['close', 'completed_destroy'],
    _minimizeWindow: ['minimize', 'completed_minimize'],
    _unminimizeWindow: ['restore', 'completed_unminimize'],
};

export function callerEvent(stack) {
    const match = /\n(_[a-zA-Z]+Window)@resource:\/\/\/org\/gnome\/shell\/ui\/windowManager\.js:/.exec(stack);
    return match ? simpleEvents[match[1]] : null;
}

export function inspectCompositor(wm) {
    if (Number(Config.PACKAGE_VERSION.split('.')[0]) !== 46)
        return 'The WindowFX compositor adapter supports GNOME Shell 46.';
    if (typeof Shell.GLSLEffect !== 'function' || typeof Clutter.Timeline.prototype.set_actor !== 'function' ||
        typeof Meta.WindowActor.prototype.paint_to_content !== 'function' ||
        Meta.SizeChange?.MAXIMIZE === undefined || Meta.SizeChange?.UNMAXIMIZE === undefined)
        return 'The installed Mutter build lacks a required rendering API.';
    if (!wm?._shellwm || wm._shellwm !== global.window_manager ||
        typeof wm._skippedActors?.has !== 'function' || typeof wm._shouldAnimate !== 'function' ||
        wm._shouldAnimateActor?.length !== 2 || wm._prepareAnimationInfo?.length !== 4 ||
        wm._sizeChangeWindow?.length !== 5 || wm._sizeChangedWindow?.length !== 2)
        return 'The installed Shell window manager has a different animation API.';
    const names = [...Object.values(simpleEvents).map(([, name]) => name), 'completed_size_change'];
    if (names.some(name => typeof wm._shellwm[name] !== 'function'))
        return 'The installed Shell compositor has a different completion API.';
    return '';
}

export function competingExtensions(manager, shellSettings, uuid) {
    return shellSettings.get_strv('enabled-extensions').filter(id => {
        if (id === uuid)
            return false;
        const item = manager.lookup(id);
        if (item?.state !== 1 && item?.state !== 3)
            return false;
        const name = [id, item?.metadata?.name].join(' ');
        return /burn.?my.?windows|magic.?lamp|wobbly.?windows|window.?animation|animation.?tweaks/i.test(name);
    });
}

export function geometryEvent(actor, which, oldFrame) {
    const window = actor.meta_window;
    if (!window || window.fullscreen)
        return null;
    if (which === Meta.SizeChange.MAXIMIZE && window.get_maximized() === Meta.MaximizeFlags.BOTH)
        return 'maximize';
    if (which !== Meta.SizeChange.UNMAXIMIZE || window.get_maximized())
        return null;
    const work = window.get_work_area_current_monitor();
    const oldMatchedWorkArea = work && Math.abs(work.x - oldFrame.x) <= 2 &&
        Math.abs(work.y - oldFrame.y) <= 2 && Math.abs(work.width - oldFrame.width) <= 2 &&
        Math.abs(work.height - oldFrame.height) <= 2;
    return oldMatchedWorkArea ? 'unmaximize' : null;
}

export function replacement(object, key, value) {
    const previous = Object.getOwnPropertyDescriptor(object, key);
    Object.defineProperty(object, key, {configurable: true, writable: true, value});
    return () => {
        if (object[key] !== value)
            return;
        if (previous)
            Object.defineProperty(object, key, previous);
        else
            delete object[key];
    };
}
