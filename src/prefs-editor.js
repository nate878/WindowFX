// SPDX-License-Identifier: GPL-3.0-or-later
import Adw from 'gi://Adw';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';

import {EASINGS, EFFECTS, EVENTS, sharedEffects, effectsFor} from './catalog.js';
import {eventPool, materialize} from './config.js';
import {action, button, dialog, entry, expander, group, numeric, parameter, row, selection, toggle} from './prefs-widgets.js';

export function showEditor(parent, store, id, event, launchPreview) {
    const effect = EFFECTS[id];
    const title = event ? EVENTS[event] : 'Unified animation';
    const [editor, page] = dialog(parent, effect.name);
    const intro = group(page, title);
    const info = row(intro, effect.name, effect.description);
    if (effect.preview) {
        const picture = Gtk.Picture.new_for_resource('/dev/windowfx/previews/' + effect.preview);
        picture.set_size_request(64, 44);
        picture.set_can_shrink(true);
        info.add_prefix(picture);
    }
    info.add_suffix(favoriteButton(store, id));
    const profile = config => event ? config.events[event] : config.unified;
    let controls, presetControls, timer = 0;
    const updates = [];

    function flush() {
        if (timer) {
            GLib.Source.remove(timer);
            timer = 0;
        }
        if (updates.length) {
            const edits = updates.splice(0);
            store.update(config => {
                const tuning = profile(config).effects[id] ??= {params: {}};
                for (const edit of edits)
                    edit(tuning);
            });
        }
    }

    function edit(update) {
        updates.push(update);
        if (timer)
            GLib.Source.remove(timer);
        timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 120, () => {
            timer = 0;
            flush();
            return GLib.SOURCE_REMOVE;
        });
    }

    const buttons = row(intro, 'Effect controls');
    buttons.add_suffix(button('Preview', () => {
        const override = {selection: id};
        if (updates.length) {
            const saved = profile(store.current).effects[id];
            const tuning = {...saved, params: {...saved?.params}};
            for (const update of updates)
                update(tuning);
            if (saved?.seed !== undefined && tuning.seed === undefined)
                tuning.seed = Math.floor(Math.random() * 2147483648);
            override.effects = {[id]: tuning};
        }
        launchPreview(editor, event ?? effect.events[0], override);
    }, null, 'suggested-action'));
    buttons.add_suffix(button('Reset Effect', () => {
        flush();
        store.update(config => {
            const tuning = profile(config).effects[id];
            if (tuning?.duration !== undefined)
                profile(config).effects[id] = {params: {}, duration: tuning.duration};
            else
                delete profile(config).effects[id];
        });
        render();
    }));

    function render() {
        if (controls)
            page.remove(controls);
        if (presetControls)
            page.remove(presetControls);
        const tuning = materialize(id, profile(store.current).effects[id]);
        controls = group(page, 'Appearance and motion');
        selection(controls, 'Easing', EASINGS, tuning.easing, value => edit(data => { data.easing = value; }));
        for (const [key, definition] of Object.entries(effect.params)) {
            parameter(controls, definition, tuning.params[key], value => {
                edit(data => { data.params[key] = value; });
            });
        }
        if (effect.seed) {
            const fixed = toggle(controls, 'Repeatable variation', tuning.seed !== undefined, value => {
                seed.widget.sensitive = value;
                edit(data => {
                    if (value)
                        data.seed = seed.value();
                    else
                        delete data.seed;
                });
            });
            const seed = numeric(controls, 'Seed', tuning.seed ?? 0, 0, 2147483647, 1,
                value => edit(data => { data.seed = value; }), '', undefined, false);
            seed.widget.sensitive = fixed.active;
        }
        presetControls = group(page, '');
        buildPresets(presetControls);
    }

    function buildPresets(container) {
        const presets = expander(container, 'Presets');
        const selected = Object.fromEntries(Object.entries(store.current.presets)
            .filter(([, preset]) => preset.effect === id).map(([name]) => [name, name]));
        let name = '';
        selection(presets, 'Saved preset', {'': 'Choose a preset', ...selected}, '', value => {
            name = value;
            apply.sensitive = remove.sensitive = Boolean(name);
        });
        const apply = action(presets, 'Use selected preset', 'Apply', () => {
            flush();
            store.update(config => {
                const data = config.presets[name];
                if (!data)
                    return;
                const {effect: _, duration, ...appearance} = data;
                const current = profile(config);
                current.effects[id] = {...appearance, duration: current.effects[id]?.duration};
                if (duration !== undefined)
                    current.duration = duration;
            });
            render();
        }, 'Includes the saved duration when available.');
        const remove = action(presets, 'Remove selected preset', 'Delete', () => {
            flush();
            store.update(config => { delete config.presets[name]; });
            render();
        });
        apply.sensitive = remove.sensitive = false;
        const newName = entry(presets, 'New preset name');
        action(presets, 'Keep these settings as a preset', 'Save', () => {
            flush();
            const key = newName.text.trim();
            if (!key || Object.hasOwn(store.current.presets, key)) {
                editor.add_toast(new Adw.Toast({title: 'Enter a new, unused preset name.'}));
                return;
            }
            store.update(config => {
                const current = profile(config);
                config.presets[key] = {effect: id, ...materialize(id, current.effects[id], current.duration)};
            });
            if (!Object.hasOwn(store.current.presets, key)) {
                editor.add_toast(new Adw.Toast({title: 'Enter a valid preset name of up to 128 characters.'}));
                return;
            }
            render();
            editor.add_toast(new Adw.Toast({title: 'Preset saved'}));
        });
    }

    render();
    editor.connect('close-request', () => {
        flush();
        return false;
    });
    editor.present();
}

