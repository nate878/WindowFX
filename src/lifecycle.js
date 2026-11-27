// SPDX-License-Identifier: GPL-3.0-or-later

export class AnimationLifecycle {
    constructor(timer, onError = console.error, onFinish = () => {}) {
        this.timer = timer;
        this.onError = onError;
        this.onFinish = onFinish;
        this.active = new Map();
    }

    begin(actor, event, complete, timeout) {
        this.cancel(actor, 'superseded');
        const operations = [];
        const state = {
            actor, event, done: false, operations,
            defer: release => operations.push(release),
            finish: (reason = 'finished') => this.finish(state, reason),
        };
        this.active.set(actor, state);
        const id = this.timer.add(timeout, () => state.finish('watchdog'));
        state.defer(() => this.timer.remove(id));
        state.complete = complete;
        return state;
    }

    finish(state, reason) {
        if (state.done || this.active.get(state.actor) !== state)
            return;
        state.done = true;
        this.active.delete(state.actor);
        for (const release of state.operations.splice(0).reverse()) {
            try {
                release();
            } catch (error) {
                this.onError(error, 'cleanup');
            }
        }
        try {
            state.complete();
        } catch (error) {
            this.onError(error, 'completion');
        }
        this.onFinish(state, reason);
    }

    cancel(actor, reason = 'cancelled') {
        this.active.get(actor)?.finish(reason);
    }

    clear(reason) {
        for (const state of [...this.active.values()])
            state.finish(reason);
    }
}
