// SPDX-License-Identifier: GPL-3.0-or-later
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Inspector} from 'resource:///org/gnome/shell/ui/lookingGlass.js';

import {compatible, EVENTS, isGeometry} from './catalog.js';
import {sanitizeEvent} from './config.js';
import {windowIdentity, windowScope} from './identity.js';
import {planPreview} from './preview-profile.js';
import {APP_ID, BUS_NAME, BUS_PATH, BUS_XML} from './protocol.js';

const daemon = 'org.freedesktop.DBus';
const daemonPath = '/org/freedesktop/DBus';
const preferencesName = 'org.gnome.Shell.Extensions';
const actions = [...Object.keys(EVENTS), 'state', 'preview'];
const json = value => new GLib.Variant('(s)', [JSON.stringify(value)]);

function dbusCall(method, args, reply) {
    return new Promise((resolve, reject) => {
        Gio.DBus.session.call(daemon, daemonPath, daemon, method, new GLib.Variant('(s)', args),
            new GLib.VariantType(reply), Gio.DBusCallFlags.NONE, 1800, null, (connection, result) => {
                try {
                    resolve(connection.call_finish(result).deepUnpack()[0]);
                } catch (error) {
                    reject(error);
                }
            });
    });
}

export class PreviewService {
    constructor(diagnostics, getActive, canRender, resolve, replay) {
        this.diagnostics = diagnostics;
        this.getActive = getActive;
        this.canRender = canRender;
        this.resolve = resolve;
        this.replay = replay;
        this.sizeChange = global.window_manager.connect_after('size-change', (_manager, actor, which) => {
            const geometry = this.session?.geometry;
            if (geometry?.actor === actor && geometry.which === which)
                geometry.observed = true;
        });
        this.session = null;
        this.picker = null;
        this.alive = true;
        this.object = Gio.DBusExportedObject.wrapJSObject(BUS_XML, this);
        this.object.export(Gio.DBus.session, BUS_PATH);
        this.name = Gio.bus_own_name_on_connection(Gio.DBus.session, BUS_NAME, Gio.BusNameOwnerFlags.NONE, null, null);
        this.ownerChanged = Gio.DBus.session.signal_subscribe(daemon, daemon, 'NameOwnerChanged', daemonPath,
            APP_ID, Gio.DBusSignalFlags.NONE, (_bus, _sender, _path, _iface, _signal, args) => {
                const [, , owner] = args.deepUnpack();
                // A closing Studio process can drop its bus name before Mutter
                // starts the destroy animation. Keep only its bound window until destruction.
                if (this.session && this.session.sender !== owner && !this.session.actor)
                    this.clearSession();
            });
    }

    matches(session, window) {
        if (!window || session.pid !== window.get_pid())
            return false;
        const gtkApp = window.get_gtk_application_id();
        const gtkBus = window.get_gtk_unique_bus_name();
        if (gtkBus && session.sender !== gtkBus)
            return false;
        const wmClass = window.get_wm_class();
        return gtkApp === APP_ID || (!gtkApp && wmClass?.toLowerCase() === APP_ID.toLowerCase());
    }

    find(session) {
        const windows = global.get_window_actors().map(actor => actor.meta_window)
            .filter(window => this.matches(session, window));
        if (session.sequence !== null)
            return windows.find(window => window.get_stable_sequence() === session.sequence) ?? null;
        return windows.length === 1 ? windows[0] : null;
    }

    override(window, event) {
        const session = this.session;
        if (!session)
            return undefined;
        const seq = window.get_stable_sequence();
        if (session.sequence === null && event === 'open' && this.matches(session, window)) {
            if (session.preview)
                this.bind(session, window);
            else
                session.sequence = seq;
        }
        if (session.sequence !== seq)
            return undefined;
        if (session.preview)
            return session.overrides[event];
        if (session.expected !== event)
            return undefined;
        session.expected = null;
        if (session.silent === event) {
            session.silent = null;
            return {selection: 'none', effects: {}};
        }
        return session.overrides[event] ?? {effects: {}};
    }

    bind(session, window) {
        session.sequence = window.get_stable_sequence();
        session.actor = window.get_compositor_private();
        session.destroyId = session.actor.connect('destroy', () => {
            if (this.session === session)
                this.clearSession();
        });
    }

    parse(text) {
        if (text.length > 128 * 1024)
            throw new Error('The test profile is too large.');
        const parsed = JSON.parse(text);
        const overrides = {};
        for (const event of Object.keys(EVENTS)) {
            if (Object.hasOwn(parsed.overrides ?? {}, event))
                overrides[event] = sanitizeEvent(event, parsed.overrides[event], true);
        }
        const {event, existing, native} = parsed;
        return {event, existing, native, overrides, silent: Object.hasOwn(EVENTS, parsed.silent) ? parsed.silent : null};
    }

    previewWindow(session, request) {
        const {effect, overrides} = planPreview(request.event,
            event => this.resolve(event, request.overrides[event]));
        const window = request.existing === true ? this.find(session) : null;
        if (this.session !== session || request.existing !== true || !session.preview) {
            this.clearSession();
            session = {sender: session.sender, pid: session.pid, sequence: null, preview: true};
            this.session = session;
        }
        session.overrides = overrides;
        if (!window)
            return {effect};
        if (session.sequence === null)
            this.bind(session, window);
        const actor = session.actor;
        if (this.isAnimating(actor))
            return {effect};
        const time = global.get_current_time() || global.display.get_current_time_roundtrip();
        if (window.minimized) {
            window.unminimize();
            window.activate(time);
        } else if (compatible(effect, 'minimize') && !compatible(effect, 'open')) {
            window.minimize();
        } else {
            window.activate(time);
            if (isGeometry(request.event) && compatible(effect, request.event)) {
                if (window.get_maximized() === Meta.MaximizeFlags.BOTH)
                    window.unmaximize(Meta.MaximizeFlags.BOTH);
                else
                    window.maximize(Meta.MaximizeFlags.BOTH);
            } else {
                this.replay(actor);
            }
        }
        return {effect};
    }

