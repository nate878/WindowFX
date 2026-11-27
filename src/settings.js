// SPDX-License-Identifier: GPL-3.0-or-later
import {normalizeConfiguration, parseConfiguration} from './config.js';

export class SettingsStore {
    constructor(settings, onError = console.error) {
        this.settings = settings;
        this.onError = onError;
        this.current = normalizeConfiguration();
        this.load();
        this.signal = settings.connect('changed::configuration', () => {
            this.load();
            for (const listener of this.listeners)
                listener(this.current);
        });
        this.listeners = new Set();
    }

    load() {
        try {
            this.current = parseConfiguration(this.settings.get_string('configuration'));
        } catch (error) {
            this.onError(error);
            this.current = {...this.current, enabled: false};
        }
    }

    update(edit) {
        const next = parseConfiguration(this.settings.get_string('configuration'));
        edit(next);
        this.replace(next);
    }

    replace(next) {
        const normalized = normalizeConfiguration(next);
        if (!this.settings.set_string('configuration', JSON.stringify(normalized)))
            throw new Error('WindowFX settings are read-only.');
        this.current = normalized;
    }

    destroy() {
        this.settings.disconnect(this.signal);
        this.listeners.clear();
    }
}
