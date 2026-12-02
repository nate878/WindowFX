// SPDX-License-Identifier: GPL-3.0-or-later
import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {competingExtensions, inspectCompositor} from './src/compat.js';
import {Compositor} from './src/compositor.js';
import {Diagnostics} from './src/diagnostics.js';
import {legacySettings} from './src/legacy-settings.js';
import {ProfileResolver} from './src/profiles.js';
import {PreviewService} from './src/preview.js';
import {SettingsStore} from './src/settings.js';
import {ShaderRenderer} from './src/shaders.js';

const shaderClasses = await ShaderRenderer.load();

export default class WindowFX extends Extension {
    enable() {
        this.settings = this.getSettings();
        this.diagnostics = new Diagnostics(this.settings);
        this.store = new SettingsStore(this.settings, error => this.diagnostics.error(error, 'configuration'),
            legacySettings(this));
        this.desktopSettings = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
        this.shellSettings = new Gio.Settings({schema_id: 'org.gnome.shell'});
        const previewResolver = new ProfileResolver();
        this.preview = new PreviewService(this.diagnostics,
            actor => actor
                ? this.compositor?.lifecycle.active.has(actor) ?? false
                : this.compositor?.lifecycle.active.size ?? 0,
            () => Boolean(this.compositor?.enabled && this.store.current.enabled),
            (event, override) => previewResolver.resolve(this.store.current, event, [], 'normal',
                override ?? {effects: {}}),
            actor => this.compositor?.replay(actor));
        let enabled = this.store.current.enabled;
        this.store.listeners.add(config => {
            if (enabled !== config.enabled) {
                enabled = config.enabled;
                this.refresh();
            }
        });
        this.extensionSignal = Main.extensionManager.connect('extension-state-changed', () => this.refresh());
        this.preferenceSignal = this.shellSettings.connect('changed::enabled-extensions', () => this.refresh());
        this.power = {onBattery: false};
        this.powerCancellation = new Gio.Cancellable();
        const cancellation = this.powerCancellation;
        Gio.DBusProxy.new_for_bus(Gio.BusType.SYSTEM, Gio.DBusProxyFlags.DO_NOT_AUTO_START,
            null, 'org.freedesktop.UPower', '/org/freedesktop/UPower', 'org.freedesktop.UPower',
            cancellation, (_source, result) => {
                if (cancellation.is_cancelled())
                    return;
                try {
                    this.powerProxy = Gio.DBusProxy.new_for_bus_finish(result);
                    const readBattery = () => {
                        this.power.onBattery = this.powerProxy.get_cached_property('OnBattery')?.get_boolean() ?? false;
                        if (this.power.onBattery && this.store.current.performance.batterySaver)
                            this.compositor?.lifecycle.clear('battery');
                    };
                    this.powerSignal = this.powerProxy.connect('g-properties-changed', readBattery);
                    readBattery();
                } catch (error) {
                    if (this.store.current.performance.batterySaver)
                        this.diagnostics.error(error, 'UPower');
                }
            });
        this.refresh();
    }

    refresh() {
        const conflicts = competingExtensions(Main.extensionManager, this.shellSettings, this.uuid);
        let reason = inspectCompositor(Main.wm);
        if (!reason && conflicts.length)
            reason = 'A competing extension is enabled. Disable it temporarily to use WindowFX.';
        if (this.compositor && !this.compositor.ownsHooks()) {
            // Re-evaluate the current chain after another extension changes it.
            // install() still refuses unrecognized foreign hooks.
            this.compositor.destroy();
            this.compositor = null;
            this.preview.clearSession();
        }
        if (!reason && !this.store.current.enabled)
            reason = 'Animation master switch is off.';
        if (reason) {
            this.compositor?.destroy();
            this.compositor = null;
            this.preview.clearSession();
        } else if (!this.compositor) {
            try {
                this.shaders ??= new ShaderRenderer(shaderClasses, this.path);
                this.compositor = new Compositor(this.store, this.diagnostics, this.shaders, this.preview,
                    this.desktopSettings, this.power);
                reason = this.compositor.install();
                if (reason) {
                    this.compositor.destroy();
                    this.compositor = null;
                }
            } catch (error) {
                this.compositor?.destroy();
                this.compositor = null;
                this.diagnostics.error(error, 'activation');
                reason = error.message;
            }
        }
        this.diagnostics.publish({hooks: Boolean(this.compositor), reason, conflicts});
    }

    disable() {
        if (!this.store)
            return;
        Main.extensionManager.disconnect(this.extensionSignal);
        this.shellSettings.disconnect(this.preferenceSignal);
        this.powerCancellation.cancel();
        if (this.powerProxy && this.powerSignal)
            this.powerProxy.disconnect(this.powerSignal);
        this.powerProxy = null;
        this.powerSignal = 0;
        this.compositor?.destroy();
        this.compositor = null;
        this.preview.destroy();
        this.shaders?.destroy();
        this.shaders = null;
        this.diagnostics.sampleStop();
        this.diagnostics.publish({hooks: false, reason: 'The extension is disabled.'});
        this.store.destroy();
        this.store = null;
        this.preview = null;
        this.diagnostics = null;
        this.settings = null;
        this.shellSettings = null;
        this.desktopSettings = null;
    }
}
