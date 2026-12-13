/* Waft: a feather as a light, flexible body carried by the air.
 *
 * In still air it rocks down in a slow pendulum glide, sinking fastest
 * through the middle of each swing. Everything else comes from the air
 * (NT.Air) sampled along its shaft: drag pulls the body towards the local
 * wind with inertia, uneven air along the shaft turns it, twists it about
 * its length and bends the shaft itself, a chain of damped springs that is
 * freer towards the tip. Nothing is set directly, so a gust is followed by
 * an overshoot and a slowly settling tremor.
 *
 * The pointer acts only through the air it stirs; a click is a burst of air.
 * Shape state for the sprite: angle, roll, twist, cp (pitch), sd (shaft
 * displacement across its length, px), vx/vy. */
(function (NT) {
  'use strict';
  const { rand, range, angleDiff, clamp, TAU } = NT.math;
  const NK = 7;
  const tmp = { x: 0, y: 0, e: 0 };

  NT.behaviors.waft = {
    NK,

    init(e, w) {
      const p = e.params;
      e.vy0 = range(p.fall, [9, 18]) * w.scale * e.depthK;
      e.swA = range(p.swing, [16, 42]) * w.scale * e.depthK;
      e.swW = rand(0.4, 0.75) * (p.rate || 1);
      e.ph = rand(0, TAU);
      // Shafts lean diagonal more often than flat or upright: that is how
      // the vanes show their barbs best.
      e.base0 = (Math.random() < 0.5 ? -1 : 1) * Math.PI / 2 + (Math.random() < 0.5 ? -1 : 1) * rand(0.45, 0.8);
      e.turnF = rand(0.03, 0.07);
      e.tilt = rand(0.12, 0.22);
      e.angle = e.base0; e.av = 0;
      // Mostly face on; now and then it turns right over.
      e.roll0 = rand(-0.35, 0.35) + (Math.random() < 0.3 ? Math.PI : 0);
      e.rollAmp = rand(0.15, 0.35);
      e.rollOff = rand(0, TAU);
      e.rollF = rand(0.05, 0.12) * (p.roll || 1);
      e.flip = 0; e.flipFrom = 0; e.flipTo = 0; e.flipT = 1; e.flipDur = 3;
      e.nextFlip = rand(6, 30) / (p.roll || 1);
      e.roll = e.roll0; e.rv = 0;
      e.twist = 0; e.tv = 0;
      e.cpF = rand(0.12, 0.25);
      e.cp = 1;
      e.vx = 0; e.vy = e.vy0;
      // Each feather its own weight and stiffness.
      e.drag = rand(0.9, 1.4) * (p.drag || 1);
      e.stiff = rand(0.7, 1.35) * (p.stiff || 1);
      e.sd = new Float32Array(NK);
      e.sv = new Float32Array(NK);
      e.q = new Float32Array(NK);
      e.nz = rand(0, 100);
      e.airE = 0;
    },

    update(e, dt, w) {
      dt = Math.min(dt, 0.05);
      if (dt <= 0) return;
      const air = NT.Air.of(w);
      air.step(w, dt);
      const p = e.params, sc = w.scale, t = w.t;
      e.ph += e.swW * dt;
      const s = Math.sin(e.ph), c = Math.cos(e.ph);
      const wind = w.wind(e.y) * (p.wind == null ? 14 : p.wind) * sc;

      // Sample the air along the shaft.
      const L = e.size, ca = Math.cos(e.angle), sa = Math.sin(e.angle);
      e.cp = 0.82 + 0.18 * Math.cos(t * e.cpF + e.seed * 20);
      let mx = 0, my = 0, torque = 0, en = 0, qm = 0;
      const q = e.q;
      for (let k = 0; k < NK; k++) {
        const r = (k / (NK - 1) - 0.5) * L * e.cp;
        air.sample(e.x + r * ca, e.y + r * sa, t, tmp, sc);
        const ax = tmp.x + wind, ay = tmp.y;
        mx += ax; my += ay; en += tmp.e;
        // Air across the shaft at this point, relative to the moving body.
        const rvx = ax - e.vx + e.av * r * sa, rvy = ay - e.vy - e.av * r * ca;
        q[k] = -rvx * sa + rvy * ca;
        torque += q[k] * r;
        qm += q[k];
      }
      mx /= NK; my /= NK; en /= NK; qm /= NK;
      // A light body only partly follows a strong gust: drag saturates.
      const am = Math.hypot(mx, my), soft = 1 / (1 + am / (180 * sc));
      mx *= soft; my *= soft;
      e.airE = en;

      // Body: drag towards its own glide plus the wind, with inertia.
      const gx = c * e.swA * e.swW, gy = e.vy0 * (0.3 + 1.15 * c * c) - e.vy0 * 0.3 * s * s;
      const kd = e.drag * (1.25 - 0.5 * e.depthK);
      e.vx += (gx + mx * e.depthK - e.vx) * kd * dt;
      e.vy += (gy + my * 0.8 * e.depthK - e.vy) * kd * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      // Turning: uneven air turns it; a weak pull back to its own lean.
      const lean = e.base0 + 0.18 * Math.sin(t * e.turnF + e.seed * 40) + e.tilt * s;
      e.av += ((torque * 9) / (L * L * NK) * e.depthK + angleDiff(e.angle, lean) * 0.5 - e.av * 1.1) * dt;
      e.angle += e.av * dt;
      // A big turn is not undone in full: it settles into a new lean.
      e.base0 += angleDiff(e.base0, e.angle) * 0.04 * dt;

      // Roll about the shaft and twist along it, both springy.
      const n1 = Math.sin(t * 1.7 + e.nz) * Math.sin(t * 0.63 + e.nz * 2);
      const rollT = e.roll0 + e.flip + e.rollAmp * Math.sin(e.ph + e.rollOff) + 0.2 * Math.sin(t * e.rollF + e.seed * 30);
      const tipQ = q[NK - 1] - qm, baseQ = q[0] - qm;
      const stir = Math.min(en, 400);
      e.rv += ((rollT - e.roll) * 1.3 - e.rv * 0.8 + (tipQ - baseQ) * 0.004 + n1 * stir * 0.006) * dt;
      e.roll += e.rv * dt;
      e.tv += (-e.twist * 7 * e.stiff - e.tv * 1.2 + tipQ * 0.006 + n1 * stir * 0.002) * dt;
      e.twist = clamp(e.twist + e.tv * dt, -0.9, 0.9);

      // Shaft: a chain of damped springs bent by uneven air, stiff at the
      // quill and freer towards the tip.
      const d = e.sd, v = e.sv, K = 14 * e.stiff, C = 1.3, kap = 30;
      for (let k = 0; k < NK; k++) {
        const u = k / (NK - 1);
        const flex = 0.35 + 1.1 * u * u;
        const lap = (k > 0 ? d[k - 1] : d[k]) + (k < NK - 1 ? d[k + 1] : d[k]) - 2 * d[k];
        v[k] += ((q[k] - qm) * 0.9 * flex - K * d[k] - C * v[k] + kap * lap) * dt;
      }
      // Integrate, then take out rigid motion: that belongs to the body.
      let sd = 0, sdu = 0, suu = 0;
      for (let k = 0; k < NK; k++) {
        d[k] += v[k] * dt;
        const u = k / (NK - 1) - 0.5;
        sd += d[k]; sdu += d[k] * u; suu += u * u;
      }
      const a0 = sd / NK, a1 = sdu / suu;
      const lim = L * 0.14;
      for (let k = 0; k < NK; k++) {
        const u = k / (NK - 1) - 0.5;
        d[k] = clamp(d[k] - a0 - a1 * u, -lim, lim);
      }

      // Now and then it turns right over.
      e.nextFlip -= dt;
      if (e.nextFlip < 0) {
        e.nextFlip = rand(18, 45) / (p.roll || 1);
        e.flipFrom = e.flip; e.flipT = 0; e.flipDur = rand(2.5, 4.5);
        e.flipTo = e.flip + (Math.random() < 0.5 ? -1 : 1) * Math.PI;
      }
      if (e.flipT < 1) {
        e.flipT = Math.min(1, e.flipT + dt / e.flipDur);
        const qq = e.flipT * e.flipT * (3 - 2 * e.flipT);
        e.flip = e.flipFrom + (e.flipTo - e.flipFrom) * qq;
      }

      const m = e.size * 0.8 + 20;
      if (e.y > w.h + m) {
        e.y = -m;
        e.x = rand(0.05, 0.95) * w.w;
        e.vx = 0; e.vy = e.vy0;
      } else if (e.y < -m * 2.5) {
        e.y = w.h + m;
      }
      if (e.x < -m) e.x += w.w + m * 2;
      else if (e.x > w.w + m) e.x -= w.w + m * 2;
    },

    onImpulse(e, x, y, w) {
      NT.Air.of(w).burst(x, y, w);
    },
  };
})(window.NT);
