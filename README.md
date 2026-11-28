# WindowFX for GNOME Shell 46

WindowFX adds independent open, close, minimize, restore, maximize and unmaximize animations to GNOME Shell. It integrates the Burn My Windows v49 shader library with four visibility events and adds a directional Magic Lamp and five geometry transitions. Preferences and Studio use GTK4 and Libadwaita.

The target is **Zorin OS 18.1 on GNOME Shell 46**. Run the diagnostic command on your Zorin desktop to record its exact package builds and Wayland session before activation. The [test report](docs/Test-results.md) records the specific Ubuntu GNOME 46 builds exercised in the cloud and the remaining Zorin hardware checks.

## Install in your account

Open a terminal in the extracted release bundle while logged into GNOME.

```bash
./diagnose
./install --enable ./windowfx@windowfx.dev.zip
```

On a first install GNOME Shell may discover the extension at your next login. The installer prints an activation command if that applies. Log in again at a convenient time, then run the commands below.

```bash
gnome-extensions enable windowfx@windowfx.dev
gnome-extensions prefs windowfx@windowfx.dev
```

To test with Burn My Windows installed, temporarily disable its extension while you try WindowFX. The same applies to an active Magic Lamp, Wobbly Windows, or another extension that owns the relevant compositor methods. Performance in WindowFX Preferences shows detected conflicts. Both installations and their settings can coexist.

```bash
gnome-extensions disable burn-my-windows@schneegans.github.com
gnome-extensions enable windowfx@windowfx.dev
```

## Use

- **Animations** sets the effect, duration override and effect editor for each event.
- **Effects** provides a searchable library, favorites and editors for effect-specific parameters. Save drafts per event or reuse them through presets. Preview sends the draft to Studio.
- **Applications** selects an installed application or a visible window and edits normal, dialog or utility rules.
- **Random** configures separate weighted pools. Set an event to Random Pool on Animations to use its pool.
- **Studio** opens an actual GTK window and runs all six compositor operations. Test both directions to compare an event with its opposite.
- **Performance** controls the concurrency limit, Magic Lamp mesh detail, reduced motion, fullscreen bypass and battery behavior.
- **Settings** imports and exports versioned JSON, resets preferences and provides an emergency master switch.

WindowFX opens with Glide, minimizes with Magic Lamp and maximizes with Smooth Scale. Change those selections independently as needed.

## Validate on your Zorin desktop

Collect a read-only environment report before activation. Run the stress suite from an ordinary desktop workspace with animations enabled and Overview closed. It opens, minimizes, restores, resizes and closes visible test windows. Close other Studio tests before starting.

```bash
./diagnose --output environment.json
./diagnose --stop-studio --stress 100 --matrix --interrupt --cycles 20 --concurrent --output validation.json
```

The suite reports completed hooks, recovery paths, frame intervals sampled from custom animations, GNOME Shell CPU and resident memory, and whole-GPU samples when `nvidia-smi` is available. `--cycles` temporarily disables and re-enables WindowFX. Ordinary settings and unrelated extensions stay as configured. The diagnostic logs remain local.

Compare the equal GTK opening and closing workload in three separate runs. Select the corresponding extension state before each command.

```bash
./diagnose --benchmark native --output native.json
./diagnose --benchmark upstream --output burn-my-windows.json
./diagnose --benchmark windowfx --output windowfx.json
```

See [Architecture](docs/Architecture.md), [Effect compatibility](docs/Effect-compatibility.md), [Test results](docs/Test-results.md), [Upstream revisions](docs/Upstream.md), and the [manual checklist](docs/Manual-checklist.md).

## Recover, update or uninstall

```bash
gnome-extensions disable windowfx@windowfx.dev
```

If Shell is unresponsive, move the single directory `~/.local/share/gnome-shell/extensions/windowfx@windowfx.dev` out of the extension directory from a text console, then log into a new session when convenient. Substitute `$XDG_DATA_HOME` if you use a custom data location.

Run `./update ./windowfx@windowfx.dev.zip` with a new release to replace the installed files. The scripts put the previous version in `~/.local/state/windowfx` or your configured state directory. Run `./uninstall` to disable WindowFX and move its files to a recoverable backup. Your WindowFX settings remain in dconf.

To restore Burn My Windows after testing, disable WindowFX and run `gnome-extensions enable burn-my-windows@schneegans.github.com`.

## Build and test from source

Use Python 3, `glib-compile-schemas` and `glib-compile-resources`. Ubuntu supplies the resource compiler in `libglib2.0-dev-bin`. Node.js runs the dependency-free unit tests.

```bash
node --test tests/*.test.js
./scripts/build
```

The ZIP contains a deterministic file order, timestamps and permissions. The source, original credits and applicable licenses are in this repository. Install, update and uninstall require no root permissions.

The release bundle includes the source history as `WindowFX-1.git.bundle`. Recreate the repository with `git clone WindowFX-1.git.bundle WindowFX`.
