// SPDX-License-Identifier: GPL-3.0-or-later
import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {easing, lerp, timeline} from './motion.js';

function contains(monitor, x, y) {
    return x >= monitor.x && x < monitor.x + monitor.width &&
        y >= monitor.y && y < monitor.y + monitor.height;
}

function destination(window, actor) {
    const monitor = Main.layoutManager.monitors[window.get_monitor()];
    if (!monitor)
        return null;
    const [hasIcon, icon] = window.get_icon_geometry();
    if (hasIcon && icon.width > 0 && icon.height > 0) {
        const x = icon.x + icon.width / 2;
        const y = icon.y + icon.height / 2;
        const index = Main.layoutManager.monitors.findIndex(item => contains(item, x, y));
        if (index >= 0) {
            const iconMonitor = Main.layoutManager.monitors[index];
            const work = Main.layoutManager.getWorkAreaForMonitor(index);
            // Zorin publishes transformed icon bounds. Prefer its reserved panel
            // edge even when an icon is closer to a perpendicular screen edge.
            const distances = [
                ['top', y - iconMonitor.y, work.y - y],
                ['bottom', iconMonitor.y + iconMonitor.height - y, y - work.y - work.height],
                ['left', x - iconMonitor.x, work.x - x],
                ['right', iconMonitor.x + iconMonitor.width - x, x - work.x - work.width],
            ];
            const reserved = distances.filter(([, , outside]) => outside >= 0);
            const [side] = (reserved.length ? reserved : distances).sort((a, b) => a[1] - b[1])[0];
            return {target: icon, side};
        }
    }
    return {
        target: {
            x: Math.min(monitor.x + monitor.width - 18, Math.max(monitor.x + 6, actor.x + actor.width / 2)),
            y: monitor.y + monitor.height - 6, width: 12, height: 4,
        },
        side: 'bottom',
    };
}

const LampMesh = GObject.registerClass({GTypeName: 'WindowFXLampMesh'}, class extends Clutter.DeformEffect {
    _init(tiles) {
        super._init();
        this.set_n_tiles(tiles, tiles);
    }

    configure(target, x, y, side, squeeze, revealing) {
        this.target = {x: target.x - x, y: target.y - y, width: target.width, height: target.height};
        this.vertical = side === 'top' || side === 'bottom';
        this.reverse = side === 'bottom' || side === 'right';
        this.delayScale = squeeze * .36;
        this.squeezeExponent = 1 + squeeze * 2;
        this.progress = revealing ? 1 : 0;
    }

    vfunc_deform_vertex(width, height, vertex) {
        const {tx, ty} = vertex;
        const p = this.progress;
        const axis = this.vertical ? ty : tx;
        const delay = (this.reverse ? 1 - axis : axis) * this.delayScale;
        const local = Math.max(0, (p - delay) / (1 - delay));
        const along = local * local * (3 - 2 * local);
        const across = 1 - (1 - local) ** this.squeezeExponent;
        const {x, y, width: w, height: h} = this.target;
        vertex.x = lerp(tx * width, x + tx * w, this.vertical ? across : along);
        vertex.y = lerp(ty * height, y + ty * h, this.vertical ? along : across);
    }

    vfunc_modify_paint_volume(_volume) {
        return false;
    }
});

export function prepareLamp(actor, choice, revealing, quality, sample, available) {
    const resolved = destination(actor.meta_window, actor);
    if (!resolved)
        throw new Error('No monitor geometry is available for Magic Lamp');
    const {target, side} = resolved;
    const tiles = ({low: 12, balanced: 24, high: 36})[quality];
    return state => {
        const mesh = available.get(tiles) ?? new LampMesh(tiles);
        available.delete(tiles);
        mesh.configure(target, actor.x, actor.y, side, choice.params.squeeze, revealing);
        const opacity = actor.opacity;
        state.defer(() => {
            if (mesh.get_actor() === actor)
                actor.remove_effect(mesh);
            actor.opacity = opacity;
            if (!available.has(tiles))
                available.set(tiles, mesh);
        });
        actor.add_effect_with_name('windowfx-lamp', mesh);
        const curve = easing(choice.easing) ?? (t => t * t * (3 - 2 * t));
        // The window may be culled when the mesh shrinks into the icon. Keep
        // the stage clock driving the final tick and handoff to Mutter.
        timeline(state, global.stage, choice.duration, t => {
            const p = curve(revealing ? 1 - t : t);
            mesh.progress = p;
            actor.opacity = Math.max(1, Math.round(opacity * (1 - Math.max(0, (p - .77) / .23))));
            mesh.invalidate();
        }, sample);
    };
}
