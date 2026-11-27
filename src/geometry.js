// SPDX-License-Identifier: GPL-3.0-or-later
import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';
import St from 'gi://St';

import {parseColor} from './vendor/utils.js';
import {easing, lerp, timeline} from './motion.js';

const EdgeGlow = GObject.registerClass({GTypeName: 'WindowFXEdgeGlow'}, class extends Shell.GLSLEffect {
    vfunc_build_pipeline() {
        this.add_glsl_snippet(Cogl.SnippetHook.FRAGMENT,
            'uniform vec3 rimColor; uniform float rimStrength;',
            `vec2 uv = cogl_tex_coord_in[0].st;
              vec2 edge = min(uv, 1.0 - uv);
              float rim = 1.0 - smoothstep(0.0, 0.045, min(edge.x, edge.y));
              cogl_color_out.rgb = mix(cogl_color_out.rgb,
                rimColor * cogl_color_out.a, rim * rimStrength);`, false);
    }

    update(rgb, strength) {
        this.set_uniform_float(this.get_uniform_location('rimColor'), 3, rgb);
        this.set_uniform_float(this.get_uniform_location('rimStrength'), 1, [strength]);
        this.queue_repaint();
    }
});

export const validRect = r => r && r.width > 0 && r.height > 0;
const copyRect = ({x, y, width, height}) => ({x, y, width, height});
const same = (a, b) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

export function captureGeometry(actor, oldFrame) {
    if (!actor.get_parent() || !validRect(oldFrame))
        return null;
    const content = actor.paint_to_content(oldFrame);
    if (!content)
        return null;
    const snapshot = new St.Widget({content, reactive: false});
    snapshot.set_position(oldFrame.x, oldFrame.y);
    snapshot.set_size(oldFrame.width, oldFrame.height);
    return {snapshot, oldFrame: copyRect(oldFrame)};
}

export function startGeometry(state, capture, choice, actor, sample) {
    const {oldFrame, snapshot} = capture;
    const target = actor.meta_window.get_frame_rect();
    const buffer = actor.meta_window.get_buffer_rect();
    const parent = actor.get_parent();
    if (!validRect(target) || !validRect(buffer) || !parent || same(target, oldFrame)) {
        state.finish('no-geometry-change');
        return;
    }
    const {opacity, scale_x: scaleX, scale_y: scaleY,
        translation_x: translationX, translation_y: translationY} = actor;
    const [pivotX, pivotY] = actor.get_pivot_point();
    state.defer(() => {
        actor.opacity = opacity;
        actor.set_scale(scaleX, scaleY);
        actor.translation_x = translationX;
        actor.translation_y = translationY;
        actor.set_pivot_point(pivotX, pivotY);
    });
    actor.set_pivot_point(0, 0);
    parent.insert_child_above(snapshot, actor);

    const glow = choice.id === 'geometry-glow' ? new EdgeGlow() : null;
    let glowColor;
    if (glow) {
        glowColor = parseColor(choice.params.color).slice(0, 3);
        actor.add_effect_with_name('windowfx-edge', glow);
        state.defer(() => actor.remove_effect(glow));
    }

    const selected = easing(choice.easing);
    const progress = selected ?? (t => 1 - (1 - t) ** 3);
    const interpolate = choice.id === 'spring'
        ? t => 1 + (choice.params.bounce + 1) * (t - 1) ** 3 + choice.params.bounce * (t - 1) ** 2
        : choice.id === 'elastic'
            ? t => t === 0 || t === 1 ? t : 1 - 2 ** (-8 * t) * Math.cos(t * Math.PI * 4) * choice.params.bounce * t
                - (1 - t) ** 7
            : progress;

    timeline(state, actor, choice.duration, t => {
        const springy = choice.id === 'spring' || choice.id === 'elastic';
        const eased = interpolate(springy && selected ? selected(t) : t);
        const x = lerp(oldFrame.x, target.x, eased);
        const y = lerp(oldFrame.y, target.y, eased);
        const width = Math.max(1, lerp(oldFrame.width, target.width, eased));
        const height = Math.max(1, lerp(oldFrame.height, target.height, eased));
        const sx = width / target.width;
        const sy = height / target.height;
        actor.scale_x = sx;
        actor.scale_y = sy;
        actor.translation_x = x - buffer.x - (target.x - buffer.x) * sx;
        actor.translation_y = y - buffer.y - (target.y - buffer.y) * sy;
        snapshot.set_position(x, y);
        snapshot.set_scale(width / oldFrame.width, height / oldFrame.height);
        const fade = choice.id === 'fade-scale' ? choice.params.fade : .48;
        const reveal = Math.min(1, t / fade);
        snapshot.opacity = Math.round(opacity * (1 - reveal));
        // The old snapshot overlays the full-opacity new texture. At t=0 only
        // pixels outside the frame (shadows) are allowed to show through.
        if (glow)
            glow.update(glowColor, Math.sin(t * Math.PI) * choice.params.intensity);
    }, sample);
}
