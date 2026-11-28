// SPDX-License-Identifier: GPL-3.0-or-later
import Clutter from 'gi://Clutter';

export const lerp = (start, end, t) => start + (end - start) * t;
const easings = {
    linear: t => t,
    ease: t => t * t * (3 - 2 * t),
    out: t => 1 - (1 - t) ** 3,
};
export const easing = id => easings[id];

export function timeline(state, actor, duration, draw, sample) {
    const animation = new Clutter.Timeline({duration});
    animation.set_actor(actor);
    const frame = animation.connect('new-frame', () => {
        try {
            sample?.();
            draw(animation.get_progress());
        } catch (error) {
            console.error('[WindowFX] animation frame: ' + error.message);
            state.finish('renderer-error');
        }
    });
    const stopped = animation.connect('stopped', (_timeline, finished) =>
        state.finish(finished ? 'finished' : 'timeline-stopped'));
    state.defer(() => {
        animation.disconnect(frame);
        animation.disconnect(stopped);
        if (animation.is_playing())
            animation.stop();
        animation.set_actor(null);
    });
    draw(0);
    animation.start();
}
