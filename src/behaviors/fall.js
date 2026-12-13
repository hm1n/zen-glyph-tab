/* Fall: things carried by air. Shared gusting wind, individual sway, spin and
 * a 3D tumble (horizontal flip). The pointer's movement stirs the air. */
(function (NT) {
  'use strict';
  const { rand, range, damp } = NT.math;
  const { wrap } = NT.steer;

  NT.behaviors.fall = {
    init(e, w) {
      const p = e.params;
      e.vy = range(p.fall, [16, 30]) * w.scale * e.depthK;
      e.swayAmp = range(p.sway, [10, 26]) * w.scale;
      e.swayF = rand(0.35, 0.9);
      e.ph = rand(0, Math.PI * 2);
      e.angle = rand(0, Math.PI * 2);
      e.spin = rand(-1.1, 1.1) * (p.spin == null ? 1 : p.spin);
      e.tumbleF = rand(0.5, 1.5);
      e.flip = 1;
      e.px = 0;
      e.py = 0;
    },

    update(e, dt, w) {
      const p = e.params;
      const t = w.t;
      const wind = w.wind(e.y) * (p.wind == null ? 24 : p.wind) * w.scale;
      const sway = Math.sin(t * e.swayF + e.ph) * e.swayAmp;

      const ptr = w.pointer;
      if (ptr.active) {
        const dx = e.x - ptr.x, dy = e.y - ptr.y;
        const d = Math.hypot(dx, dy);
        const R = w.pointerRadius * 1.2;
        if (d < R) {
          const k = (1 - d / R) * (1 - d / R);
          e.px += ptr.vx * k * 2.2 * dt;
          e.py += ptr.vy * k * 2.2 * dt;
        }
      }
      e.px = damp(e.px, 0, 1.2, dt);
      e.py = damp(e.py, 0, 1.2, dt);

      e.x += (wind * e.depthK + sway + e.px) * dt;
      e.y += (e.vy * (1 + 0.25 * Math.cos(t * e.swayF * 2 + e.ph)) + e.py) * dt;
      e.angle += e.spin * dt * (1 + Math.abs(sway) / (e.swayAmp + 1));
      e.flip = Math.cos(t * e.tumbleF + e.ph);

      const m = e.size * 1.5 + 10;
      if (e.y > w.h + m) {
        e.y = -m;
        e.x = rand(-m, w.w + m);
      } else {
        wrap(e, w, m);
      }
    },

    onImpulse(e, x, y, w) {
      const dx = e.x - x, dy = e.y - y;
      const d = Math.hypot(dx, dy);
      const R = 280 * w.scale;
      if (d < R && d > 0) {
        const k = 1 - d / R;
        e.px += (dx / d) * 160 * k;
        e.py += (dy / d) * 160 * k - 40 * k;
      }
    },
  };
})(window.NT);
