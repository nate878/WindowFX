#!/usr/bin/env -S gjs -m
// SPDX-License-Identifier: GPL-3.0-or-later
import Adw from 'gi://Adw?version=1';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gdk from 'gi://Gdk?version=4.0';
import Gtk from 'gi://Gtk?version=4.0';
import System from 'system';

import {PreviewCancelled, PreviewQueue, runPreview, transitionSettled} from './src/preview-sequence.js';
import {EFFECTS, EVENTS, MODES} from './src/catalog.js';
import {service} from './src/bus-client.js';
import {APP_ID} from './src/protocol.js';

const app = new Adw.Application({application_id: APP_ID, flags: Gio.ApplicationFlags.HANDLES_COMMAND_LINE});
let target = null;
let idleExit = 0;
const queue = new PreviewQueue();
let lastPreview = null;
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
        application: app, title: 'WindowFX Preview',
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
    const header = new Adw.HeaderBar();
    const replay = new Gtk.Button({icon_name: 'media-playlist-repeat-symbolic', tooltip_text: 'Replay'});
    replay.connect('clicked', () => {
        if (lastPreview)
            submit(lastPreview).catch(report);
    });
    replay.visible = lastPreview !== null;
    const stop = new Gtk.Button({icon_name: 'media-playback-stop-symbolic', tooltip_text: 'Stop preview'});
    stop.connect('clicked', () => submit({action: 'stop'}).catch(report));
    header.pack_start(replay);
    header.pack_start(stop);
    content.add_top_bar(header);
    const page = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL,
        margin_top: 20, margin_bottom: 20, margin_start: 20, margin_end: 20});
    const gradient = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, vexpand: true,
        css_classes: ['windowfx-gradient']});
    gradient.append(new Gtk.Label({label: options.effectName ?? 'WindowFX', vexpand: true,
        wrap: true, css_classes: ['title-1', 'windowfx-tile-text']}));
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

async function until(predicate, summary, check = () => {}, bound = 5200) {
    const deadline = GLib.get_monotonic_time() + 1000 * bound;
    do {
        check();
        const observed = await state();
        check();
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

async function closeExisting(check) {
    // On cancellation an opening may have been requested but not mapped yet.
    const current = await until(s => !s.animating && (!target || s.mapped), 'the previous preview to settle', check);
    if (current.mapped) {
        await control('close', {silent: 'close'});
        await until(s => transitionSettled('close', s), 'the previous preview to close', check);
    }
}

async function interactive(request, check) {
    const {event, configuredPair, options = {}} = request;
    lastPreview = request;
    await closeExisting(check);
    check();
    const overrides = await control('plan', {event, configuredPair, overrides: options.overrides});
    const transitions = [];
    const holdsMs = [];
    try {
        await runPreview(event, async step => {
            const started = GLib.get_monotonic_time();
            const transitionOptions = {overrides: {[step]: overrides[step]}};
            await control(step, transitionOptions);
            check();
            if (step === 'open')
                createWindow({...options, effectName: EFFECTS[overrides[event].selection]?.name ??
                    MODES[overrides[event].selection]});
            await until(s => transitionSettled(step, s), EVENTS[step].toLowerCase(), check);
            transitions.push({event: step, effect: overrides[step].selection,
                requestedMs: overrides[step].duration ?? null,
                completedMs: (GLib.get_monotonic_time() - started) / 1000});
        }, async () => {
            const started = GLib.get_monotonic_time();
            const deadline = started + 750_000;
            while (GLib.get_monotonic_time() < deadline) {
                check();
                await wait(Math.min(50, Math.max(1, Math.ceil((deadline - GLib.get_monotonic_time()) / 1000))));
            }
            holdsMs.push((GLib.get_monotonic_time() - started) / 1000);
        }, check);
        return {transitions, holdsMs};
    } finally {
        // Keep the current actor identity while a successor waits for an in-flight close.
        await control('clear-overrides').catch(() => {});
    }
}

function submit(request) {
    const action = request.action ?? 'open';
    if (action === 'preview')
        return queue.enqueue(check => interactive(request, check));
    if (action === 'stop') {
        return queue.enqueue(async check => {
            try {
                await closeExisting(check);
            } catch (error) {
                if (error instanceof PreviewCancelled)
                    throw error;
                target?.close();
            } finally {
                await control('clear').catch(() => {});
            }
        });
    }
    return queue.enqueue(async () => {
        if (Array.isArray(request.actions)) {
            if (request.actions.length > 2)
                throw new Error('Studio accepts up to two transitions per request.');
            const pause = Math.max(0, Math.min(3000, request.options?.pause ?? 750));
            for (const [index, step] of request.actions.entries()) {
                await run(step, request.options ?? {});
                await until(s => transitionSettled(step, s), 'the transition to settle');
                if (index < request.actions.length - 1 && pause)
                    await wait(pause);
            }
            return {};
        }
        const result = await run(action, request.options ?? {});
        if (!request.options?.raw && Object.hasOwn(EVENTS, action))
            return until(s => transitionSettled(action, s), EVENTS[action].toLowerCase());
        return result;
    }, false);
}

function report(error) {
    if (!(error instanceof PreviewCancelled))
        printerr(error.message);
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
    app.hold();
    (async () => {
        try {
            const result = await submit(JSON.parse(argument));
            if (result)
                commandLine.print_literal(JSON.stringify(result) + '\n');
        } catch (error) {
            if (!(error instanceof PreviewCancelled)) {
                commandLine.printerr_literal('WindowFX preview: ' + error.message + '\n');
                commandLine.set_exit_status(1);
            }
            refreshExitTimer();
        } finally {
            commandLine.done();
            app.release();
        }
    })();
    return 0;
});

System.exit(app.run([System.programInvocationName, ...ARGV]));
