// SPDX-License-Identifier: GPL-3.0-or-later
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {EFFECTS, EVENTS, MODES, effectsFor, supportedChoices} from './src/catalog.js';
import {normalizeConfiguration, parseConfiguration} from './src/config.js';
import {service} from './src/bus-client.js';
import {showEditor} from './src/prefs-editor.js';
import {action, button, entry, group, numeric, page, row, selection, toggle} from './src/prefs-widgets.js';
import {SettingsStore} from './src/settings.js';

const eventKeys = Object.keys(EVENTS);
const nameOf = id => MODES[id] ?? EFFECTS[id]?.name;
const choicesFor = event => Object.fromEntries(supportedChoices(event).map(id => [id, nameOf(id)]));
const opposite = {open: 'close', close: 'open', minimize: 'restore', restore: 'minimize',
    maximize: 'unmaximize', unmaximize: 'maximize'};

export default class WindowFXPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const store = new SettingsStore(settings);
        const resource = Gio.Resource.load(this.path + '/resources/windowfx.gresource');
        Gio.resources_register(resource);
        window.set_default_size(860, 760);
        window.set_search_enabled(true);
        window.set_title('WindowFX');
        const notify = (title, parent = window) => parent.add_toast(new Adw.Toast({title}));
        const preview = async (request, parent = window) => {
            try {
                const status = await service('Status');
                if (!status.hooks)
                    throw new Error(status.reason || 'Enable WindowFX first.');
                const child = Gio.Subprocess.new(['gjs', '-m', this.path + '/studio.js', JSON.stringify(request)],
                    Gio.SubprocessFlags.STDOUT_SILENCE | Gio.SubprocessFlags.STDERR_PIPE);
                child.communicate_utf8_async(null, null, (process, result) => {
                    try {
                        const [, , stderr] = process.communicate_utf8_finish(result);
                        if (!process.get_successful())
                            notify(stderr.trim().slice(0, 220) || 'Studio failed to start.', parent);
                    } catch (error) {
                        notify(error.message, parent);
                    }
                });
            } catch (error) {
                notify(error.message, parent);
            }
        };
        const editor = (id, event) => showEditor(window, store, id, event, preview);

        const animations = page(window, 'Animations', 'preferences-desktop-effects-symbolic');
        const master = group(animations, 'Window animations', 'Choose what happens when a window changes state.');
        const masterSwitch = toggle(master, 'Enable WindowFX', store.current.enabled,
            enabled => store.update(config => { config.enabled = enabled; }));
        const eventGroup = group(animations, 'Window events');
        const refreshEvents = new Map();
        for (const event of eventKeys) {
            const widget = new Adw.ExpanderRow({title: EVENTS[event]});
            eventGroup.add(widget);
            const add = {add: item => widget.add_row(item)};
            const refresh = () => {
                const profile = store.current.events[event];
                const selected = profile.selection;
                widget.subtitle = [nameOf(selected), profile.duration ? profile.duration + ' ms' : null,
                    EFFECTS[selected] ? 'Compatible' : null].filter(Boolean).join(' · ');
            };
            const selector = selection(add, 'Effect', choicesFor(event), store.current.events[event].selection,
                value => {
                    store.update(config => { config.events[event].selection = value; });
                    refresh();
                });
            const length = numeric(add, 'Duration override', store.current.events[event].duration ?? 0, 0, 3000, 10, value => {
                store.update(config => {
                    if (value)
                        config.events[event].duration = Math.max(60, value);
                    else
                        delete config.events[event].duration;
                });
                refresh();
            }, 'Milliseconds. 0 uses the effect’s own duration.', 0);
            const controls = row(add, 'Event controls');
            controls.add_suffix(button('Effect settings', () => {
                const id = store.current.events[event].selection;
                if (EFFECTS[id])
                    editor(id, event);
                else
                    notify('Choose an effect to edit its parameters.');
            }, 'emblem-system-symbolic'));
            controls.add_suffix(button('Preview', () => preview({action: event}), 'media-playback-start-symbolic'));
            controls.add_suffix(button('Reset event', () => {
                const defaults = normalizeConfiguration().events[event];
                store.update(config => { config.events[event] = defaults; });
                selector.selected = supportedChoices(event).indexOf(defaults.selection);
                length.reset(0);
                refresh();
            }, 'edit-undo-symbolic'));
            refreshEvents.set(event, () => {
                const current = store.current.events[event];
                selector.selected = supportedChoices(event).indexOf(current.selection);
                length.reset(current.duration ?? 0);
                refresh();
            });
            refresh();
        }

        const library = page(window, 'Effects', 'applications-graphics-symbolic');
        const searchGroup = group(library, 'Effect library', 'Explore the collection and open an editor for each effect.');
        const search = new Gtk.SearchEntry({placeholder_text: 'Search effects', accessible_role: Gtk.AccessibleRole.SEARCH_BOX});
        searchGroup.add(search);
        let category = 'all';
        let libraryRows = null;
        selection(searchGroup, 'Category', {all: 'All effects', Motion: 'Motion', Digital: 'Digital',
            Particles: 'Particles', Geometry: 'Geometry', favorites: 'Favorites'}, category, value => {
            category = value;
            renderLibrary();
        });
        search.connect('search-changed', () => renderLibrary());
        const renderLibrary = () => {
            if (libraryRows)
                library.remove(libraryRows);
            libraryRows = group(library, 'Collection');
            let visible = 0;
            for (const [id, effect] of Object.entries(EFFECTS).sort(([, a], [, b]) => a.name.localeCompare(b.name))) {
                const favorite = store.current.favorites.includes(id);
                const matchesCategory = category === 'all' || effect.category === category || (category === 'favorites' && favorite);
                const matchesSearch = [effect.name, effect.description, effect.category].join(' ').toLowerCase()
                    .includes(search.text.trim().toLowerCase());
                if (!matchesCategory || !matchesSearch)
                    continue;
                visible++;
                const widget = row(libraryRows, effect.name,
                    effect.description + '\n' + effect.events.map(event => EVENTS[event]).join(' · '));
                if (effect.preview) {
                    const picture = Gtk.Picture.new_for_resource('/dev/windowfx/previews/' + effect.preview);
                    picture.set_size_request(72, 48);
                    picture.add_css_class('card');
                    widget.add_prefix(picture);
                }
                const star = button(favorite ? 'Remove favorite' : 'Add favorite', () => {
                    store.update(config => {
                        config.favorites = favorite ? config.favorites.filter(key => key !== id) : [...config.favorites, id];
                    });
                    renderLibrary();
                }, favorite ? 'starred-symbolic' : 'non-starred-symbolic');
                widget.add_suffix(star);
                const edit = button('Edit ' + effect.name, () => editor(id), 'emblem-system-symbolic');
                widget.add_suffix(edit);
                widget.activatable_widget = edit;
            }
            if (!visible)
                row(libraryRows, 'No matching effects');
        };
        renderLibrary();

        const application = page(window, 'Applications', 'application-x-executable-symbolic');
        const apps = group(application, 'Application rules',
            'App rules inherit event settings. Scope a rule to normal windows, dialogs or utilities.');
        const installed = Object.fromEntries(Gio.AppInfo.get_all().filter(app => app.should_show() && app.get_id())
            .sort((a, b) => a.get_display_name().localeCompare(b.get_display_name()))
            .map(app => [app.get_id(), app.get_display_name()]));
        let selectedApp = Object.keys(installed)[0];
        selection(apps, 'Installed application', installed, selectedApp, value => { selectedApp = value; });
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
        let ruleList;
        function renderRules() {
            if (ruleList)
                application.remove(ruleList);
            ruleList = group(application, 'Saved rules');
            const rules = Object.keys(store.current.rules);
            if (rules.length === 0)
                row(ruleList, 'No application rules');
            for (const id of rules) {
                const widget = row(ruleList, installed[id] ?? id, id);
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
            const dialog = new Adw.PreferencesWindow({title: installed[id] ?? id, modal: true,
                transient_for: window, default_width: 670, default_height: 680, search_enabled: false});
            const rulesPage = page(dialog, 'Application Rule', 'application-x-executable-symbolic');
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
                    const eventChoices = {inherit: 'Inherit ' + nameOf(store.current.events[event].selection), ...choicesFor(event)};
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
            dialog.present();
        }
        renderRules();

        const random = page(window, 'Random', 'media-playlist-shuffle-symbolic');
        const poolEvent = group(random, 'Random pools', 'Enable Random Pool for an event to use its weighted effect list.');
        let poolKey = 'open';
        let weightRows;
        let poolOptions;
        selection(poolEvent, 'Window event', EVENTS, poolKey, value => {
            poolKey = value;
            renderPool();
        });
        const renderPool = () => {
            if (weightRows)
                random.remove(weightRows);
            if (poolOptions)
                random.remove(poolOptions);
            poolOptions = group(random, 'Pool options');
            const weightActions = row(poolOptions, 'Pool membership');
            weightActions.add_suffix(button('Select all', () => {
                store.update(config => {
                    config.pools[poolKey].weights = Object.fromEntries(effectsFor(poolKey).map(id => [id, 1]));
                });
                renderPool();
            }));
            weightActions.add_suffix(button('Clear all', () => {
                store.update(config => { config.pools[poolKey].weights = {}; });
                renderPool();
            }));
            for (const [key, title] of [['favoritesOnly', 'Favorites only'], ['avoidRepeat', 'Avoid immediate repetition'],
                ['varyParams', 'Vary colors and numeric parameters']]) {
                toggle(poolOptions, title, store.current.pools[poolKey][key],
                    value => store.update(config => { config.pools[poolKey][key] = value; }));
            }
            weightRows = group(random, 'Weights', '0 excludes an effect. A weight of 2 is twice as likely as a weight of 1.');
            for (const id of effectsFor(poolKey)) {
                numeric(weightRows, EFFECTS[id].name, store.current.pools[poolKey].weights[id] ?? 0, 0, 20, 1, value => {
                    store.update(config => {
                        const weights = config.pools[poolKey].weights;
                        if (value === 0)
                            delete weights[id];
                        else
                            weights[id] = value;
                    });
                }, '', 1, false);
            }
        };
        renderPool();

        const studio = page(window, 'Studio', 'video-display-symbolic');
        const studioOptions = group(studio, 'Test window', 'Use a real GTK window to exercise the same animation paths as your applications.');
        const size = {width: 720, height: 460, theme: 'system'};
        for (const [key, label] of [['width', 'Window width'], ['height', 'Window height']])
            numeric(studioOptions, label, size[key], 280, 1250, 10, value => { size[key] = value; }, 'Applied on next opening.', size[key]);
        selection(studioOptions, 'Appearance', {system: 'Follow system', light: 'Light content', dark: 'Dark content'},
            size.theme, value => { size.theme = value; });
        const tests = group(studio, 'Test a transition');
        let last = 'open';
        selection(tests, 'Selected transition', EVENTS, last, value => { last = value; });
        const replay = row(tests, 'Selected test');
        replay.add_suffix(button('Replay selected animation', () => preview({action: last, options: size}), 'media-playback-start-symbolic'));
        replay.add_suffix(button('Test both directions', () => preview({actions: [last, opposite[last]], options: {...size, pause: 850}}),
            'media-playlist-repeat-symbolic'));
        for (const event of eventKeys)
            action(tests, EVENTS[event], 'Test', () => preview({action: event, options: size}));

        const performance = page(window, 'Performance', 'utilities-system-monitor-symbolic');
        const tuning = group(performance, 'Rendering');
        const changePerformance = (key, value) => store.update(config => { config.performance[key] = value; });
        selection(tuning, 'Quality preset', {low: 'Power Saver', balanced: 'Balanced', high: 'High Quality'},
            store.current.performance.quality, value => changePerformance('quality', value), 'Controls Magic Lamp mesh detail.');
        numeric(tuning, 'Concurrent animation limit', store.current.performance.concurrency, 1, 16, 1,
            value => changePerformance('concurrency', value), 'Power Saver caps custom transitions at three.', 6);
        for (const [key, title, subtitle] of [
            ['reducedMotion', 'Respect reduced motion', 'Follow the desktop animation setting.'],
            ['batterySaver', 'Use native behavior on battery', 'Uses UPower when available.'],
            ['bypassFullscreen', 'Use native behavior around fullscreen windows', 'Applies to the window’s monitor.'],
        ])
            toggle(tuning, title, store.current.performance[key], value => changePerformance(key, value), subtitle);

        const diagnostics = group(performance, 'Compositor');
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

        const about = page(window, 'Settings', 'preferences-system-symbolic');
        const files = group(about, 'Configuration', 'Back up or restore effects, pools, presets and application rules.');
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
        const refresh = () => {
            masterSwitch.active = store.current.enabled;
            for (const update of refreshEvents.values())
                update();
            renderLibrary();
            renderRules();
            renderPool();
        };
        action(files, 'Import configuration', 'Import', async () => {
            try {
                const path = await picker(false);
                const [ok, bytes] = path.load_contents(null);
                if (!ok)
                    throw new Error('The configuration file could not be read.');
                store.replace(parseConfiguration(new TextDecoder().decode(bytes)));
                refresh();
                notify('Configuration imported. Reopen Preferences to refresh performance controls.');
            } catch (error) {
                if (!error.matches?.(Gtk.dialog_error_quark(), Gtk.DialogError.DISMISSED))
                    notify(error.message);
            }
        });
        action(files, 'Export configuration', 'Export', async () => {
            try {
                const path = await picker(true);
                const bytes = new TextEncoder().encode(JSON.stringify(store.current, null, 2) + '\n');
                path.replace_contents(bytes, null, false, Gio.FileCreateFlags.PRIVATE, null);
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
                    refresh();
                    notify('Defaults restored. Reopen Preferences to refresh performance controls.');
                }
            });
            confirm.present();
        });
        const recovery = group(about, 'Troubleshooting');
        action(recovery, 'Emergency animation disable', 'Disable', () => {
            masterSwitch.active = false;
            notify('WindowFX animations disabled');
        }, 'Finishes active effects and returns subsequent events to GNOME.');
        row(recovery, 'Disable the extension from a terminal', 'gnome-extensions disable windowfx@windowfx.dev');
        row(recovery, 'Competing animation extensions',
            'Temporarily disable the extension named under Performance, then re-enable it when you finish testing.');
        const credits = group(about, 'About WindowFX');
        row(credits, 'WindowFX · Version 1', 'GPL-3.0-or-later · Built for GNOME Shell 46');
        row(credits, 'Burn My Windows v49', 'Shaders, textures and reference images by Simon Schneegans and contributors.');
        row(credits, 'Acknowledgments', 'Cinnamon Burn My Windows, Compiz alike Magic Lamp, GNOME and Zorin contributors.');
        window.connect('close-request', () => {
            settings.disconnect(diagnosticSignal);
            store.destroy();
            Gio.resources_unregister(resource);
            return false;
        });
    }
}
