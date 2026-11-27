// SPDX-License-Identifier: GPL-3.0-or-later
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {BUS_NAME, BUS_PATH, BUS_IFACE} from './protocol.js';

export function service(method, signature = '()', arguments_ = [], timeout = 5000) {
    return new Promise((resolve, reject) => {
        Gio.DBus.session.call(BUS_NAME, BUS_PATH, BUS_IFACE, method,
            new GLib.Variant(signature, arguments_), new GLib.VariantType('(s)'),
            Gio.DBusCallFlags.NO_AUTO_START, timeout, null, (connection, result) => {
                try {
                    resolve(JSON.parse(connection.call_finish(result).deepUnpack()[0]));
                } catch (error) {
                    Gio.DBusError.strip_remote_error(error);
                    reject(error);
                }
            });
    });
}
