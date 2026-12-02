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

// Some extensions restore an inherited method by assigning it back, leaving an
// own property which is not a foreign hook.
export function hasForeignHook(object, key) {
    return Object.hasOwn(object, key) &&
        object[key] !== Reflect.get(Object.getPrototypeOf(object), key, object);
}

// Recognize only the inspected Simple Taskbar minimize controller's wrappers.
// Unknown wrappers remain unsupported, even with Simple Taskbar enabled.
export function isTaskbarHook(controller, object, key) {
    const signatures = {
        _shouldAnimateActor: ['_windowManager', '_originalShouldAnimateActor', '_isMinimizeWindowTypes', '_pendingActors.set'],
        completed_minimize: ['_shellWindowManager', '_originalCompletedMinimize', '_pendingActors.has'],
        completed_unminimize: ['_shellWindowManager', '_originalCompletedUnminimize', '_pendingActors.has'],
    };
    const signature = signatures[key];
    if (!controller || !signature)
        return false;
    const [owner, original, ...markers] = signature;
    const method = object[key];
    if (controller[owner] !== object || typeof controller[original] !== 'function' ||
        typeof method !== 'function')
        return false;
    const source = Function.prototype.toString.call(method);
    return source.includes(original) && markers.every(marker => source.includes(marker));
}
