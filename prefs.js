// SPDX-License-Identifier: GPL-3.0-or-later
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {EFFECTS, EVENTS, MODES, compatible, geometryFallbacks, sharedEffects} from './src/catalog.js';
import {copyEvent, durationFor} from './src/config.js';
import {service} from './src/bus-client.js';
import {addAdvanced, choicesFor, nameOf} from './src/prefs-advanced.js';
import {legacySettings} from './src/legacy-settings.js';
import {showEditor, showRandom} from './src/prefs-editor.js';
import {button, dialog, expander, group, numeric, page, row, selection, toggle} from './src/prefs-widgets.js';
import {SettingsStore} from './src/settings.js';

const choices = ids => Object.fromEntries(ids.map(id => [id, nameOf(id)]));
const events = Object.keys(EVENTS);

export default class WindowFXPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const store = new SettingsStore(settings, console.error, legacySettings(this));
        const resource = Gio.Resource.load(this.path + '/resources/windowfx.gresource');
        Gio.resources_register(resource);
        window.set_default_size(625, 540);
        window.set_search_enabled(false);
        window.set_title('WindowFX');
        const notify = title => window.add_toast(new Adw.Toast({title}));
        const sendStudio = async (request, isCurrent, notifyError) => {
            if (request.action !== 'stop') {
                const status = await service('Status').catch(() => { throw new Error('Enable WindowFX to preview animations.'); });
                if (!status.hooks)
                    throw new Error(status.reason || 'Enable WindowFX to preview animations.');
            }
            if (!isCurrent())
                return;
            const child = Gio.Subprocess.new(['gjs', '-m', this.path + '/studio.js', JSON.stringify(request)],
                Gio.SubprocessFlags.STDOUT_SILENCE | Gio.SubprocessFlags.STDERR_PIPE);
            // The first command owns the Studio process. Its window can outlive the
            // command, so surface failures from stderr without waiting for process exit.
            const stream = new Gio.DataInputStream({base_stream: child.get_stderr_pipe()});
            function read() {
                stream.read_line_async(0, null, (input, result) => {
                    try {
                        const [line] = input.read_line_finish_utf8(result);
                        if (line === null)
                            return;
                        if (line.startsWith('WindowFX preview: '))
                            notifyError(line.slice('WindowFX preview: '.length));
                        read();
                    } catch (error) {
                        notifyError(error.message);
                    }
                });
            }
            read();
        };
        const preview = (parent, firstEvent, label = nameOf(store.current.events[firstEvent]?.selection), id) => {
            const [previewWindow, panel] = dialog(parent, 'Preview');
            previewWindow.set_default_size(450, 340);
            let event = firstEvent;
            let configuredPair = false;
            let closed = false;
            let generation = 0;
            const controls = group(panel, label ?? 'Animation');
            const state = row(controls, 'Real window preview');
            const advanced = expander(controls, 'Preview options');
            const eventChoices = EFFECTS[id] ? Object.fromEntries(EFFECTS[id].events.map(step => [step, EVENTS[step]])) : EVENTS;
            selection(advanced, 'Window event', eventChoices, event, value => { event = value; });
            toggle(advanced, 'Use configured effects in both directions', false, value => { configuredPair = value; });
            const run = async action => {
                const token = ++generation;
                const onError = message => {
                    if (!closed && token === generation)
                        previewWindow.add_toast(new Adw.Toast({title: message}));
                };
                const options = id && (Object.hasOwn(MODES, id) || compatible(id, event))
                    ? {overrides: {[event]: {selection: id}}} : {};
                try {
                    await sendStudio({action, event, configuredPair, options}, () => token === generation, onError);
                } catch (error) {
                    onError(error.message);
                }
            };
            const play = button('Replay', () => run('preview'), null, 'suggested-action');
            state.add_suffix(play);
            state.add_suffix(button('Stop', () => run('stop')));
            const manual = row(advanced, 'Manual transition');
            manual.add_suffix(button('Test', () => run(event)));
            previewWindow.connect('close-request', () => {
                closed = true;
                run('stop');
                return false;
            });
            previewWindow.present();
            run('preview');
        };
        const editEffect = (event, id) => {
            if (id === 'random')
                showRandom(window, store, event);
            else if (Object.hasOwn(EFFECTS, id))
                showEditor(window, store, id, event, (parent, step) => preview(parent, step, nameOf(id), id));
        };

        const animations = page(window, 'Animations', 'preferences-desktop-effects-symbolic');
        const settingsGroup = group(animations, 'Window controls');
        const menu = new Gio.Menu();
        menu.append('About WindowFX', 'window.about-windowfx');
        settingsGroup.set_header_suffix(new Gtk.MenuButton({icon_name: 'open-menu-symbolic',
            tooltip_text: 'WindowFX menu', menu_model: menu}));
        const menuActions = new Gio.SimpleActionGroup();
        const about = new Gio.SimpleAction({name: 'about-windowfx'});
        about.connect('activate', () => {
            new Adw.AboutDialog({application_name: 'WindowFX', application_icon: 'preferences-desktop-effects-symbolic',
                version: this.metadata['version-name'], website: 'https://github.com/nate878/WindowFX',
                developer_name: 'WindowFX contributors',
                license_type: Gtk.License.GPL_3_0,
                comments: 'Window effects for GNOME Shell 46. Includes Burn My Windows shaders, textures and previews.'})
                .present(window);
        });
        menuActions.add_action(about);
        window.insert_action_group('window', menuActions);
        let refreshing = false;
        const master = toggle(settingsGroup, 'Enable WindowFX', store.current.enabled, enabled => {
            if (!refreshing)
                store.update(config => { config.enabled = enabled; });
        });
        const mode = selection(settingsGroup, 'Animation mode', {unified: 'Unified', individual: 'Individual'},
            store.current.mode, value => {
                if (!refreshing)
                    store.update(config => { config.mode = value; });
            });
        const status = row(settingsGroup, 'WindowFX status');
        function updateStatus() {
            let report;
            try {
                report = JSON.parse(settings.get_string('diagnostics'));
            } catch {
                report = {};
            }
            const conflicts = report?.conflicts ?? [];
            status.visible = Boolean(store.current.enabled && !report?.hooks);
            status.subtitle = conflicts.length ? 'Disable in Extensions to use WindowFX: ' + conflicts.join(', ')
                : report?.reason || 'Enable the WindowFX extension in Extensions.';
        }

        const unified = group(animations, 'Unified animation');
        const sharedChoices = choices([...Object.keys(MODES), ...sharedEffects]);
        const shared = selection(unified, 'Effect', sharedChoices, store.current.unified.selection, value => {
            if (!refreshing)
                store.update(config => { config.unified.selection = value; });
        });
        shared.set_enable_search(true);
        const sharedDuration = durationControl(unified, null);
        const sharedControls = row(unified, 'Preview or customize');
        const sharedEdit = button('Customize Effect', () => editEffect(null, store.current.unified.selection));
        sharedControls.add_suffix(sharedEdit);
        sharedControls.add_suffix(button('Preview', () => {
            const selected = store.current.unified.selection;
            preview(window, EFFECTS[selected]?.events[0] ?? 'open', nameOf(selected));
        }, null, 'suggested-action'));

        const fallback = expander(unified, 'Maximize and unmaximize');
        const geometryChoices = choices(geometryFallbacks);
        const fallbackSelector = selection(fallback, 'Fallback effect', geometryChoices,
            store.current.unified.geometryFallback, value => {
                if (!refreshing)
                    store.update(config => { config.unified.geometryFallback = value; });
            });
        const fallbackActions = row(fallback, 'Preview or customize');
        const fallbackEdit = button('Customize Effect', () => editEffect(null, store.current.unified.geometryFallback));
        fallbackActions.add_suffix(fallbackEdit);
        fallbackActions.add_suffix(button('Preview', () => {
            const id = store.current.unified.geometryFallback;
            preview(window, 'maximize', nameOf(id), id);
        }));

        const individual = group(animations, 'Window events');
        const eventRows = new Map();
        for (const event of events) {
            const details = expander(individual, EVENTS[event]);
            const customize = button('Customize ' + EVENTS[event].toLowerCase(), () => {
                editEffect(event, store.current.events[event].selection);
            }, 'preferences-system-symbolic');
            details.widget.add_action(customize);
            details.widget.add_action(button('Preview ' + EVENTS[event].toLowerCase(), () => {
                preview(window, event);
            }, 'media-playback-start-symbolic'));
            const options = choicesFor(event);
            const selector = selection(details, 'Effect', options, store.current.events[event].selection, value => {
                if (!refreshing)
                    store.update(config => { config.events[event].selection = value; });
            });
            selector.set_enable_search(true);
            const duration = durationControl(details, event);
            const copy = row(details, 'Copy settings to other events');
            copy.add_suffix(button('Copy…', () => copySettings(event)));
            eventRows.set(event, {details, options, selector, duration, customize});
        }

        const advanced = page(window, 'Advanced', 'preferences-system-symbolic');
        let disposeAdvanced = () => {};
        let advancedLoaded = false;
        const pageSignal = window.connect('notify::visible-page', () => {
            if (window.get_visible_page() === advanced && !advancedLoaded) {
                advancedLoaded = true;
                disposeAdvanced = addAdvanced(window, advanced, store, settings);
            }
        });

        function durationControl(parent, event) {
            const current = () => event ? store.current.events[event] : store.current.unified;
            const effective = () => durationFor(current(), current().selection);
            const control = numeric(parent, 'Duration', effective() ?? 0, 0, 3000, 10, value => {
                if (!refreshing) {
                    store.update(config => {
                        const profile = event ? config.events[event] : config.unified;
                        if (!value && profile.selection === 'random')
                            delete profile.duration;
                        else
                            profile.duration = Math.max(60, value);
                    });
                }
            }, '', undefined, false);
            const reset = button('Use the effect’s default duration', () => {
                store.update(config => {
                    const profile = event ? config.events[event] : config.unified;
                    delete profile.duration;
                    if (profile.effects[profile.selection])
                        delete profile.effects[profile.selection].duration;
                });
            }, 'edit-undo-symbolic');
            control.widget.add_suffix(reset);
            return () => {
                const profile = current();
                control.widget.visible = profile.selection === 'random' || Object.hasOwn(EFFECTS, profile.selection);
                const value = effective();
                control.widget.subtitle = profile.selection === 'random' ? '0 ms uses each effect’s own duration' : 'Milliseconds';
                control.reset(value ?? 0);
                reset.sensitive = profile.duration !== undefined || profile.effects[profile.selection]?.duration !== undefined;
            };
        }

        function copySettings(source) {
            const id = store.current.events[source].selection;
            const targets = events.filter(event => event !== source && (Object.hasOwn(MODES, id) || compatible(id, event)));
            if (!targets.length) {
                notify('No other event supports this effect.');
                return;
            }
            const [panel, content] = dialog(window, 'Copy ' + EVENTS[source].toLowerCase() + ' settings');
            const copyGroup = group(content, 'Destination');
            const destinations = Object.fromEntries(targets.map(event => [event, EVENTS[event]]));
            let destination = 'all';
            selection(copyGroup, 'Copy to', {all: 'All compatible events', ...destinations}, destination,
                value => { destination = value; });
            const copy = row(copyGroup, 'Effect, duration and customization');
            copy.add_suffix(button('Copy settings', () => {
                store.update(config => {
                    for (const target of destination === 'all' ? targets : [destination])
                        copyEvent(config, source, target);
                });
                panel.close();
                notify('Animation settings copied');
            }, null, 'suggested-action'));
            panel.present();
        }

        const refresh = () => {
            const config = store.current;
            refreshing = true;
            try {
                master.active = config.enabled;
                mode.selected = Number(config.mode === 'individual');
                unified.visible = config.mode === 'unified';
                individual.visible = config.mode === 'individual';
                const id = config.unified.selection;
                shared.selected = Object.keys(sharedChoices).indexOf(id);
                shared.subtitle = id === 'magic-lamp' ? 'Opening and closing use Glide.'
                    : compatible(id, 'maximize') ? 'Opening, closing, minimizing and restoring use their defaults.' : '';
                sharedEdit.visible = id === 'random' || Object.hasOwn(EFFECTS, id);
                sharedEdit.label = id === 'random' ? 'Customize Random' : 'Customize Effect';
                sharedDuration();
                fallback.widget.visible = unified.visible &&
                    (id === 'random' || (Object.hasOwn(EFFECTS, id) && !compatible(id, 'maximize')));
                fallback.widget.subtitle = id === 'random'
                    ? 'Fallback when Random has no resizing effects: ' + nameOf(config.unified.geometryFallback)
                    : nameOf(config.unified.geometryFallback);
                fallbackSelector.selected = geometryFallbacks.indexOf(config.unified.geometryFallback);
                fallbackEdit.visible = Object.hasOwn(EFFECTS, config.unified.geometryFallback);
                for (const [event, {details, options, selector, duration, customize}] of eventRows) {
                    const selected = config.events[event].selection;
                    details.widget.subtitle = nameOf(selected);
                    selector.selected = Object.keys(options).indexOf(selected);
                    customize.visible = selected === 'random' || Object.hasOwn(EFFECTS, selected);
                    customize.tooltip_text = selected === 'random' ? 'Customize Random' : 'Customize Effect';
                    duration();
                }
                updateStatus();
            } finally {
                refreshing = false;
            }
        };
        const diagnosticSignal = settings.connect('changed::diagnostics', updateStatus);
        store.listeners.add(refresh);
        refresh();
        window.connect('close-request', () => {
            window.disconnect(pageSignal);
            settings.disconnect(diagnosticSignal);
            disposeAdvanced();
            store.destroy();
            Gio.resources_unregister(resource);
            return false;
        });
    }
}
