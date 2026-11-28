# WindowFX 1.1 validation

## Test environment

The local machine ran Zorin OS 18.1, GNOME Shell 46.0, Mutter 46.2, GJS 1.80.2, GTK 4.14.5 and Libadwaita 1.5.0. Secure Boot was enabled. The physical desktop used Wayland and 1920×1080 at 240 Hz on a GeForce RTX 3060 Ti with NVIDIA driver 595.99.02. The isolated WindowFX sessions used the same Zorin installations and GPU, with a 1280×720 nested Wayland output configured at 240 Hz.

The active desktop stayed up with v1.0 installed. The final test sessions used independent D-Bus, settings and XDG runtime directories.

## Automated and desktop checks

| Check | Result |
| --- | --- |
| Unit tests | Six tests passed on the recovered v1.0 revision. Twelve tests passed on v1.1, covering migration, resolution and precedence, Random, Preview and lifecycle ownership. |
| Compositor stress | 100 transitions for each of six events. All 116 advertised combinations finished through the packaged extension. System Default and No Animation took their expected paths. |
| Cancellation and ownership | Passed close during open, eight rapid minimize and restore sequences, disable during minimize, 20 enable and disable cycles, and 32 ordinary concurrent opens and closes. |
| Bidirectional preview | Portal opened and closed with a measured 750.5 ms viewing pause between completed operations. Magic Lamp restored the test window and Spring left it unmaximized. Stop drained an in-flight transition and removed the test window. |
| Preferences | Exercised mode switching, assignment compatibility, duration and reset, appearance controls, presets, Random, copying between events, application rules, rendering controls, confirmation and About using GTK widgets under the Zorin theme. |
| Preferences integration | Preview, Replay and Stop launched the packaged Studio. The clipboard returned the diagnostic report. The native export dialog wrote valid JSON. Import and export data paths also passed with a controlled file chooser response. |
| Toolkit and taskbar | A GTK3 Wayland client opened, maximized, unmaximized, entered and left fullscreen, and closed. Zorin Taskbar supplied real icon bounds for Studio, and Magic Lamp completed in both directions using those bounds. |
| Delivery and recovery | GNOME CLI installed the extension ZIP. The user-level installer upgraded a disposable v1.0 account, restored the old release with its settings, and uninstalled while retaining configuration. ZIP integrity and SHA-256 checks passed. |

The full isolated stress run recorded 26,868 WindowFX timeline intervals. The median was 4.16 ms and the 95th percentile was 5.99 ms. The longest observed interval was 67.77 ms. GNOME Shell RSS went from 342.1 MiB to a peak of 381.9 MiB as the effect catalog was exercised.

## Local NVIDIA comparison

Each configuration ran four warm-up rounds and 24 measured rounds of the same single-window GTK4 open and close workload. Idle CPU was sampled for five seconds. The three extensions used Glide at 280 ms for each direction. Native GNOME used its built-in animation. Both WindowFX versions recorded 24 completed opens and 24 completed closes.

The runs used a 1280×720 headless Wayland output configured at 240 Hz on the physical RTX 3060 Ti. Mutter selected the NVIDIA DRM device and GBM renderer. This setup gave all four runs the same window visibility and rendering conditions. Earlier windowed timing attempts that lost frame callbacks were discarded. CPU uses one logical core as 100%. GPU utilization and GPU memory cover the whole card, including the live desktop. The client figure measures GTK’s first after-paint callback after the window was presented. WindowFX callback intervals use the headless frame clock. The windowed stress run above records the separate pacing evidence, and input-to-photon latency remains unmeasured.

| Configuration | Idle Shell CPU | Workload Shell CPU | GPU utilization | Peak Shell RSS (MiB) | Peak GPU memory (MiB) | First GTK frame, median (ms) | WindowFX callbacks, median / p95 (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Native GNOME | 0.41% | 1.20% | 5.6% | 366.3 | 746 | 13.15 | — |
| Burn My Windows v49 | 0.41% | 1.74% | 11.6% | 370.8 | 809 | 13.32 | — |
| WindowFX 1.0 | 0.41% | 1.77% | 14.8% | 370.7 | 807 | 14.15 | 0.30 / 0.52 |
| WindowFX 1.1 | 0.21% | 1.76% | 9.9% | 372.2 | 775 | 14.67 | 0.29 / 0.52 |

The matched WindowFX runs showed nearly identical Shell CPU and p95 callback intervals. Peak Shell RSS was within 2 MiB. GPU readings varied with system activity.

A separate 30-round run on the active physical desktop captured the original v1.0 configuration with its existing effects. It averaged 50.9% Shell CPU and 32.6% whole-GPU utilization, peaked at 615.0 MiB Shell RSS, and measured callback intervals of 4.17 ms median and 4.29 ms p95. That workload used the existing Aura Glow and Incinerate assignments. The live desktop continues to use v1.0.

## Screenshots

[Unified, dark](screenshots/unified-dark.png) · [Individual, light](screenshots/individual-light.png) · [Effect editor](screenshots/effect-editor.png) · [Random](screenshots/random-checklist.png) · [Advanced](screenshots/advanced-light.png) · [Studio](screenshots/studio.png)

## Known limits

GNOME Shell 46 is the supported compositor. The five geometry effects cover maximize and unmaximize. The 26 visibility shaders use a different compositor path.

Native import file selection still needs a manual check. XWayland test clients also timed out in the isolated fixture. Electron applications, fullscreen games, lock and unlock, display hotplug and mixed-scale multi-monitor layouts remain unverified locally. The manual checklist records scenarios for those environments.

## 1.1.0 packaging checks

The final GitHub ZIP passed a clean GNOME CLI install, an upgrade from the original v1.0 ZIP, live migration using the relocatable reader, rollback and uninstall in a disposable GNOME Shell 46 session. All six events and the preview smoke suite passed after the migration and D-Bus changes. The session rejected an unrelated caller for each of the picker and Studio control methods. The store ZIP loaded with active hooks and omitted the benchmark method from its D-Bus interface.

Offline release tests checked the manifest and store layout, exercised the installer’s pinned-tag download and upgrade backup, and verified rejection of an incorrect ZIP checksum. The animated Portal and Magic Lamp captures used a real GTK test window. See the [maintainer review](Maintainer-review.md) for the submission gate.
