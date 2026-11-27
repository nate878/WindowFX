// SPDX-License-Identifier: GPL-3.0-or-later
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import * as Config from 'resource:///org/gnome/shell/misc/config.js';

export class Diagnostics {
    constructor(settings) {
        this.settings = settings;
        this.status = {
            shell: Config.PACKAGE_VERSION, session: Meta.is_wayland_compositor() ? 'wayland' : 'x11',
            hooks: false, reason: '', conflicts: [],
        };
        this.counts = {};
        this.samples = null;
        this.sampleTimer = 0;
        this.recent = [];
    }

    publish(update) {
        Object.assign(this.status, update);
        this.settings.set_string('diagnostics', JSON.stringify(this.status));
    }

    count(event, effect, result) {
        const label = [event, effect, result].join('/');
        this.counts[label] = (this.counts[label] ?? 0) + 1;
    }

    error(error, context) {
        const message = context + ' · ' + error.message;
        this.recent.push(message);
        if (this.recent.length > 12)
            this.recent.shift();
        console.error('[WindowFX] ' + message);
    }

    sampleStart() {
        this.sampleStop();
        this.samples = [];
        this.sampleTimer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 600, () => {
            this.sampleTimer = 0;
            this.sampleStop();
            return GLib.SOURCE_REMOVE;
        });
    }

    sampleStop() {
        if (this.sampleTimer)
            GLib.Source.remove(this.sampleTimer);
        this.sampleTimer = 0;
        this.samples = null;
    }

    sampler() {
        const samples = this.samples;
        if (!samples)
            return undefined;
        let last = 0;
        return () => {
            const now = GLib.get_monotonic_time();
            if (last && samples === this.samples && samples.length < 32768)
                samples.push((now - last) / 1000);
            last = now;
        };
    }

    snapshot(active) {
        const sorted = this.samples?.slice().sort((a, b) => a - b) ?? [];
        return {...this.status, active, counts: {...this.counts}, recent: [...this.recent],
            memory: 'Use the diagnostic utility for process memory and CPU evidence.',
            frames: {samples: sorted.length, medianMs: sorted[Math.floor(sorted.length * .5)] ?? null,
                p95Ms: sorted[Math.floor(sorted.length * .95)] ?? null, maxMs: sorted.at(-1) ?? null}};
    }
}
