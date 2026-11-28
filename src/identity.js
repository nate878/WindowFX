// SPDX-License-Identifier: GPL-3.0-or-later
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';

const tracker = () => Shell.WindowTracker.get_default();
const distinct = values => [...new Set(values.filter(value => typeof value === 'string' && value.length > 0))];
const dialogTypes = [Meta.WindowType.DIALOG, Meta.WindowType.MODAL_DIALOG];

export function windowIdentity(window) {
    const app = tracker().get_window_app(window);
    const appId = app?.is_window_backed() ? null : app?.get_id();
    const gtk = window.get_gtk_application_id();
    const wmClass = window.get_wm_class();
    const instance = window.get_wm_class_instance();
    return distinct([appId, gtk && gtk + '.desktop', gtk, wmClass, instance]);
}

export function windowScope(window) {
    const type = window.get_window_type();
    if (type === Meta.WindowType.UTILITY || type === Meta.WindowType.TOOLBAR)
        return 'utility';
    if (dialogTypes.includes(type) ||
        (type === Meta.WindowType.NORMAL && window.get_transient_for()))
        return 'dialog';
    return type === Meta.WindowType.NORMAL ? 'normal' : null;
}
