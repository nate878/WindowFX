// SPDX-License-Identifier: CC0-1.0
// Adapted from Burn My Windows v49 by Simon Schneegans and contributors.
// Generated with scripts/import-catalog.py.
export const upstreamEffects = {
  "apparition": {
    "name": "Apparition",
    "category": "Motion",
    "module": "Apparition.js",
    "description": "Transforms the window silhouette with animated movement.",
    "duration": 300,
    "preview": "apparition.png",
    "seed": true,
    "params": {
      "apparition-randomness": {
        "type": "d",
        "default": 0.5,
        "label": "Randomness",
        "description": "The amount of randomness of the apparition effect.",
        "min": 0.0,
        "max": 1.0,
        "step": 0.01
      },
      "apparition-shake-intensity": {
        "type": "d",
        "default": 3.0,
        "label": "Shake Intensity",
        "description": "The amount of shaking of the apparition effect.",
        "min": 0.0,
        "max": 10.0,
        "step": 0.1
      },
      "apparition-suction-intensity": {
        "type": "d",
        "default": 0.75,
        "label": "Suction Intensity",
        "description": "The amount of suction of the apparition effect.",
        "min": 0.0,
        "max": 1.0,
        "step": 0.01
      },
      "apparition-twirl-intensity": {
        "type": "d",
        "default": 5.0,
        "label": "Twirl Intensity",
        "description": "The amount of twirling of the apparition effect.",
        "min": -10.0,
        "max": 10.0,
        "step": 0.1
      }
    }
  },
  "aura-glow": {
    "name": "Aura Glow",
    "category": "Particles",
    "module": "AuraGlow.js",
    "description": "Reveals or dissolves the window with procedural detail.",
    "duration": 750,
    "preview": "aura-glow.png",
    "seed": true,
    "params": {
      "aura-glow-blur": {
        "type": "d",
        "default": 15.0,
        "label": "Blur",
        "description": "Changes the Blue Amount",
        "min": 0.0,
        "max": 30.0,
        "step": 0.5
      },
      "aura-glow-edge-hardness": {
        "type": "d",
        "default": 0.25,
        "label": "Edge Hardness",
        "description": "The Hardness of the Edge",
        "min": 0.0,
        "max": 1.0,
        "step": 0.1
      },
      "aura-glow-edge-size": {
        "type": "d",
        "default": 0.75,
        "label": "Size of the Color Edge",
        "description": "Size of the Color Edge",
        "min": 0.0,
        "max": 1.0,
        "step": 0.05
      },
      "aura-glow-random-color": {
        "type": "b",
        "default": false,
        "label": "Random Color Offset",
        "description": "Ramdomize the color offset"
      },
      "aura-glow-saturation": {
        "type": "d",
        "default": 0.75,
        "label": "Color Saturation",
        "description": "Amount of color in the effect",
        "min": 0.0,
        "max": 1.0,
        "step": 0.1
      },
      "aura-glow-speed": {
        "type": "d",
        "default": 2.5,
        "label": "Color Speed",
        "description": "The Speed at which the color changes",
        "min": -5.0,
        "max": 5.0,
        "step": 0.25
      },
      "aura-glow-start-hue": {
        "type": "d",
        "default": 0.0,
        "label": "Color Offset",
        "description": "Changes the inital color of the glow",
        "min": 0.0,
        "max": 1.0,
        "step": 0.1
      }
    }
  },
  "broken-glass": {
    "name": "Broken Glass",
    "category": "Particles",
    "module": "BrokenGlass.js",
    "description": "Reveals or dissolves the window with procedural detail.",
    "duration": 1000,
    "preview": "broken-glass.png",
    "seed": true,
    "params": {
      "broken-glass-blow-force": {
        "type": "d",
        "default": 0.5,
        "label": "Blow Force",
        "description": "The blow force of the broken glass effect.",
        "min": -2.0,
        "max": 2.0,
        "step": 0.01
      },
      "broken-glass-gravity": {
        "type": "d",
        "default": -1.0,
        "label": "Gravity",
        "description": "The gravity of the broken glass effect.",
        "min": -2.0,
        "max": 2.0,
        "step": 0.01
      },
      "broken-glass-scale": {
        "type": "d",
        "default": 1.0,
        "label": "Scale",
        "description": "The size of the broken glass effect.",
        "min": 0.2,
        "max": 5.0,
        "step": 0.01
      },
      "broken-glass-use-pointer": {
        "type": "b",
        "default": false,
        "label": "Use Pointer",
        "description": "Use the pointer location for the broken glass effect."
      }
    }
  },
  "doom": {
    "name": "Doom",
    "category": "Motion",
    "module": "Doom.js",
    "description": "Transforms the window silhouette with animated movement.",
    "duration": 1000,
    "preview": "doom.png",
    "seed": false,
    "params": {
      "doom-horizontal-scale": {
        "type": "d",
        "default": 10.0,
        "label": "Horizontal Scale",
        "description": "The X scale of the effect.",
        "min": 1.0,
        "max": 50.0,
        "step": 1.0
      },
      "doom-pixel-size": {
        "type": "i",
        "default": 10,
        "label": "Pixel Size",
        "description": "The size of the maximum pixelation.",
        "min": 1.0,
        "max": 50.0,
        "step": 1.0
      },
      "doom-vertical-scale": {
        "type": "d",
        "default": 10.0,
        "label": "Vertical Scale",
        "description": "The Y scale of the effect.",
        "min": 1.0,
        "max": 50.0,
        "step": 1.0
      }
    }
  },
  "energize-a": {
    "name": "Energize A",
    "category": "Digital",
    "module": "EnergizeA.js",
    "description": "Distorts the window image with a digital display or pixel effect.",
    "duration": 2000,
    "preview": "energize-a.png",
    "seed": false,
    "params": {
      "energize-a-color": {
        "type": "s",
        "default": "rgb(255, 200, 50)",
        "label": "Color",
        "description": "The color of the effect."
      },
      "energize-a-scale": {
        "type": "d",
        "default": 1.0,
        "label": "Scale",
        "description": "The size of the effect.",
        "min": 0.1,
        "max": 10.0,
        "step": 0.01
      }
    }
  },
  "energize-b": {
    "name": "Energize B",
    "category": "Digital",
    "module": "EnergizeB.js",
    "description": "Distorts the window image with a digital display or pixel effect.",
    "duration": 1000,
    "preview": "energize-b.png",
    "seed": false,
    "params": {
      "energize-b-color": {
        "type": "s",
        "default": "rgb(160, 180, 255)",
        "label": "Color",
        "description": "The color of the effect."
      },
      "energize-b-scale": {
        "type": "d",
        "default": 1.0,
        "label": "Scale",
        "description": "The size of the effect.",
        "min": 0.1,
        "max": 10.0,
        "step": 0.01
      }
    }
  },
  "fire": {
    "name": "Fire",
    "category": "Particles",
    "module": "Fire.js",
    "description": "Reveals or dissolves the window with procedural detail.",
    "duration": 1500,
    "preview": "fire.png",
    "seed": true,
    "params": {
      "fire-3d-noise": {
        "type": "b",
        "default": false,
        "label": "3D Noise",
        "description": "Use a 3D noise for the fire."
      },
      "fire-color-1": {
        "type": "s",
        "default": "rgba(76, 51, 25, 0.0)",
        "label": "Color 1",
        "description": "The first color of the fire gradient."
      },
      "fire-color-2": {
        "type": "s",
        "default": "rgba(180, 55, 30, 0.7)",
        "label": "Color 2",
        "description": "The second color of the fire gradient."
      },
      "fire-color-3": {
        "type": "s",
        "default": "rgba(255, 76, 38, 0.9)",
        "label": "Color 3",
        "description": "The third color of the fire gradient."
      },
      "fire-color-4": {
        "type": "s",
        "default": "rgba(255, 166, 25, 1)",
        "label": "Color 4",
        "description": "The fourth color of the fire gradient."
      },
      "fire-color-5": {
        "type": "s",
        "default": "rgba(255, 255, 255, 1)",
        "label": "Color 5",
        "description": "The fifth color of the fire gradient."
      },
      "fire-movement-speed": {
        "type": "d",
        "default": 0.5,
        "label": "Movement Speed",
        "description": "The speed at which the fire moves.",
        "min": -2.0,
        "max": 2.0,
        "step": 0.01
      },
      "fire-random-color": {
        "type": "b",
        "default": false,
        "label": "use a random color for the fire",
        "description": "use a random color of the fire"
      },
      "fire-scale": {
        "type": "d",
        "default": 1.0,
        "label": "Scale",
        "description": "The size of the fire.",
        "min": 0.1,
        "max": 3.0,
        "step": 0.01
      }
    }
  },
  "focus": {
    "name": "Focus",
    "category": "Motion",
    "module": "Focus.js",
    "description": "Transforms the window silhouette with animated movement.",
    "duration": 500,
    "preview": "focus.png",
    "seed": false,
    "params": {
      "focus-blur-amount": {
        "type": "i",
        "default": 50,
        "label": "Blur Amount",
        "description": "The Blur Amount before Focusing.",
        "min": 0.0,
        "max": 100.0,
        "step": 1.0
      },
      "focus-blur-quality": {
        "type": "i",
        "default": 3,
        "label": "Blur Quality",
        "description": "The Quality of the Blur (Setting this too high may increase GPU load and affect performance)",
        "min": 1.0,
        "max": 10.0,
        "step": 1.0
      }
    }
  },
  "glide": {
    "name": "Glide",
    "category": "Motion",
    "module": "Glide.js",
    "description": "Transforms the window silhouette with animated movement.",
    "duration": 250,
    "preview": "glide.png",
    "seed": false,
    "params": {
      "glide-scale": {
        "type": "d",
        "default": 0.95,
        "label": "Scale",
        "description": "The scale of the window.",
        "min": 0.1,
        "max": 1.0,
        "step": 0.01
      },
      "glide-shift": {
        "type": "d",
        "default": -0.05,
        "label": "Shift",
        "description": "The amount of shifting.",
        "min": -1.0,
        "max": 1.0,
        "step": 0.01
      },
      "glide-squish": {
        "type": "d",
        "default": 0.15,
        "label": "Squish",
        "description": "The amount of squishing.",
        "min": 0.0,
        "max": 1.0,
        "step": 0.01
      },
      "glide-tilt": {
        "type": "d",
        "default": -0.3,
        "label": "Tilt",
        "description": "The amount of tilting.",
        "min": -1.0,
        "max": 1.0,
        "step": 0.01
      }
    }
  },
  "glitch": {
    "name": "Glitch",
    "category": "Digital",
    "module": "Glitch.js",
    "description": "Distorts the window image with a digital display or pixel effect.",
    "duration": 750,
    "preview": "glitch.png",
    "seed": true,
    "params": {
      "glitch-color": {
        "type": "s",
        "default": "rgb(100, 160, 255)",
        "label": "Color",
        "description": "The color of the effect."
      },
      "glitch-scale": {
        "type": "d",
        "default": 1.0,
        "label": "Scale",
        "description": "The size of the effect.",
        "min": 0.1,
        "max": 10.0,
        "step": 0.01
      },
      "glitch-speed": {
        "type": "d",
        "default": 2.0,
        "label": "Speed",
        "description": "The speed of the effect.",
        "min": 0.1,
        "max": 10.0,
        "step": 0.01
      },
      "glitch-strength": {
        "type": "d",
        "default": 2.0,
        "label": "Strength",
        "description": "The intensity of the effect.",
        "min": 0.1,
        "max": 10.0,
        "step": 0.01
      }
    }
  },
  "hexagon": {
    "name": "Hexagon",
    "category": "Digital",
    "module": "Hexagon.js",
    "description": "Distorts the window image with a digital display or pixel effect.",
    "duration": 1500,
    "preview": "hexagon.png",
    "seed": true,
    "params": {
      "hexagon-additive-blending": {
        "type": "b",
        "default": true,
        "label": "Additive Blending",
        "description": "Use additive blending for the line and the glow."
      },
      "hexagon-glow-color": {
        "type": "s",
        "default": "rgba(20, 80, 255, 0.5)",
        "label": "Glow Color",
        "description": "The color of the glow effect."
      },
      "hexagon-line-color": {
        "type": "s",
        "default": "rgba(200, 255, 255, 0.5)",
        "label": "Line Color",
        "description": "The color of the lines."
      },
      "hexagon-line-width": {
        "type": "d",
        "default": 2.0,
        "label": "Line Width",
        "description": "The width of the lines.",
        "min": 0.0,
        "max": 10.0,
        "step": 0.1
      },
      "hexagon-scale": {
        "type": "d",
        "default": 3.0,
        "label": "Scale",
        "description": "The size of the effect.",
        "min": 0.1,
        "max": 10.0,
        "step": 0.01
      }
    }
  },
  "incinerate": {
    "name": "Incinerate",
    "category": "Particles",
    "module": "Incinerate.js",
    "description": "Reveals or dissolves the window with procedural detail.",
    "duration": 2000,
    "preview": "incinerate.png",
    "seed": true,
    "params": {
      "incinerate-color": {
        "type": "s",
        "default": "rgb(255, 180, 127)",
        "label": "Color",
        "description": "The color of the effect."
      },
      "incinerate-scale": {
        "type": "d",
        "default": 1.0,
        "label": "Scale",
        "description": "The scale of the effect.",
        "min": 0.1,
        "max": 10.0,
        "step": 0.01
      },
      "incinerate-turbulence": {
        "type": "d",
        "default": 0.3,
        "label": "Turbulence",
        "description": "The turbulence of the effect.",
        "min": 0.0,
        "max": 1.0,
        "step": 0.01
      },
      "incinerate-use-pointer": {
        "type": "b",
        "default": true,
        "label": "Use Pointer",
        "description": "Use the pointer location for the incinerate effect."
      }
    }
  },
  "matrix": {
    "name": "Matrix",
    "category": "Digital",
    "module": "Matrix.js",
    "description": "Distorts the window image with a digital display or pixel effect.",
    "duration": 1500,
    "preview": "matrix.png",
    "seed": false,
    "params": {
      "matrix-overshoot": {
        "type": "d",
        "default": 0.25,
        "label": "Overshoot",
        "description": "The vertical overshooting of the matrix effect.",
        "min": 0.0,
        "max": 1.0,
        "step": 0.01
      },
      "matrix-randomness": {
        "type": "d",
        "default": 1.0,
        "label": "Randomness",
        "description": "The randomness of the matrix effect.",
        "min": 0.0,
        "max": 1.0,
        "step": 0.01
      },
      "matrix-scale": {
        "type": "i",
        "default": 20,
        "label": "Scale",
        "description": "The size of the matrix letters.",
        "min": 5.0,
        "max": 50.0,
        "step": 1.0
      },
      "matrix-tip-color": {
        "type": "s",
        "default": "rgb(255, 255, 255)",
        "label": "Tip Color",
        "description": "The color of the matrix trail tips."
      },
      "matrix-trail-color": {
        "type": "s",
        "default": "rgb(25, 255, 89)",
        "label": "Trail Color",
        "description": "The color matrix trails."
      }
    }
  },
  "mushroom": {
    "name": "Mushroom",
    "category": "Particles",
    "module": "Mushroom.js",
    "description": "Reveals or dissolves the window with procedural detail.",
    "duration": 1500,
    "preview": null,
    "seed": true,
    "params": {
      "mushroom-rays-color": {
        "type": "s",
        "default": "rgba(255, 255, 255, 1.0)",
        "label": "The Rays Color",
        "description": "The Rays Color"
      },
      "mushroom-ring-count": {
        "type": "i",
        "default": 3,
        "label": "Number of Rings",
        "description": "Number of Rings",
        "min": 0.0,
        "max": 5.0,
        "step": 1.0
      },
      "mushroom-ring-rotation": {
        "type": "d",
        "default": 1.33,
        "label": "The Number of Rotations/Cycles the Stars do",
        "description": "The Number of Rotations/Cycles the Stars do",
        "min": -3.0,
        "max": 3.0,
        "step": 0.25
      },
      "mushroom-scale-style": {
        "type": "d",
        "default": 1.0,
        "label": "8Bit or Smooth Scaling",
        "description": "How the window scales",
        "min": 0.0,
        "max": 1.0,
        "step": 0.1
      },
      "mushroom-spark-color": {
        "type": "s",
        "default": "rgba(255, 255, 255, 1.0)",
        "label": "The Sparks Color",
        "description": "The Sparks Color"
      },
      "mushroom-spark-count": {
        "type": "i",
        "default": 4,
        "label": "The Number of Sparks",
        "description": "The Number of Sparks",
        "min": 0.0,
        "max": 25.0,
        "step": 1.0
      },
      "mushroom-spark-rotation": {
        "type": "d",
        "default": 0.3,
        "label": "The Number of Rotations the Sparks do",
        "description": "The Number of Rotations the Sparks do",
        "min": -3.0,
        "max": 3.0,
        "step": 0.5
      },
      "mushroom-star-color-0": {
        "type": "s",
        "default": "rgba(233, 249, 1, 1.0)",
        "label": "Star Color 1",
        "description": "The Nth color of the Star gradient."
      },
      "mushroom-star-color-1": {
        "type": "s",
        "default": "rgba(233, 249, 1, 1.0)",
        "label": "Star Color 1",
        "description": "The Nth color of the Star gradient."
      },
      "mushroom-star-color-2": {
        "type": "s",
        "default": "rgba(91, 255, 1, 1.0)",
        "label": "Star Color 1",
        "description": "The Nth color of the Star gradient."
      },
      "mushroom-star-color-3": {
        "type": "s",
        "default": "rgba(91, 255, 1, 1.0)",
        "label": "Star Color 1",
        "description": "The Nth color of the Star gradient."
      },
      "mushroom-star-color-4": {
        "type": "s",
        "default": "rgba(0, 240, 236, 1.0)",
        "label": "Star Color 1",
        "description": "The Nth color of the Star gradient."
      },
      "mushroom-star-color-5": {
        "type": "s",
        "default": "rgba(0, 240, 236, 1.0)",
        "label": "Star Color 1",
        "description": "The Nth color of the Star gradient."
      },
      "mushroom-star-count": {
        "type": "i",
        "default": 5,
        "label": "The Number of Stars in each Ring",
        "description": "The Number of Stars in each Ring",
        "min": 0.0,
        "max": 7.0,
        "step": 1.0
      }
    }
  },
  "paint-brush": {
    "name": "Paint Brush",
    "category": "Particles",
    "module": "PaintBrush.js",
    "description": "Reveals or dissolves the window with procedural detail.",
    "duration": 1000,
    "preview": null,
    "seed": false,
    "params": {
      "paint-brush-size": {
        "type": "i",
        "default": 3,
        "label": "Size",
        "description": "Affects the number of paint strokes.",
        "min": 1.0,
        "max": 4.0,
        "step": 1.0
      }
    }
  },
  "pixel-wheel": {
    "name": "Pixel Wheel",
    "category": "Digital",
    "module": "PixelWheel.js",
    "description": "Distorts the window image with a digital display or pixel effect.",
    "duration": 300,
    "preview": "pixel-wheel.png",
    "seed": false,
    "params": {
      "pixel-wheel-pixel-size": {
        "type": "d",
        "default": 10.0,
        "label": "Pixel Size",
        "description": "The size of the maximum pixelation.",
        "min": 1.0,
        "max": 50.0,
        "step": 1.0
      },
      "pixel-wheel-spoke-count": {
        "type": "i",
        "default": 12,
        "label": "Spoke Count",
        "description": "The number of sections in the wheel.",
        "min": 1.0,
        "max": 50.0,
        "step": 1.0
      }
    }
  },
  "pixel-wipe": {
    "name": "Pixel Wipe",
    "category": "Motion",
    "module": "PixelWipe.js",
    "description": "Transforms the window silhouette with animated movement.",
    "duration": 1000,
    "preview": "pixel-wipe.png",
    "seed": false,
    "params": {
      "pixel-wipe-pixel-size": {
        "type": "i",
        "default": 10,
        "label": "Pixel Size",
        "description": "The size of the maximum pixelation.",
        "min": 1.0,
        "max": 50.0,
        "step": 1.0
      }
    }
  },
  "pixelate": {
    "name": "Pixelate",
    "category": "Digital",
    "module": "Pixelate.js",
    "description": "Distorts the window image with a digital display or pixel effect.",
    "duration": 500,
    "preview": "pixelate.png",
    "seed": false,
    "params": {
      "pixelate-noise": {
        "type": "d",
        "default": 40.0,
        "label": "Noise",
        "description": "The noise of the effect.",
        "min": 1.0,
        "max": 100.0,
        "step": 1.0
      },
      "pixelate-pixel-size": {
        "type": "i",
        "default": 10,
        "label": "Pixel Size",
        "description": "The size of the maximum pixelation.",
        "min": 1.0,
        "max": 50.0,
        "step": 1.0
      }
    }
  },
  "portal": {
    "name": "Portal",
    "category": "Particles",
    "module": "Portal.js",
    "description": "Reveals or dissolves the window with procedural detail.",
    "duration": 1250,
    "preview": "portal.png",
    "seed": true,
    "params": {
      "portal-color": {
        "type": "s",
        "default": "rgb(121, 233, 24)",
        "label": "Color",
        "description": "The color of the effect."
      },
      "portal-details": {
        "type": "d",
        "default": 15.0,
        "label": "Details",
        "description": "The amount of details in the portal.",
        "min": 1.0,
        "max": 100.0,
        "step": 1.0
      },
      "portal-rotation-speed": {
        "type": "d",
        "default": 0.3,
        "label": "Rotation Speed",
        "description": "The angular speed of the portal.",
        "min": -2.0,
        "max": 2.0,
        "step": 0.1
      },
      "portal-whirling": {
        "type": "d",
        "default": 1.0,
        "label": "Whirling",
        "description": "The amount of distortion.",
        "min": -2.0,
        "max": 2.0,
        "step": 0.1
      }
    }
  },
  "rgbwarp": {
    "name": "RGB Warp",
    "category": "Digital",
    "module": "RGBWarp.js",
    "description": "Distorts the window image with a digital display or pixel effect.",
    "duration": 750,
    "preview": "rgbwarp.png",
    "seed": false,
    "params": {
      "rgbwarp-brightness": {
        "type": "d",
        "default": 1.0,
        "label": "RGBWarp Brightness",
        "description": "brightness of the effect.",
        "min": 0.0,
        "max": 1.0,
        "step": 0.1
      },
      "rgbwarp-speed-b": {
        "type": "d",
        "default": 0.8,
        "label": "RGBWarp Blue Speed",
        "description": "Blue speed of the effect.",
        "min": 0.0,
        "max": 1.0,
        "step": 0.01
      },
      "rgbwarp-speed-g": {
        "type": "d",
        "default": 0.9,
        "label": "RGBWarp Green Speed",
        "description": "Green speed of the effect.",
        "min": 0.0,
        "max": 1.0,
        "step": 0.01
      },
      "rgbwarp-speed-r": {
        "type": "d",
        "default": 1.0,
        "label": "RGBWarp Red Speed",
        "description": "Red speed of the effect.",
        "min": 0.0,
        "max": 1.0,
        "step": 0.01
      }
    }
  },
  "snap": {
    "name": "Snap of Disintegration",
    "category": "Particles",
    "module": "SnapOfDisintegration.js",
    "description": "Reveals or dissolves the window with procedural detail.",
    "duration": 1500,
    "preview": "snap.png",
    "seed": true,
    "params": {
      "snap-color": {
        "type": "s",
        "default": "rgb(50, 40, 35)",
        "label": "Snap Effect Color",
        "description": "The color of the dust."
      },
      "snap-scale": {
        "type": "d",
        "default": 3.0,
        "label": "Snap Scale",
        "description": "The size of the snap effect.",
        "min": 0.1,
        "max": 20.0,
        "step": 0.01
      }
    }
  },
  "trex": {
    "name": "T-Rex Attack",
    "category": "Particles",
    "module": "TRexAttack.js",
    "description": "Reveals or dissolves the window with procedural detail.",
    "duration": 1000,
    "preview": "trex.png",
    "seed": true,
    "params": {
      "trex-scratch-color": {
        "type": "s",
        "default": "rgb(170, 0, 0)",
        "label": "Claw Scratch Color",
        "description": "The color of the claw scratches."
      },
      "trex-scratch-count": {
        "type": "i",
        "default": 5,
        "label": "Claw Scratch Count",
        "description": "Number of claw scratches drawn on top of each other.",
        "min": 1.0,
        "max": 50.0,
        "step": 1.0
      },
      "trex-scratch-scale": {
        "type": "d",
        "default": 1.0,
        "label": "Claw Scratch Scale",
        "description": "Size of the claw scratches.",
        "min": 0.1,
        "max": 10.0,
        "step": 0.1
      },
      "trex-scratch-warp": {
        "type": "d",
        "default": 0.15,
        "label": "Claw Scratch Warp",
        "description": "Intensity of the claw scratch warp effect.",
        "min": 0.0,
        "max": 1.0,
        "step": 0.01
      }
    }
  },
  "tv": {
    "name": "TV Effect",
    "category": "Digital",
    "module": "TVEffect.js",
    "description": "Distorts the window image with a digital display or pixel effect.",
    "duration": 400,
    "preview": "tv.png",
    "seed": false,
    "params": {
      "tv-effect-color": {
        "type": "s",
        "default": "rgb(255, 255, 255)",
        "label": "Color",
        "description": "The color of the TV effect."
      }
    }
  },
  "tv-glitch": {
    "name": "TV Glitch",
    "category": "Digital",
    "module": "TVGlitch.js",
    "description": "Distorts the window image with a digital display or pixel effect.",
    "duration": 750,
    "preview": "tv-glitch.png",
    "seed": true,
    "params": {
      "tv-glitch-color": {
        "type": "s",
        "default": "rgb(100, 160, 255)",
        "label": "Color",
        "description": "The color of the effect."
      },
      "tv-glitch-scale": {
        "type": "d",
        "default": 1.0,
        "label": "Scale",
        "description": "The size of the effect.",
        "min": 0.1,
        "max": 10.0,
        "step": 0.01
      },
      "tv-glitch-speed": {
        "type": "d",
        "default": 2.0,
        "label": "Speed",
        "description": "The speed of the effect.",
        "min": 0.1,
        "max": 10.0,
        "step": 0.01
      },
      "tv-glitch-strength": {
        "type": "d",
        "default": 2.0,
        "label": "Strength",
        "description": "The intensity of the effect.",
        "min": 0.1,
        "max": 10.0,
        "step": 0.01
      }
    }
  },
  "team-rocket": {
    "name": "Team Rocket",
    "category": "Motion",
    "module": "TeamRocket.js",
    "description": "Transforms the window silhouette with animated movement.",
    "duration": 1500,
    "preview": "team-rocket.png",
    "seed": true,
    "params": {
      "team-rocket-animation-split": {
        "type": "d",
        "default": 0.5,
        "label": "Window vs Sparkle split",
        "description": "Window vs Sparkle split",
        "min": 0.2,
        "max": 0.8,
        "step": 0.01
      },
      "team-rocket-horizontal-sparkle-position": {
        "type": "d",
        "default": 0.0,
        "label": "X",
        "description": "X position",
        "min": -1.0,
        "max": 1.0,
        "step": 0.01
      },
      "team-rocket-sparkle-rot": {
        "type": "d",
        "default": 0.33,
        "label": "Sparkle Rotation",
        "description": "Sparkle Rotation",
        "min": -1.0,
        "max": 1.0,
        "step": 0.1
      },
      "team-rocket-sparkle-size": {
        "type": "d",
        "default": 0.75,
        "label": "Sparkle Size",
        "description": "Sparkle Size",
        "min": 0.5,
        "max": 1.0,
        "step": 0.1
      },
      "team-rocket-vertical-sparkle-position": {
        "type": "d",
        "default": 0.5,
        "label": "Y",
        "description": "Y position",
        "min": -1.0,
        "max": 1.0,
        "step": 0.01
      },
      "team-rocket-window-rotation": {
        "type": "b",
        "default": true,
        "label": "Rotate the Window",
        "description": "Rotate the Window"
      }
    }
  },
  "wisps": {
    "name": "Wisps",
    "category": "Particles",
    "module": "Wisps.js",
    "description": "Reveals or dissolves the window with procedural detail.",
    "duration": 1500,
    "preview": "wisps.png",
    "seed": true,
    "params": {
      "wisps-color-1": {
        "type": "s",
        "default": "rgb(255, 100, 200)",
        "label": "Effect Color 1",
        "description": "A color of the wisps effect."
      },
      "wisps-color-2": {
        "type": "s",
        "default": "rgb(100, 100, 255)",
        "label": "Effect Color 2",
        "description": "A color of the wisps effect."
      },
      "wisps-color-3": {
        "type": "s",
        "default": "rgb(100, 200, 255)",
        "label": "Effect Color 3",
        "description": "A color of the wisps effect."
      },
      "wisps-scale": {
        "type": "d",
        "default": 1.0,
        "label": "Scale",
        "description": "The size of the wisps.",
        "min": 0.1,
        "max": 10.0,
        "step": 0.01
      }
    }
  }
};
