// SPDX-License-Identifier: GPL-3.0-or-later
const retired = new WeakMap();

export function replacement(object, key, value, recover = false) {
    const previous = Object.getOwnPropertyDescriptor(object, key);
    Object.defineProperty(object, key, {configurable: true, writable: true, value});
    function restore() {
        if (object[key] !== value) {
            if (recover)
                retired.set(value, restore);
            return;
        }
        retired.delete(value);
        if (previous)
            Object.defineProperty(object, key, previous);
        else
            delete object[key];
    }
    return restore;
}

export function restoreRetiredHook(object, key) {
    let restore;
    while ((restore = retired.get(object[key])))
        restore();
}
