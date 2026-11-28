// SPDX-License-Identifier: GPL-3.0-or-later
import Gio from 'gi://Gio';

export function legacySettings(extension) {
    const source = Gio.SettingsSchemaSource.new_from_directory(
        extension.dir.get_child('schemas').get_path(), Gio.SettingsSchemaSource.get_default(), false);
    // The schema is relocatable so the old dconf location is only used by this
    // read-only migration. Current settings use the fixed, namespaced path.
    return new Gio.Settings({
        settings_schema: source.lookup('org.gnome.shell.extensions.windowfx.legacy', false),
        path: '/dev/windowfx/',
    });
}
