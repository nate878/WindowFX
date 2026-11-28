// SPDX-License-Identifier: GPL-3.0-or-later
// A conventional GTK application for comparing equal open/close workloads.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';
import System from 'system';

const app = new Gtk.Application({application_id: 'dev.windowfx.Benchmark', flags: Gio.ApplicationFlags.NON_UNIQUE});
const [rounds = 10, parallel = 1, delay = 450, action = 'pair'] = ARGV;
const firstFramesMs = [];
const wait = duration => new Promise(resolve => GLib.timeout_add(GLib.PRIORITY_DEFAULT, duration, () => {
    resolve();
    return GLib.SOURCE_REMOVE;
}));
app.connect('activate', () => {
    app.hold();
    (async () => {
        for (let index = 0; index < Number(rounds); index++) {
            const windows = [];
            for (let slot = 0; slot < Number(parallel); slot++) {
                const window = new Gtk.ApplicationWindow({application: app,
                    title: 'WindowFX Benchmark', default_width: 440 + 100 * (slot % 5),
                    default_height: 300 + 55 * (slot % 5)});
                window.set_child(new Gtk.Label({label: 'WindowFX · GTK benchmark surface', css_classes: ['title-1']}));
                windows.push(window);
                const start = GLib.get_monotonic_time();
                window.present();
                const frameClock = window.get_frame_clock();
                const handler = frameClock.connect('after-paint', () => {
                    frameClock.disconnect(handler);
                    firstFramesMs.push((GLib.get_monotonic_time() - start) / 1000);
                });
            }
            await wait(Number(delay));
            for (const window of windows)
                window.close();
            if (action === 'pair')
                await wait(Number(delay));
        }
        print(JSON.stringify({firstFramesMs}));
    })().catch(error => {
        logError(error);
        System.exit(1);
    }).finally(() => app.release());
});
System.exit(app.run([System.programInvocationName]));
