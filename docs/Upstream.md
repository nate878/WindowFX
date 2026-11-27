# Upstream sources

| Source | Revision | Use |
| --- | --- | --- |
| [Burn My Windows](https://github.com/Schneegans/Burn-My-Windows/tree/abccd27ef2099e721cddcdb01417ca7f08684eac) | v49, `abccd27ef2099e721cddcdb01417ca7f08684eac` | Renderer, effects, preferences metadata, shaders, textures and reference images |
| [Cinnamon Burn My Windows](https://github.com/klangman/CinnamonBurnMyWindows/tree/04de3af837c9b34c01eedacf7ec40eaaa974e6cf) | `04de3af837c9b34c01eedacf7ec40eaaa974e6cf` | Event-specific parameters, profile rules, random-pool design and preview research |
| [Cinnamon Spices distribution](https://github.com/linuxmint/cinnamon-spices-extensions/tree/a5cb1a9c0d51e38d7907ae739c3bc25d7dbfa6f0/CinnamonBurnMyWindows%40klangman) | `a5cb1a9c0d51e38d7907ae739c3bc25d7dbfa6f0` | Distributed Cinnamon port inspection |
| [Compiz alike magic lamp effect](https://github.com/hermes83/compiz-alike-magic-lamp-effect/tree/69f0a5a17b554c9ce0119dace7044b9d6917c399) | `69f0a5a17b554c9ce0119dace7044b9d6917c399` | Clutter mesh and icon-geometry research |
| [GNOME Shell](https://gitlab.gnome.org/GNOME/gnome-shell) | 46.0 `0463511457612ca87f7426b3b01356d1d85bee9b`, 48.8 `efadeecbe6ad5cefd68d1fbb7f20991efaec8cf3` | Shell window-manager lifecycle |
| [Mutter](https://gitlab.gnome.org/GNOME/mutter) | 46.0 `c4753689e3413cd9332d885dd0297b3b7d9ba9ca`, 46.2 `02050414855b370dbf2b08a971c8b332f7b3c9f4`, 48.8 `6145511b9b0f9b597b620d869855bfe61d045c96` | Completion accounting, surface lifetime and geometry synchronization |
| [Zorin Taskbar](https://github.com/ZorinOS/zorin-taskbar/tree/0f04cce95c445d557eea032f6ca9d04dec2afa2b) | `0f04cce95c445d557eea032f6ca9d04dec2afa2b` | Publishes taskbar icon bounds using `Meta.Window.set_icon_geometry()` |

Burn My Windows shader code and engine remain under their original per-file licenses. The textures carry CC BY 4.0 attribution and the upstream test reference images carry CC0 1.0. See `LICENSES`, `REUSE.toml`, and the original credit notices under `resources/credits`. WindowFX code is GPL-3.0-or-later.

Ubuntu source packaging was inspected for `gnome-shell 46.0-0ubuntu6~24.04.17` and `mutter 46.2-1ubuntu0.24.04.18`. The Ubuntu Shell patchset does not change the WindowFX hook sites. Mutter's patchset includes changes to monitor matching, X11 fractional scaling and edge constraints. Zorin Taskbar's public source publishes its icon in Mutter's standard icon-geometry field. The exact installed Zorin package revisions and any Zorin-only patches require the local diagnostic.
