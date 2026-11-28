#!/usr/bin/env -S gjs -m
// SPDX-License-Identifier: GPL-3.0-or-later
import Adw from 'gi://Adw?version=1';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gdk from 'gi://Gdk?version=4.0';
import Gtk from 'gi://Gtk?version=4.0';
import System from 'system';

import {EFFECTS, EVENTS, MODES} from './src/catalog.js';
import {service} from './src/bus-client.js';
import {APP_ID} from './src/protocol.js';

const app = new Adw.Application({application_id: APP_ID, flags: Gio.ApplicationFlags.HANDLES_COMMAND_LINE});
let target = null;
let pending = Promise.resolve();
const wait = delay => new Promise(resolve => GLib.timeout_add(GLib.PRIORITY_DEFAULT, delay, () => {
    resolve();
    return GLib.SOURCE_REMOVE;
}));

function createWindow(options) {
    if (target)
        return;
    const dimension = (value, fallback) => Number.isFinite(value) ? Math.round(Math.min(1250, Math.max(280, value))) : fallback;
    const window = new Adw.ApplicationWindow({
        application: app, title: 'WindowFX Preview',
        default_width: dimension(options.width, 720),
        default_height: dimension(options.height, 460),
    });
    target = window;
    window.connect('close-request', () => {
        target = null;
        return false;
    });
    const content = new Adw.ToolbarView();
    const header = new Adw.HeaderBar({decoration_layout: 'menu:minimize,maximize,close'});
    content.add_top_bar(header);
    const page = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL,
        margin_top: 20, margin_bottom: 20, margin_start: 20, margin_end: 20});
    const gradient = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, vexpand: true,
        css_classes: ['windowfx-gradient']});
    const label = new Gtk.Label({label: options.effectName ?? 'WindowFX', vexpand: true,
        wrap: true, css_classes: ['title-1', 'windowfx-tile-text']});
    gradient.append(label);
    window.effectLabel = label;
    page.append(gradient);
    content.set_content(page);
    window.set_content(content);
    style(options.theme);
    window.present();
}

function style(theme) {
    app.get_style_manager().set_color_scheme({
        light: Adw.ColorScheme.FORCE_LIGHT, dark: Adw.ColorScheme.FORCE_DARK,
    }[theme] ?? Adw.ColorScheme.DEFAULT);
}

const control = (action, options) => service('Control', '(ss)', [action, JSON.stringify(options ?? {})]);
const state = () => control('state');

function transitionSettled(event, state) {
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

async function until(predicate, summary) {
    const deadline = GLib.get_monotonic_time() + 5_200_000;
    do {
        const observed = await state();
        if (predicate(observed))
            return observed;
        await wait(45);
    } while (GLib.get_monotonic_time() < deadline);
    throw new Error('Timed out waiting for ' + summary + '.');
}

async function show(options, silent) {
    await control('open', {...options, silent: silent ? 'open' : null});
    createWindow(options);
    return until(s => s.mapped && s.visible, 'the test window to be presented');
}

async function run(action, options) {
    if (action === 'quit') {
        target?.close();
        return {quit: true};
    }
    if (action === 'state')
        return state();
    if (!Object.hasOwn(EVENTS, action))
        throw new Error('Unknown Studio action.');
    if (options.raw) {
        if (action === 'open')
            return show(options, false);
        return control(action, options);
    }
    let current = await state();
    style(options.theme);
    if (action === 'open') {
        if (current.mapped) {
            await control('close', {...options, silent: 'close'});
            await until(s => transitionSettled('close', s), 'the test window to close');
        }
        return show(options, false);
    }
    if (!current.mapped)
        current = await show(options, true);

    const opposing = {
        minimize: ['restore', current.minimized, s => !s.minimized],
        restore: ['minimize', !current.minimized, s => s.minimized],
        maximize: ['unmaximize', current.maximized, s => !s.maximized],
        unmaximize: ['maximize', !current.maximized, s => s.maximized],
    }[action];
    if (opposing?.[1]) {
        await control(opposing[0], {...options, silent: opposing[0]});
        await until(s => transitionSettled(opposing[0], s), 'the initial window state');
    }
    if (['maximize', 'unmaximize'].includes(action) && current.minimized) {
        await control('restore', {...options, silent: 'restore'});
        await until(s => transitionSettled('restore', s), 'the test window to restore');
    }
    await control(action, options);
    const done = {
        close: s => !s.mapped,
        minimize: s => s.minimized,
        restore: s => !s.minimized,
        maximize: s => s.maximized,
        unmaximize: s => !s.maximized,
    }[action];
    return until(done, EVENTS[action].toLowerCase());
}

async function submit({action = 'open', event, options = {}}) {
    if (action === 'preview') {
        const window = target;
        const {effect} = await control('preview', {event, overrides: options.overrides, existing: Boolean(window)});
        const effectName = EFFECTS[effect]?.name ?? MODES[effect];
        if (!window)
            createWindow({effectName});
        else if (target === window)
            window.effectLabel.label = effectName;
        return;
    }
    // Explicit diagnostic commands own their process separately from interactive previews.
    if (action === 'start') {
        const result = await state();
        app.hold();
        return result;
    }
    const result = await run(action, options);
    if (!options.raw && Object.hasOwn(EVENTS, action))
        return until(s => transitionSettled(action, s), EVENTS[action].toLowerCase());
    return result;
}

app.connect('startup', () => {
    const provider = new Gtk.CssProvider();
    provider.load_from_string(`
        .windowfx-gradient {
            background-image: linear-gradient(140deg, #29215c, #6556bd 50%, #158985);
            border-radius: 22px; padding: 20px;
        }
        .windowfx-tile-text {
            color: white; text-shadow: 0 1px 3px rgba(0, 0, 0, 0.55);
        }
    `);
    Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), provider, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
});

app.connect('command-line', (_app, commandLine) => {
    const [, argument = '{}'] = commandLine.get_arguments();
    app.hold();
    pending = pending.then(async () => {
        let quit = false;
        try {
            const request = JSON.parse(argument);
            const result = await submit(request);
            quit = request.action === 'quit';
            if (result)
                commandLine.print_literal(JSON.stringify(result) + '\n');
        } catch (error) {
            commandLine.printerr_literal('WindowFX preview: ' + error.message + '\n');
            commandLine.set_exit_status(1);
        } finally {
            commandLine.done();
            app.release();
            if (quit)
                app.quit();
        }
    });
    return 0;
});

System.exit(app.run([System.programInvocationName, ...ARGV]));
