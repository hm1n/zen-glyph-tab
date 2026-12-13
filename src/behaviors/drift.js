/* Drift: ambient specks with a slow wander and an optional global current.
 * Gives the space depth and air without drawing attention. */
(function (NT) {
  'use strict';
  const { rand, range, wobble } = NT.math;
  const { avoid, wrap } = NT.steer;

  NT.behaviors.drift = {
    init(e, w) {
      e.heading = rand(0, Math.PI * 2);
      e.speed = range(e.params.speed, [3, 9]) * w.scale * e.depthK;
      e.noise = wobble();
      e.ox = 0;
      e.oy = 0;
    },

    update(e, dt, w) {
      const flow = e.params.flow || [0, 0];
      e.heading += e.noise(w.t * 0.15 + e.seed * 80) * 0.9 * dt;
      const a = avoid(e, w, 0, 0.8);
      e.ox = e.ox * Math.exp(-1.5 * dt) + a.x * 40 * dt;
      e.oy = e.oy * Math.exp(-1.5 * dt) + a.y * 40 * dt;
      e.x += (Math.cos(e.heading) * e.speed + flow[0] * e.depthK * w.scale + e.ox) * dt;
      e.y += (Math.sin(e.heading) * e.speed + flow[1] * e.depthK * w.scale + e.oy) * dt;
      wrap(e, w, 10);
    },

    onImpulse(e, x, y, w) {
      const dx = e.x - x, dy = e.y - y;
      const d = Math.hypot(dx, dy);
      if (d < 220 * w.scale && d > 0) {
        const k = 1 - d / (220 * w.scale);
        e.ox += (dx / d) * 50 * k;
        e.oy += (dy / d) * 50 * k;
      }
    },
  };
})(window.NT);