    async ControlAsync([action, text], invocation) {
        try {
            if (!actions.includes(action))
                throw new Error('Unknown Studio action.');
            if (!this.canRender())
                throw new Error(this.diagnostics.status.reason || 'WindowFX animations are disabled.');
            const sender = invocation.get_sender();
            let session = this.session;
            if (!session || session.sender !== sender) {
                const [owner, pid] = await Promise.all([
                    dbusCall('GetNameOwner', [APP_ID], '(s)'),
                    dbusCall('GetConnectionUnixProcessID', [sender], '(u)'),
                ]);
                if (!this.alive || owner !== sender)
                    throw new Error('Only the registered WindowFX Studio client can control its window.');
                session = {sender, pid, sequence: null};
            }
            if (action === 'preview') {
                invocation.return_value(json(this.previewWindow(session, this.parse(text))));
                return;
            }
            const window = this.find(session);
            const actor = window?.get_compositor_private();
            if (action !== 'state') {
                const {overrides, silent, native} = this.parse(text);
                if (native !== true || !session.preview) {
                    this.clearSession();
                    session = {sender, pid: session.pid, sequence: null, overrides, silent, expected: action};
                }
                session.geometry = null;
                session.closing = action === 'close' ? actor : null;
            }
            if (!window && action !== 'open' && action !== 'state')
                throw new Error('Open the Studio test window first.');
            this.session = session;
            if (window && session.sequence === null) {
                if (session.preview)
                    this.bind(session, window);
                else
                    session.sequence = window.get_stable_sequence();
            }
            const eventTime = () => global.get_current_time() || global.display.get_current_time_roundtrip();
            switch (action) {
            case 'open':
                if (!window)
                    session.sequence = null;
                break;
            case 'close':
                window.delete(eventTime());
                break;
            case 'minimize':
                window.minimize();
                break;
            case 'restore':
                window.unminimize();
                window.activate(eventTime());
                break;
            case 'maximize':
                if (window.get_maximized() !== Meta.MaximizeFlags.BOTH)
                    session.geometry = {actor, which: Meta.SizeChange.MAXIMIZE, observed: false};
                window.maximize(Meta.MaximizeFlags.BOTH);
                break;
            case 'unmaximize':
                if (window.get_maximized())
                    session.geometry = {actor, which: Meta.SizeChange.UNMAXIMIZE, observed: false};
                window.unmaximize(Meta.MaximizeFlags.BOTH);
                break;
            }
            const animating = this.isAnimating(actor ?? session.closing);
            if (!window && !animating)
                session.closing = null;
            invocation.return_value(json({
                visible: Boolean(actor?.visible && actor.get_texture()),
                animating, pendingGeometry: Boolean(session.geometry && !session.geometry.observed),
                mapped: Boolean(window), minimized: window?.minimized ?? false,
                maximized: window?.get_maximized() === Meta.MaximizeFlags.BOTH,
                sequence: window?.get_stable_sequence() ?? null,
            }));
        } catch (error) {
            invocation.return_dbus_error(BUS_NAME + '.PreviewError', error.message);
        }
    }

    isAnimating(actor) {
        return Boolean(actor && (this.getActive(actor) || Main.wm._mapping?.has(actor) ||
            Main.wm._minimizing?.has(actor) || Main.wm._unminimizing?.has(actor) ||
            Main.wm._destroying?.has(actor) || actor.__animationInfo));
    }

    async PickWindowAsync(_parameters, invocation) {
        try {
            const owner = await dbusCall('GetNameOwner', [preferencesName], '(s)').catch(() => null);
            if (owner !== invocation.get_sender())
                throw new Error('Open WindowFX Preferences to use the window picker.');
            if (!this.alive || this.picker || Main.sessionMode.isLocked)
                throw new Error('The window picker is unavailable.');
            const glass = Main.createLookingGlass();
            const inspector = new Inspector(glass);
            this.picker = inspector;
            let result = null;
            const timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 20, () => {
                inspector._close();
                return GLib.SOURCE_REMOVE;
            });
            inspector.connect('target', (_inspector, actor) => {
                while (actor && !(actor instanceof Meta.WindowActor))
                    actor = actor.get_parent();
                if (actor?.meta_window) {
                    const window = actor.meta_window;
                    result = {id: windowIdentity(window)[0], scope: windowScope(window)};
                }
            });
            inspector.connect('closed', () => {
                if (GLib.MainContext.default().find_source_by_id(timer))
                    GLib.Source.remove(timer);
                glass.setBorderPaintTarget(null);
                this.picker = null;
                inspector.destroy();
                invocation.return_value(json(result));
            });
        } catch (error) {
            invocation.return_dbus_error(BUS_NAME + '.PickerError', error.message);
        }
    }

    Status() {
        return JSON.stringify(this.diagnostics.snapshot(this.getActive()));
    }

    Metrics(command) {
        if (command === 'start')
            this.diagnostics.sampleStart();
        const result = this.Status();
        if (command === 'stop')
            this.diagnostics.sampleStop();
        return result;
    }

    clearSession() {
        const session = this.session;
        this.session = null;
        if (session?.destroyId)
            session.actor.disconnect(session.destroyId);
    }

    destroy() {
        this.alive = false;
        this.picker?._close();
        this.clearSession();
        global.window_manager.disconnect(this.sizeChange);
        Gio.DBus.session.signal_unsubscribe(this.ownerChanged);
        Gio.bus_unown_name(this.name);
        this.object.unexport();
    }
}
