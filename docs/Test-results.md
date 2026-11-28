# Historical WindowFX v1.0 test results

See [v1.1 validation](Validation-1.1.md) for results from the NVIDIA desktop.

## Environment

The test GNOME sessions ran inside an isolated Ubuntu 24.04.4 user-namespace filesystem in Codex Cloud. The host ran Debian 13. The sessions used Xvfb and Mesa software rendering, including a nested Wayland compositor session. Install and enable operations used their own XDG data and configuration directories and private D-Bus sessions.

| Component | Cloud version |
| --- | --- |
| GNOME Shell | 46.0, Ubuntu package `46.0-0ubuntu6~24.04.17` |
| Mutter | 46.2, Ubuntu package `46.2-1ubuntu0.24.04.18` |
| GJS | 1.80.2 |
| GTK4 | 4.14.5 |
| Libadwaita | 1.5.0 |
| Protocols | Nested Wayland and isolated X11 |
| Rendering | Mesa software rendering |

The reported Zorin 18.1 desktop, RTX 3060 Ti, NVIDIA driver 595.99.02 and its Wayland session require local verification. The cloud environment exposed no NVIDIA GPU or Secure Boot state.

## Acceptance results

| Check | Cloud evidence |
| --- | --- |
| Shell activation | Extension reported ACTIVE and WindowFX published live hook status in both sessions. |
| Six primary events | 100 real transitions per event in each session. |
| Effect/event compatibility | 116 real shader or geometry transitions per session, covering all advertised pairs. GLSLang also validated 26 fragment shaders. |
| Studio and unsaved parameters | Scoped Studio settings selected each effect/event pair and ran real GTK window operations. Wayland restore passed through Mutter. |
| System Default and No Animation | Compositor counters verified native dispatch and explicit bypass separately. |
| Cancellation | Close interrupted an open. Eight rapid minimize/restore cycles left the test window restored. An in-flight minimize survived extension disablement and a later restore. |
| Enable and disable | 20 cycles per session with active hooks after re-enable. |
| Concurrent windows | Four GTK windows at a time, 32 open and 32 close operations per session. All 32 X11 opens finished. On Wayland Mutter canceled 15 opens during the concurrent workload. All concurrent operations drained. |
| Application and random rules | An X11 GTK application matched its app identity and selected Fire and No Animation independently. The window picker returned the GTK application identity. Separate pools produced four expected closing effects and alternated between the opening effects. |
| Preferences and persistence | Preferences rendered in Wayland and reopened three times in X11. The saved configuration was read back after restarting the X11 Shell session. |
| Burn My Windows coexistence | Real upstream v49 temporarily owned the hooks. WindowFX surfaced the conflict and automatically resumed after each of two disablements. |
| Packaging | User-only install, update and uninstall scripts were exercised with separate XDG directories. |
| Automated tests | Six tests cover renderer metadata, migration and validation, application scope precedence, weighted pools, exactly-once lifecycle and displaced-hook ownership. |

## Performance evidence

The cloud performance runs sample GNOME Shell CPU and resident memory. No GPU utilization value is available in the cloud. Frame samples come from consecutive WindowFX timeline callbacks during active animations. They do not measure monitor refresh or end-to-end presentation latency.

The nested Wayland timing run processed 30 sequences of all six events. It recorded 2,393 frame intervals with median 9.27 ms and p95 19.00 ms. After loading the shader matrix, GNOME Shell remained between about 453 MiB and 459 MiB during this repeat run. The full Wayland test peaked at 488 MiB. The full X11 test peaked at 512 MiB. Both runs grew during effect warm-up and initial use of the full shader library. These finite software-rendering runs leave long-duration resource behavior on NVIDIA to verify.

The same 20-window GTK open/close workload ran under three X11 configurations with their default effects. The tests are a cloud comparison with software rendering and concurrent host activity. Percentages use one CPU core as 100%.

| Configuration | Average Shell CPU | Start RSS | End RSS | Peak RSS |
| --- | ---: | ---: | ---: | ---: |
| Native GNOME | 4.59% | 240.61 MiB | 239.87 MiB | 241.23 MiB |
| Upstream Burn My Windows v49 | 71.49% | 232.90 MiB | 240.48 MiB | 244.56 MiB |
| WindowFX | 12.94% | 221.68 MiB | 232.03 MiB | 234.07 MiB |

The WindowFX benchmark sampled 619 intervals with median 16.67 ms and p95 17.82 ms. Native GNOME and upstream comparison runs record CPU and memory. The final Wayland artifact also passed a 116-pair regression sweep with 1,753 sampled intervals. The release bundle includes JSON reports, Shell logs and captures from the isolated sessions under `evidence/`.

## Remaining verification

- Zorin's exact package builds, appearance extensions and taskbar icon alignment need the local desktop. The adapter uses the icon geometry interface that Zorin Taskbar publishes.
- XWayland client validation in the nested session timed out. The separate X11 session completed the full test suite. Zorin XWayland remains on the manual checklist.
- Multi-monitor panels, fractional scaling, display hotplug, lock and unlock, fullscreen games, special decoration constraints and 120 Hz or 144 Hz operation need local testing.
- An unmaximize from unusual constrained geometry can use the native animation when the old frame lacks a full work-area match. Effect combinations outside the [compatibility matrix](Effect-compatibility.md) use the Shell path.
- Raise, fullscreen transitions, half-tiling and ordinary interactive resizing remain native.
- Unavailable textures and preflight errors use the native path. Cogl reports driver-side compilation failures in the journal. All bundled shaders passed the cloud checks. The NVIDIA driver requires its own rendering validation.
- The cloud test touched no GRUB, Secure Boot, NVIDIA driver, GDM or system GNOME files. It installed WindowFX only in isolated test-session user directories.
