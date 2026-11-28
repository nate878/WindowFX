# Changelog

## 1.1.1

- Preview opens one independent Studio window with native window controls. It stays open until closed manually, and Preview replays on the same window.
- Preview effects apply only to the Studio window. Closing uses the previewed effect when compatible and the configured closing effect otherwise.

## 1.1.0

- Reorganized Preferences into Animations and Advanced. Effect selection and duration live with the animation assignment. Effect dialogs focus on customization, previews and presets.
- Added Unified mode with shared effect settings and a configurable fallback for maximize and unmaximize. Individual mode retains six independent assignments and can copy settings to compatible events.
- Made Random an effect choice with a searchable checklist, bulk selection and repeat prevention. Existing weights, favorites and parameter variation remain available.
- Studio plays both directions on a real test window. It waits for compositor completion before pausing and supports replay, stop and manual transitions.
- Existing installations retain their individual assignments, durations, effects, pools, rules, presets and performance settings. The v1.0 settings path remains available for rollback.
- Reduced work during effect resolution and fixed Magic Lamp's choice of panel edge when Zorin supplies taskbar bounds near a corner or on another monitor.
- Added a user-level installer with conflict detection and upgrade backups. The release includes a GNOME extension ZIP, optional complete bundle and checksums.