function favoriteButton(store, id, onChange = () => {}) {
    const control = button('Toggle favorite', () => {
        store.update(config => {
            if (config.favorites.includes(id))
                config.favorites = config.favorites.filter(item => item !== id);
            else
                config.favorites.push(id);
        });
        refresh();
        onChange();
    }, 'starred-symbolic');
    function refresh() {
        const favorite = store.current.favorites.includes(id);
        control.icon_name = favorite ? 'starred-symbolic' : 'non-starred-symbolic';
        control.tooltip_text = favorite ? 'Remove from favorites' : 'Add to favorites';
    }
    refresh();
    return control;
}

export function showRandom(parent, store, event) {
    const [window, page] = dialog(parent, 'Customize Random');
    const ids = event ? effectsFor(event) : sharedEffects;
    const read = () => eventPool(store.current, event);
    const edit = change => store.update(config => change(eventPool(config, event)));
    const options = group(page, event ? EVENTS[event] : 'Shared selection');
    toggle(options, 'Avoid immediate repeats', read().avoidRepeat, value => edit(pool => { pool.avoidRepeat = value; }));
    const filter = toggle(options, 'Use only favorites', read().favoritesOnly, value => {
        edit(pool => { pool.favoritesOnly = value; });
        refresh();
    });
    const list = group(page, 'Effects');
    const search = new Gtk.SearchEntry({placeholder_text: 'Search effects'});
    list.set_header_suffix(search);
    const bulk = row(list, 'Selection');
    bulk.add_suffix(button('Select all', () => {
        edit(pool => {
            for (const id of ids)
                pool.weights[id] ??= 1;
        });
        refresh();
    }));
    bulk.add_suffix(button('Clear all', () => {
        edit(pool => { pool.weights = {}; });
        refresh();
    }));
    const status = row(list, '');
    const choices = new Map();
    let refreshing = false;
    for (const id of ids) {
        const item = row(list, EFFECTS[id].name);
        const checkbox = new Gtk.CheckButton({valign: Gtk.Align.CENTER});
        item.add_prefix(checkbox);
        item.activatable_widget = checkbox;
        checkbox.update_property([Gtk.AccessibleProperty.LABEL], [EFFECTS[id].name]);
        checkbox.connect('toggled', () => {
            if (refreshing)
                return;
            edit(pool => {
                if (checkbox.active)
                    pool.weights[id] = 1;
                else
                    delete pool.weights[id];
            });
            refresh();
        });
        item.add_suffix(favoriteButton(store, id, refresh));
        choices.set(id, {item, checkbox});
    }
    const advanced = expander(group(page, ''), 'Advanced random settings');
    toggle(advanced, 'Vary colors and numeric parameters', read().varyParams, value => {
        edit(pool => { pool.varyParams = value; });
    });
    const weights = expander(advanced, 'Weights', 'Higher weights make an enabled effect more likely.');
    for (const [id, choice] of choices) {
        choice.weight = numeric(weights, EFFECTS[id].name, 1, 1, 20, 1, value => {
            if (!refreshing)
                edit(pool => { pool.weights[id] = value; });
        }, '', undefined, false);
    }

    function refresh() {
        const pool = read();
        const query = search.text.trim().toLowerCase();
        const eligible = ids.filter(id => pool.weights[id] && (!filter.active || store.current.favorites.includes(id)));
        let visible = 0;
        refreshing = true;
        try {
            for (const [id, choice] of choices) {
                choice.item.visible = EFFECTS[id].name.toLowerCase().includes(query) &&
                    (!filter.active || store.current.favorites.includes(id));
                visible += Number(choice.item.visible);
                choice.checkbox.active = Boolean(pool.weights[id]);
                choice.weight.widget.visible = choice.checkbox.active;
                choice.weight.reset(pool.weights[id] ?? 1);
            }
            status.title = visible ? eligible.length + ' eligible effects' : 'No matching effects';
            status.subtitle = eligible.length ? (event ? '' : 'Each window event uses its compatible effects.')
                : event ? 'WindowFX uses the system animation.'
                    : 'WindowFX uses the resizing fallback or the system animation.';
        } finally {
            refreshing = false;
        }
    }

    search.connect('search-changed', refresh);
    refresh();
    window.present();
}
