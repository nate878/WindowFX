# Architecture

## Target adapter

The GNOME Shell 46 adapter checks the Shell major version, Mutter classes and the window manager's private API shape. It uses two Shell instance methods. It owns each replacement by function identity and restores it only while it still owns it. A known conflicting extension or an already-owned hook leaves the native path active.

**Visibility events** resolve in the stock Shell eligibility predicate. The stock signal handlers are bound during Shell initialization. Their bookkeeping for map and destroy, including attached-dialog dimming, runs before that predicate. WindowFX recognizes the four audited handler frames, prepares a renderer, and temporarily captures the synchronous completion the stock handler uses when it skips its own animation. The completion method is restored before WindowFX starts. The actor stays under Mutter ownership and Mutter retains the buffer until completion.

**Size changes** resolve in Shell's `_prepareAnimationInfo` hook. The adapter uses Mutter's size-change enum, full maximization flags, and the old frame versus work area for unmaximize. It captures the old frame with `paint_to_content()`, freezes the actor as stock Shell does, and listens for `size-changed`. The old texture is positioned above the live actor in the window group. The live actor uses frame and buffer offsets so client and server decorations have the correct endpoints. The engine unfreezes after setup and releases the snapshot before signaling completion. A watchdog handles missing geometry updates. Unusual client constraints that prevent a full work-area match can leave unmaximize on GNOME's stock path.

Custom animations yield to Overview, workspace gestures, lock state and reduced-motion policy. Starting an operation cancels WindowFX's earlier one on the same actor. Mutter's effect-kill signal, actor destruction, Overview, workspace changes, monitor changes and extension disablement all flow through the lifecycle controller. The controller marks ownership finished before cleanup and invokes the stored Mutter completion last. Unrecognized actions, unavailable textures and preflight failures follow the stock handler.

## Rendering

Burn My Windows's Cogl shaders and textures are bundled in a private GResource. Each shader gets a WindowFX-specific GType and a small reusable pool. Animation frame progress drives shader uniforms on the compositor clock. A separate Clutter DeformEffect mesh pulls the live texture toward `Meta.Window.get_icon_geometry()`. If the taskbar has supplied no usable icon bounds, Magic Lamp uses a bottom-edge point on the window's monitor.

Size transitions interpolate the actual frame and compensate separately for buffer offsets. Old and new window textures crossfade. Edge Glow adds a Cogl fragment snippet to the geometry path. There is no per-frame pixel readback. Mesh density and active animation limits bound Cloud and low-power use. The driver determines GPU shader performance.

## Profiles

The JSON configuration lives in `dev.windowfx` under `/dev/windowfx/`, with schema version 2. The extension and preferences share a registry for identifiers, parameters and compatibility. Import validates known events, profiles and parameter values. Global event tuning, application scope tuning and a Studio draft merge at resolution time. A rule can inherit, select an effect or exclude its application or window type. Application identity prefers GNOME's desktop-app ID, then GTK application ID, then window class.

## Studio

The separate GTK application owns the `dev.windowfx.Studio` session bus name. A narrowly scoped bridge binds a preview request to the bus owner, its verified process ID, the window's GTK application identity and Mutter's stable sequence. Studio sends one of the six fixed operations. GNOME Shell handles restore and activation for Wayland. Each draft stays associated with the test window. The shell waits on neither a client nor D-Bus during animation callbacks.

The local diagnostic utility drives this application through ordinary windows. The comparison workload uses a conventional GTK client so the same open/close sequence also runs under native GNOME and upstream Burn My Windows.
