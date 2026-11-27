# Effect compatibility

Each event also offers System Default, No Animation and a weighted Random Pool.

| Effect | Opening | Closing | Minimizing | Restoring | Maximizing | Unmaximizing |
| --- | --- | --- | --- | --- | --- | --- |
| Apparition | Yes | Yes | Yes | Yes | — | — |
| Aura Glow | Yes | Yes | Yes | Yes | — | — |
| Broken Glass | Yes | Yes | Yes | Yes | — | — |
| Doom | Yes | Yes | Yes | Yes | — | — |
| Edge Glow | — | — | — | — | Yes | Yes |
| Elastic | — | — | — | — | Yes | Yes |
| Energize A | Yes | Yes | Yes | Yes | — | — |
| Energize B | Yes | Yes | Yes | Yes | — | — |
| Fade and Scale | — | — | — | — | Yes | Yes |
| Fire | Yes | Yes | Yes | Yes | — | — |
| Focus | Yes | Yes | Yes | Yes | — | — |
| Glide | Yes | Yes | Yes | Yes | — | — |
| Glitch | Yes | Yes | Yes | Yes | — | — |
| Hexagon | Yes | Yes | Yes | Yes | — | — |
| Incinerate | Yes | Yes | Yes | Yes | — | — |
| Magic Lamp | — | — | Yes | Yes | — | — |
| Matrix | Yes | Yes | Yes | Yes | — | — |
| Mushroom | Yes | Yes | Yes | Yes | — | — |
| Paint Brush | Yes | Yes | Yes | Yes | — | — |
| Pixel Wheel | Yes | Yes | Yes | Yes | — | — |
| Pixel Wipe | Yes | Yes | Yes | Yes | — | — |
| Pixelate | Yes | Yes | Yes | Yes | — | — |
| Portal | Yes | Yes | Yes | Yes | — | — |
| RGB Warp | Yes | Yes | Yes | Yes | — | — |
| Smooth Scale | — | — | — | — | Yes | Yes |
| Snap of Disintegration | Yes | Yes | Yes | Yes | — | — |
| Spring | — | — | — | — | Yes | Yes |
| T-Rex Attack | Yes | Yes | Yes | Yes | — | — |
| Team Rocket | Yes | Yes | Yes | Yes | — | — |
| TV Effect | Yes | Yes | Yes | Yes | — | — |
| TV Glitch | Yes | Yes | Yes | Yes | — | — |
| Wisps | Yes | Yes | Yes | Yes | — | — |

Visibility shaders use the Burn My Windows opening direction for open and restore and its closing direction for close and minimize. They require a usable compositor texture. The real window stays alive until the owned operation completes.

Magic Lamp requires a taskbar, dock, or monitor-edge destination. The geometry transitions interpolate actual old and new bounds. Edge Glow adds a shader that keeps the window visible throughout that interpolation.

Focus raising, fullscreen transitions, half-tiling and interactive resizing follow GNOME Shell.

