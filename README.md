# WindowFX

**Window animations for GNOME Shell 46.** Choose a shared effect or tune each window action independently. WindowFX uses native GTK preferences and a real preview window.

[Download the latest release](https://github.com/nate878/WindowFX/releases/latest) · [Release notes](CHANGELOG.md) · [Installation and rollback](docs/Installation.md)

![WindowFX Unified preferences with the Portal effect selected in dark mode](docs/screenshots/unified-dark.png)

## Animations

- **Open, close, minimize, and restore** with 26 effects including Portal, Glide, Aura Glow, and Incinerate.
- **Minimize and restore** with Magic Lamp, which follows taskbar icon geometry where available.
- **Maximize and unmaximize** with Smooth Scale, Spring, Fade and Scale, Elastic, or Edge Glow.
- **Random** draws from a checklist of compatible effects. **Preview** opens one independent test window. Click Preview again to replay, and close the window to see the closing effect. Use the window controls to try minimize, restore and resize effects.

<details>
<summary>Watch Portal and Magic Lamp in Studio</summary>

![Live recording of WindowFX Studio opening and closing a GTK window with Portal](docs/screenshots/portal-preview.gif)

![Live recording of Magic Lamp minimizing and restoring the GTK preview window](docs/screenshots/magic-lamp-preview.gif)

</details>

## Install

WindowFX supports **GNOME Shell 46**. The release was tested on Zorin OS 18.1 with Mutter 46.2 and Wayland.

Download `windowfx@windowfx.dev.zip` from the [latest release](https://github.com/nate878/WindowFX/releases/latest), then run this from your Downloads folder.

```sh
gnome-extensions install windowfx@windowfx.dev.zip
gnome-extensions enable windowfx@windowfx.dev
```

If GNOME says the extension is missing, log out and back in when convenient, then run the enable command again. For upgrades, use the optional installer so it can back up the current files and settings first.

Download and review `install-windowfx.sh` from the same release. Run one command to fetch, verify, and install the latest package with your user account.

```sh
bash ./install-windowfx.sh --latest --enable
```

## Troubleshooting

Open WindowFX in the Extensions app to see its status. If it reports a competing animation extension, disable that extension before enabling WindowFX. If animations still look unchanged, check the WindowFX master switch and GNOME’s animation setting. See [installation, recovery, and rollback](docs/Installation.md) for upgrade and removal steps.

## Credits

WindowFX is GPL-3.0-or-later. The shader library and artwork come from Simon Schneegans and the [Burn My Windows](https://github.com/Schneegans/Burn-My-Windows) contributors. See the [upstream notices and revisions](docs/Upstream.md) and [license texts](LICENSES/).

[More screenshots and validation](docs/Validation-1.1.md) · [Effect compatibility](docs/Effect-compatibility.md) · [Architecture](docs/Architecture.md) · [Build and development](docs/Development.md)
