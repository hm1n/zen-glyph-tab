/* Glow: slow hovering drift with an independent blink rhythm. A click sends a
 * flash outward that ripples through nearby lights by distance. */
(function (NT) {
  'use strict';
  const { rand, range, damp, wobble } = NT.math;
  const { avoid, wrap } = NT.steer;

  NT.behaviors.glow = {
    init(e, w) {
      const p = e.params;
      e.heading = rand(0, Math.PI * 2);
      e.speed = range(p.speed, [8, 20]) * w.scale * e.depthK;
      e.noise = wobble();
      e.bob = wobble();
      e.cycle = range(p.cycle, [2.6, 5.5]);
      e.on = range(p.on, [0.7, 1.3]);
      e.bt = rand(0, e.cycle);
      e.glow = 0;
      e.excite = 0;
      e.flashIn = -1;
    },

    update(e, dt, w) {
      const t = w.t * 0.25 + e.seed * 50;
      e.heading += e.noise(t) * 1.1 * dt;
      const a = avoid(e, w, e.size * 8, 1.1);
      let vx = Math.cos(e.heading) * e.speed + a.x * 40;
      let vy = Math.sin(e.heading) * e.speed + e.bob(t * 1.7) * 6 + a.y * 40;
      if (a.pointer > 0) e.excite = Math.max(e.excite, a.pointer);
      e.x += vx * dt;
      e.y += vy * dt;

      if (e.flashIn >= 0) {
        e.flashIn -= dt;
        if (e.flashIn < 0) {
          e.bt = 0;
          e.excite = 1;
        }
      }
      e.bt += dt;
      if (e.bt > e.cycle) e.bt -= e.cycle;
      const blink = e.bt < e.on ? Math.pow(Math.sin((Math.PI * e.bt) / e.on), 1.6) : 0;
      e.excite = damp(e.excite, 0, 1.4, dt);
      e.glow = Math.min(1, 0.06 + blink * 0.94 + e.excite * 0.6);
      wrap(e, w, 40);
    },

    onImpulse(e, x, y, w) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < 700 * w.scale) e.flashIn = d / (380 * w.scale);
    },
  };
})(window.NT);
