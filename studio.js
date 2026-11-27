#!/usr/bin/env -S gjs -m
// SPDX-License-Identifier: GPL-3.0-or-later
import Adw from 'gi://Adw?version=1';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gdk from 'gi://Gdk?version=4.0';
import Gtk from 'gi://Gtk?version=4.0';
import System from 'system';

import {EVENTS} from './src/catalog.js';
import {service} from './src/bus-client.js';
import {APP_ID} from './src/protocol.js';

const app = new Adw.Application({application_id: APP_ID, flags: Gio.ApplicationFlags.HANDLES_COMMAND_LINE});
let target = null;
let idleExit = 0;
let queue = Promise.resolve();
const wait = delay => new Promise(resolve => GLib.timeout_add(GLib.PRIORITY_DEFAULT, delay, () => {
    resolve();
    return GLib.SOURCE_REMOVE;
}));

function refreshExitTimer() {
    if (idleExit)
        GLib.Source.remove(idleExit);
    idleExit = 0;
    if (!target) {
        idleExit = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 90, () => {
            idleExit = 0;
            app.quit();
            return GLib.SOURCE_REMOVE;
        });
    }
}

function createWindow(options) {
    if (target)
        return;
    const dimension = (value, fallback) => Number.isFinite(value) ? Math.round(Math.min(1250, Math.max(280, value))) : fallback;
    const window = new Adw.ApplicationWindow({
        application: app, title: 'WindowFX Studio · Test Window',
        default_width: dimension(options.width, 720),
        default_height: dimension(options.height, 460),
    });
    target = window;
    refreshExitTimer();
    window.connect('close-request', () => {
        target = null;
        refreshExitTimer();
        return false;
    });
    const content = new Adw.ToolbarView();
    content.add_top_bar(new Adw.HeaderBar());
    const page = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 18,
        margin_top: 24, margin_bottom: 24, margin_start: 26, margin_end: 26});
    page.append(new Gtk.Label({label: 'WindowFX Studio', xalign: 0, css_classes: ['title-1']}));
    page.append(new Gtk.Label({label: 'A live GTK window with a textured surface, sharp edges, and translucent layers.',
        xalign: 0, wrap: true, css_classes: ['dim-label']}));
    const gradient = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, valign: Gtk.Align.FILL,
        vexpand: true, spacing: 12, css_classes: ['windowfx-gradient']});
    gradient.append(new Gtk.Label({label: 'WINDOW MOTION', valign: Gtk.Align.END, vexpand: true,
        css_classes: ['title-2', 'windowfx-tile-text']}));
    gradient.append(new Gtk.Label({label: 'Texture · Shape · Transparency', valign: Gtk.Align.START, vexpand: true,
        css_classes: ['windowfx-tile-text']}));
    page.append(gradient);
    page.append(new Gtk.Label({label: 'Resize using the window edges. Use Preferences to replay a transition.',
        xalign: 0, wrap: true, css_classes: ['dim-label']}));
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

async function until(predicate, summary, bound = 4500) {
    const deadline = GLib.get_monotonic_time() + 1000 * bound;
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
        GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            app.quit();
            return GLib.SOURCE_REMOVE;
        });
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
            await until(s => !s.mapped, 'the test window to close');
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
        await until(opposing[2], 'the initial window state');
    }
    if (['maximize', 'unmaximize'].includes(action) && current.minimized) {
        await control('restore', {...options, silent: 'restore'});
        await until(s => !s.minimized, 'the test window to restore');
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

app.connect('startup', () => {
    app.hold();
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
    refreshExitTimer();
});

app.connect('command-line', (_app, commandLine) => {
    const [, argument = '{}'] = commandLine.get_arguments();
    queue = queue.then(async () => {
        try {
            const request = JSON.parse(argument);
            if (Array.isArray(request.actions)) {
                if (request.actions.length > 2)
                    throw new Error('Studio accepts up to two transitions per request.');
                for (const action of request.actions) {
                    await run(action, request.options ?? {});
                    await wait(75);
                    await until(s => !s.animating, 'the transition to settle');
                    await wait(Math.max(0, Math.min(500, request.options?.pause ?? 100)));
                }
            } else {
                const result = await run(request.action ?? 'open', request.options ?? {});
                commandLine.print_literal(JSON.stringify(result) + '\n');
            }
            commandLine.set_exit_status(0);
        } catch (error) {
            commandLine.printerr_literal(error.message + '\n');
            commandLine.set_exit_status(1);
            refreshExitTimer();
        } finally {
            commandLine.done?.();
        }
    });
    return 0;
});

System.exit(app.run([System.programInvocationName, ...ARGV]));
