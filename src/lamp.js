// SPDX-License-Identifier: GPL-3.0-or-later
import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {easing, lerp, timeline} from './motion.js';

function destination(window, actor) {
    const monitor = Main.layoutManager.monitors[window.get_monitor()];
    if (!monitor)
        return null;
    const [hasIcon, icon] = window.get_icon_geometry();
    const fallback = {
        x: Math.min(monitor.x + monitor.width - 18, Math.max(monitor.x + 6, actor.x + actor.width / 2)),
        y: monitor.y + monitor.height - 6, width: 12, height: 4,
    };
    const target = hasIcon && icon.width > 0 && icon.height > 0 ? icon : fallback;
    const targetX = target.x + target.width / 2;
    const targetY = target.y + target.height / 2;
    const edgeDistances = [
        ['top', Math.abs(targetY - monitor.y)],
        ['bottom', Math.abs(targetY - monitor.y - monitor.height)],
        ['left', Math.abs(targetX - monitor.x)],
        ['right', Math.abs(targetX - monitor.x - monitor.width)],
    ];
    const side = edgeDistances.sort((a, b) => a[1] - b[1])[0][0];
    return {target, side};
}

const LampMesh = GObject.registerClass({GTypeName: 'WindowFXLampMesh'}, class extends Clutter.DeformEffect {
    _init(target, x, y, side, squeeze, tiles) {
        super._init();
        this.target = {x: target.x - x, y: target.y - y, width: target.width, height: target.height};
        this.side = side;
        this.squeeze = squeeze;
        this.progress = 0;
        this.set_n_tiles(tiles, tiles);
    }

    vfunc_deform_vertex(width, height, vertex) {
        const {tx, ty} = vertex;
        const p = this.progress;
        const vertical = this.side === 'top' || this.side === 'bottom';
        const distance = this.side === 'top' ? ty : this.side === 'bottom' ? 1 - ty :
            this.side === 'left' ? tx : 1 - tx;
        const delay = distance * this.squeeze * .36;
        const local = Math.max(0, (p - delay) / (1 - delay));
        const along = local * local * (3 - 2 * local);
        const across = 1 - (1 - local) ** (1 + this.squeeze * 2);
        const {x, y, width: w, height: h} = this.target;
        vertex.x = lerp(tx * width, x + tx * w, vertical ? across : along);
        vertex.y = lerp(ty * height, y + ty * h, vertical ? along : across);
    }

    vfunc_modify_paint_volume(_volume) {
        return false;
    }
});

export function prepareLamp(actor, choice, revealing, quality, sample) {
    const resolved = destination(actor.meta_window, actor);
    if (!resolved)
        throw new Error('No monitor geometry is available for Magic Lamp');
    const {target, side} = resolved;
    const tiles = ({low: 12, balanced: 24, high: 36})[quality];
    const mesh = new LampMesh(target, actor.x, actor.y, side, choice.params.squeeze, tiles);
    return state => {
        const opacity = actor.opacity;
        actor.add_effect_with_name('windowfx-lamp', mesh);
        state.defer(() => {
            if (mesh.get_actor() === actor)
                actor.remove_effect(mesh);
            actor.opacity = opacity;
        });
        const curve = easing(choice.easing) ?? (t => t * t * (3 - 2 * t));
        timeline(state, actor, choice.duration, t => {
            const p = curve(revealing ? 1 - t : t);
            mesh.progress = p;
            actor.opacity = Math.round(opacity * (1 - Math.max(0, (p - .77) / .23)));
            mesh.invalidate();
        }, sample);
    };
}
