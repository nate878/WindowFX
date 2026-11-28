# Build and validate WindowFX

Build tools are Bash, Python 3, `glib-compile-schemas`, `glib-compile-resources`, tar and gzip. Node.js runs the dependency-free unit tests. Build and development tools are for maintainers.

```sh
node --test tests/*.test.js
./scripts/release
./scripts/build --store
./tests/distribution.sh
```

The release builder writes the standalone ZIP, complete source and tools bundle, installer and SHA-256 manifest to `dist/`. Host these as release assets. The separate store candidate excludes the benchmark D-Bus method as well as build, installer and diagnostic utilities. It includes the files required for the extension and its GJS preview application to run.

Run GNOME integration tests in a disposable session. The stress suite opens real windows and cycles WindowFX when requested.

```sh
./scripts/diagnose --output environment.json
./scripts/diagnose --stress 100 --matrix --preview --interrupt --cycles 20 --concurrent --output validation.json
./scripts/diagnose --benchmark windowfx --idle 5 --output timing.json
```

For a matched comparison, use the same display, GTK workload, and extension settings for each run. Compare `--benchmark native` with both animation extensions disabled and `--benchmark upstream` with Burn My Windows enabled. Keep raw reports local. They may include monitor identifiers, installed extensions and package information. Publish aggregate results.

[Validation report](Validation-1.1.md) · [Manual checklist](Manual-checklist.md) · [Architecture](Architecture.md) · [Maintainer review](Maintainer-review.md)
