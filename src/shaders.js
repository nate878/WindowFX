// SPDX-License-Identifier: GPL-3.0-or-later
import Gio from 'gi://Gio';

import {EFFECTS} from './catalog.js';
import {easing} from './motion.js';

const shaderName = 'windowfx-visibility';

export class ShaderRenderer {
    static async load() {
        const definitions = Object.entries(EFFECTS).filter(([, item]) => item.module);
        return new Map(await Promise.all(definitions.map(async ([id, item]) =>
            [id, (await import('./vendor/effects/' + item.module)).default])));
    }

    constructor(classes, path) {
        this.classes = classes;
        this.instances = new Map();
        this.resource = Gio.Resource.load(path + '/resources/windowfx.gresource');
        Gio.resources_register(this.resource);
    }

    prepare(actor, choice, revealing, sample) {
        const id = choice.id;
        const Effect = this.classes.get(id);
        if (!Effect)
            throw new Error('Shader unavailable for ' + id);
        if (!this.instances.has(id))
            this.instances.set(id, new Effect());
        const engine = this.instances.get(id);
        let seed = choice.seed;
        const random = seed === undefined ? Math.random : () => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
        };
        const params = {
            get_boolean: key => choice.params[key],
            get_double: key => choice.params[key],
            get_int: key => choice.params[key],
            get_string: key => choice.params[key],
            easing: easing(choice.easing), random, sample,
        };
        const scale = Effect.getActorScale(params, revealing, actor);
        if (!Number.isFinite(scale.x) || !Number.isFinite(scale.y) || scale.x < 0 || scale.y < 0)
            throw new Error('Invalid shader paint bounds for ' + id);
        const shader = engine.shaderFactory.getShader();

        return state => {
            const [pivotX, pivotY] = actor.get_pivot_point();
            const {scale_x: scaleX, scale_y: scaleY} = actor;
            state.defer(() => {
                actor.set_pivot_point(pivotX, pivotY);
                actor.set_scale(scaleX, scaleY);
            });
            actor.set_pivot_point(.5, .5);
            actor.set_scale(scale.x, scale.y);
            actor.add_effect_with_name(shaderName, shader);
            const end = shader.connect('end-animation', () => state.finish());
            state.defer(() => {
                shader.disconnect(end);
                shader.endAnimation();
                if (shader.get_actor() === actor)
                    actor.remove_effect(shader);
                engine.shaderFactory.release(shader);
            });
            shader.beginAnimation(params, revealing, false, choice.duration, actor);
        };
    }

    destroy() {
        this.instances.clear();
        Gio.resources_unregister(this.resource);
    }
}
