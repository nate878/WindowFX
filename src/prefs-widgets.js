// SPDX-License-Identifier: GPL-3.0-or-later
import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk?version=4.0';
import Gtk from 'gi://Gtk?version=4.0';

export function group(container, title, description) {
    const widget = new Adw.PreferencesGroup({title, description: description ?? ''});
    container.add(widget);
    return widget;
}

export function page(window, title, icon) {
    const widget = new Adw.PreferencesPage({title, icon_name: icon});
    window.add(widget);
    return widget;
}

export function dialog(parent, title) {
    const window = new Adw.PreferencesWindow({
        title, modal: true, transient_for: parent, destroy_with_parent: true,
        default_width: 520, default_height: 560, search_enabled: false,
    });
    return [window, page(window, title, 'preferences-system-symbolic')];
}

export function expander(container, title, subtitle = '') {
    const widget = new Adw.ExpanderRow({title, subtitle, use_markup: false});
    container.add(widget);
    return {widget, add: child => widget.add_row(child)};
}

export function row(parent, title, subtitle = '') {
    const widget = new Adw.ActionRow({title, subtitle, use_markup: false});
    parent.add(widget);
    return widget;
}

export function button(title, activate, icon, css = 'flat') {
    const widget = new Gtk.Button({
        valign: Gtk.Align.CENTER, tooltip_text: title,
        css_classes: [css], ...(icon ? {icon_name: icon} : {label: title}),
    });
    if (icon)
        widget.update_property([Gtk.AccessibleProperty.LABEL], [title]);
    widget.connect('clicked', activate);
    return widget;
}

export function action(parent, title, label, callback, subtitle = '') {
    const widget = row(parent, title, subtitle);
    const control = button(label, callback);
    widget.add_suffix(control);
    widget.activatable_widget = control;
    return widget;
}

export function selection(parent, title, choices, value, change, subtitle = '') {
    const values = Object.keys(choices);
    const widget = new Adw.ComboRow({title, subtitle, use_markup: false,
        model: Gtk.StringList.new(Object.values(choices)), selected: Math.max(0, values.indexOf(value))});
    widget.connect('notify::selected', () => {
        const selected = values[widget.selected];
        if (selected !== undefined)
            change(selected, widget);
    });
    parent.add(widget);
    return widget;
}

export function toggle(parent, title, value, change, subtitle = '') {
    const widget = new Adw.SwitchRow({title, subtitle, active: value, use_markup: false});
    widget.connect('notify::active', () => change(widget.active));
    parent.add(widget);
    return widget;
}

export function numeric(parent, title, value, min, max, step, change, subtitle = '', resetValue, slider = true) {
    const widget = row(parent, title, subtitle);
    const adjustment = new Gtk.Adjustment({lower: min, upper: max, value,
        step_increment: step, page_increment: 10 * step});
    const digits = step >= 1 ? 0 : Math.min(4, String(step).split('.')[1]?.length ?? 2);
    if (slider) {
        const scale = new Gtk.Scale({adjustment, orientation: Gtk.Orientation.HORIZONTAL,
            valign: Gtk.Align.CENTER, width_request: 100, hexpand: true, draw_value: false});
        if (resetValue !== undefined && resetValue >= min && resetValue <= max)
            scale.add_mark(resetValue, Gtk.PositionType.BOTTOM, null);
        scale.update_property([Gtk.AccessibleProperty.LABEL], [title]);
        widget.add_suffix(scale);
    }
    const spin = new Gtk.SpinButton({adjustment, digits, numeric: true, valign: Gtk.Align.CENTER});
    spin.update_property([Gtk.AccessibleProperty.LABEL], [title]);
    spin.set_width_chars(digits ? 6 : Math.max(4, String(max).length));
    widget.add_suffix(spin);
    widget.activatable_widget = spin;
    adjustment.connect('value-changed', () => change(adjustment.value));
    return {widget, value: () => adjustment.value, reset: next => { adjustment.value = next; }};
}

export function parameter(parent, definition, value, change) {
    const title = definition.label;
    const description = definition.description ?? '';
    const defaultValue = definition.default;
    let widget, reset;
    if (definition.type === 'b') {
        widget = toggle(parent, title, value, change, description);
        reset = () => { widget.active = defaultValue; };
    } else if (definition.type === 's') {
        widget = row(parent, title, description);
        const rgba = new Gdk.RGBA();
        if (!rgba.parse(value))
            rgba.parse(defaultValue);
        const chooser = new Gtk.ColorButton({rgba, use_alpha: true, valign: Gtk.Align.CENTER});
        chooser.update_property([Gtk.AccessibleProperty.LABEL], [title]);
        chooser.connect('color-set', () => change(chooser.get_rgba().to_string()));
        widget.add_suffix(chooser);
        widget.activatable_widget = chooser;
        reset = () => {
            rgba.parse(defaultValue);
            chooser.set_rgba(rgba);
            change(defaultValue);
        };
    } else {
        const field = numeric(parent, title, value, definition.min, definition.max, definition.step,
            change, description, defaultValue);
        widget = field.widget;
        reset = () => field.reset(defaultValue);
    }
    widget.add_suffix(button('Reset ' + title, reset, 'edit-undo-symbolic'));
}

export function entry(parent, title, initial = '') {
    const widget = new Adw.EntryRow({title, text: initial});
    parent.add(widget);
    return widget;
}
