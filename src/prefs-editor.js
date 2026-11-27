// SPDX-License-Identifier: GPL-3.0-or-later
import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk?version=4.0';

import {EASINGS, EFFECTS, EVENTS, compatible, effectsFor, incompatibility} from './catalog.js';
import {materialize} from './config.js';
import {action, button, entry, group, numeric, page, parameter, row, selection} from './prefs-widgets.js';

export function showEditor(parent, store, id, initialEvent, preview) {
    const effect = EFFECTS[id];
    const editor = new Adw.PreferencesWindow({
        title: effect.name + ' · WindowFX', transient_for: parent, modal: true,
        default_width: 700, default_height: 670, search_enabled: false,
    });
    const effectPage = page(editor, 'Effect Editor', 'preferences-color-symbolic');
    const main = group(effectPage, effect.name, effect.description);
    const controls = group(effectPage, 'Parameters', 'Changes apply when saved. Preview uses the current draft.');
    const presets = group(effectPage, 'Presets', 'Presets can be shared across compatible events.');
    const selected = Object.hasOwn(EVENTS, initialEvent) ? initialEvent : effect.events[0];
    let event = selected;
    let draft;
    let settingsGroup = null;
    let presetGroup = null;

    function notify(title) {
        editor.add_toast(new Adw.Toast({title}));
    }

    function setEvent(value) {
        event = value;
        draft = materialize(id, store.current.events[event].effects[id]);
        render();
    }

    selection(main, 'Event', EVENTS, event, setEvent);

    function render() {
        if (settingsGroup)
            effectPage.remove(settingsGroup);
        settingsGroup = group(effectPage, compatible(id, event) ? EVENTS[event] : 'Unavailable',
            incompatibility(id, event));
        if (!compatible(id, event))
            return;
        numeric(settingsGroup, 'Effect duration', draft.duration, 60, 3000, 10,
            value => { draft.duration = value; }, 'Milliseconds. An event-wide duration takes priority.',
            effect.duration);
        selection(settingsGroup, 'Easing', EASINGS, draft.easing, value => { draft.easing = value; });
        if (effect.seed) {
            const seedRow = numeric(settingsGroup, 'Fixed seed', draft.seed ?? 0, 0, 2147483647, 1,
                value => { draft.seed = value; }, 'Set a repeatable seed for this effect.', undefined, false);
            seedRow.widget.add_suffix(button('Use a random seed', () => {
                draft.seed = undefined;
                notify('Random seed enabled');
            }, 'media-playlist-shuffle-symbolic'));
        }
        for (const [key, definition] of Object.entries(effect.params))
            parameter(settingsGroup, definition, draft.params[key], value => { draft.params[key] = value; });

        const apply = row(settingsGroup, 'Use this draft');
        apply.add_suffix(button('Preview', () => {
            const eventData = store.current.events[event];
            const options = {overrides: {[event]: {
                selection: id, duration: eventData.duration, effects: {[id]: draft},
            }}};
            preview({action: event, options}, editor);
        }, 'media-playback-start-symbolic'));
        apply.add_suffix(button('Save for ' + EVENTS[event], () => {
            store.update(config => { config.events[event].effects[id] = draft; });
            notify('Saved for ' + EVENTS[event].toLowerCase());
        }, null, 'suggested-action'));
        apply.add_suffix(button('Reset draft', () => {
            draft = materialize(id);
            render();
        }, 'edit-undo-symbolic'));
    }

    function renderPresets(preferred = '') {
        if (presetGroup)
            effectPage.remove(presetGroup);
        presetGroup = group(effectPage, 'Manage Presets');
        const options = {'': 'Choose a preset'};
        for (const [name, value] of Object.entries(store.current.presets)) {
            if (value.effect === id)
                options[name] = name;
        }
        let chosen = preferred;
        selection(presetGroup, 'Saved presets', options, preferred, value => { chosen = value; });
        const name = entry(presetGroup, 'Preset name');
        const commands = row(presetGroup, 'Preset actions');
        const save = (kind, data) => {
            const newName = name.text.trim();
            if (!newName || Object.hasOwn(store.current.presets, newName)) {
                notify('Enter a new, unused preset name.');
                return;
            }
            store.update(config => { config.presets[newName] = {effect: id, ...data}; });
            if (!Object.hasOwn(store.current.presets, newName)) {
                notify('Use up to 128 letters, numbers, spaces or common filename characters.');
                return;
            }
            if (kind === 'rename')
                store.update(config => { delete config.presets[chosen]; });
            renderPresets(newName);
            notify('Saved preset');
        };
        commands.add_suffix(button('Load preset', () => {
            if (chosen) {
                draft = materialize(id, store.current.presets[chosen]);
                render();
                notify('Loaded as a draft');
            }
        }, 'document-open-symbolic'));
        commands.add_suffix(button('Save draft as a new preset', () => save('new', draft), 'document-save-symbolic'));
        commands.add_suffix(button('Duplicate preset', () => {
            if (chosen)
                save('copy', store.current.presets[chosen]);
        }, 'edit-copy-symbolic'));
        commands.add_suffix(button('Rename preset', () => {
            if (chosen)
                save('rename', store.current.presets[chosen]);
        }, 'document-edit-symbolic'));
        commands.add_suffix(button('Delete preset', () => {
            if (chosen) {
                store.update(config => { delete config.presets[chosen]; });
                renderPresets();
                notify('Deleted preset');
            }
        }, 'user-trash-symbolic'));
    }
    controls.add(new Gtk.Label({label: 'Sliders mark the original default. Use the adjacent field for exact values.',
        wrap: true, xalign: 0, css_classes: ['dim-label']}));
    action(presets, 'Preset workflow', 'Manage', () => renderPresets(), 'Save, load, duplicate, rename or delete.');
    setEvent(event);
    renderPresets();
    editor.present();
    return editor;
}
