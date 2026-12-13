/* Float: specks of dust and light carried by the air (NT.Air).
 *
 * They have almost no weight, so they follow the local air closely: they
 * hang, wander a little on their own, sink very slowly, and swirl aside in
 * the wake of the pointer together with anything else in the same air.
 * Nearer specks move further across the screen for the same air (parallax).
 *
 * They cover the whole screen, a little unevenly: a slow field of denser
 * and emptier air, in patches much smaller than the screen, nudges where new
 * specks appear and how much each one shows, and the patches drift. */
(function (NT) {
  'use strict';
  const { rand, range, vnoise2, smooth, damp } = NT.math;
  const tmp = { x: 0, y: 0, e: 0 };

  function cluster(w, x, y) {
    const s = w.scale;
    const n = vnoise2(x * 0.0045 / s + 7.3, y * 0.0045 / s - w.t * 0.01) * 0.6 +
      vnoise2(x * 0.011 / s - 2.1, y * 0.011 / s + w.t * 0.02) * 0.4;
    return smooth((n - 0.28) / 0.5);
  }

  function place(e, w, edge) {
    for (let k = 0; k < 16; k++) {
      e.x = rand(-20, w.w + 20);
      e.y = edge ? rand(-30, -5) : rand(-20, w.h + 20);
      if (Math.random() < 0.55 + 0.45 * cluster(w, e.x, e.y)) break;
    }
  }

  NT.behaviors.float = {
    cluster,

    init(e, w) {
      const p = e.params;
      place(e, w, false);
      e.vx = 0; e.vy = 0;
      e.follow = range(p.follow, [2.5, 4.5]);
      e.sink = range(p.sink, [1.5, 5]) * w.scale * e.depthK;
      e.wander = range(p.wander, [3, 9]) * w.scale * e.depthK;
      e.wn = rand(0, 500);
      e.dens = cluster(w, e.x, e.y);
      e.stir = 0;
    },

    update(e, dt, w) {
      dt = Math.min(dt, 0.05);
      if (dt <= 0) return;
      const air = NT.Air.of(w);
      air.step(w, dt);
      air.sample(e.x, e.y, w.t, tmp, w.scale);
      const k = e.depthK;
      const wind = w.wind(e.y) * (e.params.wind == null ? 12 : e.params.wind) * w.scale;
      const wx = (vnoise2(e.wn + w.t * 0.13, 1.7) - 0.5) * 2 * e.wander;
      const wy = (vnoise2(e.wn - 3.3, w.t * 0.11 + 9.1) - 0.5) * 2 * e.wander;
      // Strong gusts scatter them, but only so far: drag saturates.
      let ax = tmp.x + wind, ay = tmp.y;
      const am = Math.hypot(ax, ay), soft = 1 / (1 + am / (110 * w.scale));
      ax *= soft; ay *= soft;
      e.vx += (ax * k + wx - e.vx) * e.follow * dt;
      e.vy += (ay * k + wy + e.sink - e.vy) * e.follow * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.stir = tmp.e;
      e.dens = damp(e.dens, cluster(w, e.x, e.y), 0.5, dt);

      const m = (e.size || 4) + 30;
      if (e.y > w.h + m) { place(e, w, true); e.y = -m + 2; e.vx = 0; e.vy = 0; }
      else if (e.y < -m) e.y = w.h + m - 2;
      if (e.x < -m) e.x += w.w + m * 2;
      else if (e.x > w.w + m) e.x -= w.w + m * 2;
    },

    onImpulse(e, x, y, w) {
      NT.Air.of(w).burst(x, y, w);
    },
  };
})(window.NT);
