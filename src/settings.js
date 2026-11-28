// SPDX-License-Identifier: GPL-3.0-or-later
import {normalizeConfiguration, parseConfiguration} from './config.js';

export class SettingsStore {
    constructor(settings, onError = console.error, legacy = null) {
        this.settings = settings;
        this.onError = onError;
        this.legacy = legacy;
        this.current = normalizeConfiguration();
        this.listeners = new Set();
        this.load();
        this.signal = settings.connect('changed::configuration', () => {
            this.load();
            for (const listener of this.listeners)
                listener(this.current);
        });
    }

    read() {
        const saved = this.settings.get_user_value('configuration')?.get_string()[0];
        if (saved !== undefined)
            return saved;
        const old = this.legacy?.get_user_value('configuration')?.get_string()[0];
        if (old !== undefined && old.trim() !== '{}')
            return old;
        // v1.0 accounts that kept the defaults may only have a diagnostics value.
        if (old !== undefined || this.legacy?.get_user_value('diagnostics'))
            return '{"version":2}';
        return this.settings.get_string('configuration');
    }

    load() {
        try {
            this.current = parseConfiguration(this.read());
        } catch (error) {
            this.onError(error);
            this.current = {...this.current, enabled: false};
        }
        this.hasRules = Object.keys(this.current.rules).length > 0;
    }

    update(edit) {
        const next = parseConfiguration(this.read());
        edit(next);
        this.replace(next);
    }

    replace(next) {
        const normalized = normalizeConfiguration(next);
        if (!this.settings.set_string('configuration', JSON.stringify(normalized)))
            throw new Error('WindowFX settings are read-only.');
        this.current = normalized;
        this.hasRules = Object.keys(normalized.rules).length > 0;
    }

    destroy() {
        this.settings.disconnect(this.signal);
        this.listeners.clear();
    }
}
