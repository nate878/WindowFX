// SPDX-License-Identifier: GPL-3.0-or-later
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';

import {EFFECTS, EVENTS, MODES, supportedChoices} from './catalog.js';
import {eventProfile, normalizeConfiguration, parseConfiguration} from './config.js';
import {service} from './bus-client.js';
import {action, button, dialog, expander, group, numeric, row, selection, toggle} from './prefs-widgets.js';

const eventKeys = Object.keys(EVENTS);
export const nameOf = id => MODES[id] ?? EFFECTS[id]?.name;
export const choicesFor = event => Object.fromEntries(supportedChoices(event).map(id => [id, nameOf(id)]));

export function addAdvanced(window, page, store, settings) {
    const notify = title => window.add_toast(new Adw.Toast({title}));
    const apps = group(page, 'Application rules');
    const installed = Object.fromEntries(Gio.AppInfo.get_all().filter(app => app.should_show() && app.get_id())
        .sort((a, b) => a.get_display_name().localeCompare(b.get_display_name()))
        .map(app => [app.get_id(), app.get_display_name()]));
    let selectedApp = Object.keys(installed)[0];
    selection(apps, 'Installed application', installed, selectedApp, value => { selectedApp = value; })
        .set_enable_search(true);
    action(apps, 'Add a desktop application', 'Add', () => {
        if (selectedApp)
            editRule(selectedApp, 'normal');
    });
    action(apps, 'Pick a visible window', 'Pick', async () => {
        try {
            const result = await service('PickWindow', '()', [], 22000);
            if (result?.id)
                editRule(result.id, result.scope ?? 'normal');
        } catch (error) {
            notify(error.message);
        }
    }, 'Select a window on the desktop. Escape cancels.');
    const ruleList = group(page, 'Saved rules');
    const ruleRows = [];
    let renderedRules;
    function renderRules() {
        const rules = Object.keys(store.current.rules);
        if (renderedRules === JSON.stringify(rules))
            return;
        renderedRules = JSON.stringify(rules);
        for (const item of ruleRows.splice(0))
            ruleList.remove(item);
        ruleList.visible = rules.length > 0;
        for (const id of rules) {
            const widget = row(ruleList, installed[id] ?? id, id);
            ruleRows.push(widget);
            widget.add_suffix(button('Edit application rule', () => editRule(id, 'normal'), 'emblem-system-symbolic'));
            widget.add_suffix(button('Delete application rule', () => {
                store.update(config => { delete config.rules[id]; });
                renderRules();
            }, 'user-trash-symbolic'));
        }
    }
    function editRule(id, firstScope) {
        if (!Object.hasOwn(store.current.rules, id))
            store.update(config => { config.rules[id] = {}; });
        if (!Object.hasOwn(store.current.rules, id)) {
            notify('The window has no usable application identifier.');
            return;
        }
        const [ruleWindow, rulesPage] = dialog(window, installed[id] ?? id);
        const general = group(rulesPage, installed[id] ?? id, id);
        toggle(general, 'Exclude this application', store.current.rules[id].excluded,
            value => store.update(config => { config.rules[id].excluded = value; }));
        let scope = firstScope;
        let scopes;
        const rebuild = () => {
            if (scopes)
                rulesPage.remove(scopes);
            scopes = group(rulesPage, 'Event overrides');
            toggle(scopes, 'Exclude this window type', store.current.rules[id][scope].excluded,
                value => store.update(config => { config.rules[id][scope].excluded = value; }));
            for (const event of eventKeys) {
                const current = store.current.rules[id][scope].events[event];
                const eventChoices = {inherit: 'Inherit ' + nameOf(eventProfile(store.current, event).selection), ...choicesFor(event)};
                selection(scopes, EVENTS[event], eventChoices, current?.selection ?? 'inherit', value => {
                    store.update(config => {
                        const overrides = config.rules[id][scope].events;
                        overrides[event] ??= {effects: {}};
                        if (value === 'inherit')
                            delete overrides[event].selection;
                        else
                            overrides[event].selection = value;
                    });
                });
                numeric(scopes, EVENTS[event] + ' duration', current?.duration ?? 0, 0, 3000, 10, value => {
                    store.update(config => {
                        const overrides = config.rules[id][scope].events;
                        overrides[event] ??= {effects: {}};
                        if (value > 0)
                            overrides[event].duration = Math.max(60, value);
                        else
                            delete overrides[event].duration;
                    });
                }, '0 ms inherits the event’s duration.', 0, false);
            }
        };
        selection(general, 'Window type', {normal: 'Normal windows', dialog: 'Dialogs', utility: 'Utilities'}, scope, value => {
            scope = value;
            rebuild();
        });
        rebuild();
        renderRules();
        ruleWindow.present();
    }
    renderRules();

    const tuning = expander(group(page, 'Performance'), 'Rendering and motion');
    let refreshing = false;
    const changePerformance = (key, value) => {
        if (!refreshing)
            store.update(config => { config.performance[key] = value; });
    };
    const quality = selection(tuning, 'Magic Lamp detail', {low: 'Power Saver', balanced: 'Balanced', high: 'High Quality'},
        store.current.performance.quality, value => changePerformance('quality', value), 'Controls Magic Lamp mesh detail.');
    const concurrent = numeric(tuning, 'Concurrent animation limit', store.current.performance.concurrency, 1, 16, 1,
        value => changePerformance('concurrency', value), 'Power Saver caps custom transitions at three.', 6, false);
    const performanceSwitches = new Map();
    for (const [key, title, subtitle] of [
        ['reducedMotion', 'Respect reduced motion', 'Follow the desktop animation setting.'],
        ['batterySaver', 'Use native behavior on battery', 'Uses UPower when available.'],
        ['bypassFullscreen', 'Use native behavior around fullscreen windows', 'Applies to the window’s monitor.'],
    ])
        performanceSwitches.set(key, toggle(tuning, title, store.current.performance[key], value => changePerformance(key, value), subtitle));

    const diagnostics = group(page, 'Diagnostics');
    const health = row(diagnostics, 'Integration status');
    const status = () => {
        try {
            const report = JSON.parse(settings.get_string('diagnostics'));
            health.subtitle = [report.shell && 'GNOME Shell ' + report.shell, report.session,
                report.hooks ? 'WindowFX active' : report.reason, ...(report.conflicts ?? [])].filter(Boolean).join(' · ') ||
                'No status has been published. Enable WindowFX to inspect integration.';
        } catch {
            health.subtitle = 'Compositor status is unavailable.';
        }
    };
    const diagnosticSignal = settings.connect('changed::diagnostics', status);
    status();
    action(diagnostics, 'Copy diagnostic information', 'Copy', async () => {
        try {
            const report = await service('Status').catch(() => JSON.parse(settings.get_string('diagnostics')));
            window.get_clipboard().set(JSON.stringify(report, null, 2));
            notify('Diagnostics copied');
        } catch (error) {
            notify(error.message);
        }
    });

    const files = group(page, 'Configuration');
    const picker = async save => {
        const dialog = new Gtk.FileDialog({title: save ? 'Export WindowFX Configuration' : 'Import WindowFX Configuration'});
        if (save)
            dialog.set_initial_name('windowfx-config.json');
        const file = await new Promise((resolve, reject) => {
            dialog[save ? 'save' : 'open'](window, null, (object, result) => {
                try {
                    resolve(object[save ? 'save_finish' : 'open_finish'](result));
                } catch (error) {
                    reject(error);
                }
            });
        });
        return file;
    };
    action(files, 'Import configuration', 'Import', async () => {
        try {
            const path = await picker(false);
            const [, bytes] = await new Promise((resolve, reject) => {
                path.load_contents_async(null, (file, result) => {
                    try {
                        resolve(file.load_contents_finish(result));
                    } catch (error) {
                        reject(error);
                    }
                });
            });
            store.replace(parseConfiguration(new TextDecoder().decode(bytes)));
            notify('Configuration imported');
        } catch (error) {
            if (!error.matches?.(Gtk.dialog_error_quark(), Gtk.DialogError.DISMISSED))
                notify(error.message);
        }
    });
    action(files, 'Export configuration', 'Export', async () => {
        try {
            const path = await picker(true);
            const bytes = new TextEncoder().encode(JSON.stringify(store.current, null, 2) + '\n');
            await new Promise((resolve, reject) => {
                path.replace_contents_async(bytes, null, false, Gio.FileCreateFlags.PRIVATE, null, (file, result) => {
                    try {
                        resolve(file.replace_contents_finish(result));
                    } catch (error) {
                        reject(error);
                    }
                });
            });
            notify('Configuration exported');
        } catch (error) {
            if (!error.matches?.(Gtk.dialog_error_quark(), Gtk.DialogError.DISMISSED))
                notify(error.message);
        }
    });
    action(files, 'Reset preferences', 'Reset…', () => {
        const confirm = new Adw.MessageDialog({transient_for: window, modal: true,
            heading: 'Reset WindowFX preferences?', body: 'This clears your application rules, presets, favorites and event settings.'});
        confirm.add_response('cancel', 'Cancel');
        confirm.add_response('reset', 'Reset');
        confirm.set_default_response('cancel');
        confirm.set_response_appearance('reset', Adw.ResponseAppearance.DESTRUCTIVE);
        confirm.connect('response', (_, value) => {
            if (value === 'reset') {
                store.replace(normalizeConfiguration());
                notify('Defaults restored');
            }
        });
        confirm.present();
    });

    const refresh = () => {
        refreshing = true;
        try {
            const performance = store.current.performance;
            quality.selected = ['low', 'balanced', 'high'].indexOf(performance.quality);
            concurrent.reset(performance.concurrency);
            for (const [key, widget] of performanceSwitches)
                widget.active = performance[key];
            renderRules();
        } finally {
            refreshing = false;
        }
    };
    store.listeners.add(refresh);
    return () => {
        settings.disconnect(diagnosticSignal);
        store.listeners.delete(refresh);
    };
}
