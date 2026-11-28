# Install, upgrade, or roll back

WindowFX supports GNOME Shell 46. Download the standalone ZIP, the optional installer, and the checksum manifest from the [latest GitHub release](https://github.com/nate878/WindowFX/releases/latest). The complete bundle includes the installer, uninstaller, diagnostics, documentation and corresponding source. Installation uses your account and its existing desktop programs.

## Verify and install a local ZIP

Run these commands in the folder containing the downloaded files. The manifest covers all assets, so download them all or use the optional installer to verify just the extension archive automatically.

```sh
sha256sum --check SHA256SUMS
gnome-extensions install windowfx@windowfx.dev.zip
gnome-extensions enable windowfx@windowfx.dev
```

## Download and install in one command

Download `install-windowfx.sh` from the GitHub release and review the saved file. Then run it.

```sh
bash ./install-windowfx.sh --latest --enable
```

The script retrieves the latest stable tag, downloads its ZIP and manifest over HTTPS, and checks the ZIP’s exact SHA-256 entry before unpacking it. For an offline install, pass the downloaded ZIP instead. The checksum verifies the download against the manifest published by the same GitHub account.

The installer checks the Shell major version and package layout. If it detects a known competing animation extension, it asks how to proceed. An upgrade saves the previous extension directory as a ZIP and backs up both settings paths before replacing files. Existing settings are read in place. The installer prints the backup location.

## When to log out

GNOME Shell may discover a freshly installed extension on the next login. A session that loaded an older copy also needs a new login to load the replacement JavaScript. If GNOME cannot see the extension, or the installer reports that a new login is needed, log out and back in at a convenient time, then enable it.

```sh
gnome-extensions enable windowfx@windowfx.dev
gnome-extensions prefs windowfx@windowfx.dev
```

## Rollback and uninstall

Use the backup directory printed by the installer. Its location defaults to `~/.local/state/windowfx`.

```sh
bash ./install-windowfx.sh --rollback ~/.local/state/windowfx/previous-XXXXXXXX
```

After a new login, re-enable the restored version. v1.0 reads its original settings path. The backup includes snapshots of both paths. Preferences → Advanced also offers an export that you can import later.

Run `./uninstall` from the complete bundle to disable WindowFX and move its files into the state directory. Configuration stays in dconf. For emergency recovery from a text console, move `~/.local/share/gnome-shell/extensions/windowfx@windowfx.dev` out of the extensions directory and log in again. Substitute your `$XDG_DATA_HOME` if configured.
