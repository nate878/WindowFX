# WindowFX 1.1 desktop checklist

1. Record the environment with `./diagnose --output environment.json`. Open Preferences on the desktop with its current theme and window decorations. Check focus traversal, contrast, labels and layout at narrow and normal window sizes.
2. In Unified mode, select Portal and set a duration. Customize the color and easing. Check the opening, closing, minimize and restore previews and select a separate resizing fallback. Toggle the master switch and verify the status and preview feedback.
3. In Individual mode, expand all six event rows. Try choosing, resetting and copying settings, including applying a visibility effect to all compatible events. Return to Unified and back again and check that both modes retain their settings.
4. Select Random. Test search, select all, clear all, favorites, repeat prevention and advanced weight controls. Check empty-pool behavior and a pool containing only resizing effects. Verify that an app rule or preview does not change an ordinary window’s selection.
5. For each preview pair, wait for the pause, replay it, stop it mid-transition, and close the dialog mid-preview. Try manual transitions and configured-pair mode. Check focus and stacking afterward.
6. Open the effect editor and test thumbnail, easing, color, numeric and boolean controls, per-parameter resets, Reset Effect and preset save, apply and delete. Check persistence after reopening Preferences.
7. Open Advanced. Try installed application selection and the window picker, scope switching, exclusions, durations, deleting a rule, rendering controls, diagnostics, import, export and cancelling reset. Open About from the Animations menu.
8. Minimize and restore on each Zorin taskbar and check Magic Lamp’s endpoint. Repeat with auto-hide, fractional scaling and different panel orientations where applicable. Verify maximize and unmaximize with GTK3, GTK4, XWayland and Electron windows when available.
9. Run the stress suite, then check workspace changes, Overview, window termination and fullscreen behavior. Test lock and unlock or display hotplug only when convenient. Check responsiveness and renderer errors after the workload.
10. Install the packaged ZIP in a disposable session, upgrade from v1.0, verify migration, uninstall and roll back. Verify that the v1.0 settings are available after rollback.
