/* requestAnimationFrame loop with an fps cap, a dt clamp, a running cost
 * estimate, and automatic pausing while the tab is hidden. */
(function (NT) {
  'use strict';

  class Loop {
    constructor(step, opts) {
      this.step = step;
      this.setMaxFps((opts && opts.maxFps) || 60);
      this.running = false;
      this.last = 0;
      this.cost = 0;
      this._frame = this.frame.bind(this);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.stop();
        else this.start();
      });
    }

    setMaxFps(fps) {
      this.minDt = 1000 / fps;
    }

    start() {
      if (this.running || document.hidden) return;
      this.running = true;
      this.last = performance.now();
      this.raf = requestAnimationFrame(this._frame);
    }

    stop() {
      this.running = false;
      cancelAnimationFrame(this.raf);
    }

    frame(now) {
      if (!this.running) return;
      this.raf = requestAnimationFrame(this._frame);
      const elapsed = now - this.last;
      if (elapsed < this.minDt - 2) return;
      this.last = now;
      const dt = Math.min(elapsed / 1000, 1 / 20);
      const t0 = performance.now();
      this.step(dt);
      this.cost = this.cost * 0.95 + (performance.now() - t0) * 0.05;
    }
  }

  NT.Loop = Loop;
})(window.NT);
