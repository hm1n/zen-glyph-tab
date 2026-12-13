/* Pulse: jet propulsion. The bell contracts quickly, thrusts along its axis,
 * then relaxes and coasts with drag and a slight sink. Tentacles are ropes
 * anchored to the bell rim that trail and sway. */
(function (NT) {
  'use strict';
  const { rand, range, lerp, smooth, dampAngle, angleDiff, wobble } = NT.math;
  const { avoid, wrap, shiftPoints } = NT.steer;

  function makeRope(e, u, count, seg, thick) {
    const pts = [];
    for (let j = 0; j < count; j++) pts.push({ x: e.x, y: e.y + j * seg });
    return { u, seg, thick, pts, phase: rand(0, Math.PI * 2) };
  }

  NT.behaviors.pulse = {
    init(e, w) {
      const p = e.params;
      e.vx = 0;
      e.vy = rand(-12, 0);
      e.angle = -Math.PI / 2 + rand(-0.4, 0.4);
      e.period = range(p.period, [2.6, 4]);
      e.pp = rand(0, 1);
      e.squeeze = 0;
      e.thrust = range(p.thrust, [60, 85]) * w.scale * e.depthK;
      e.noise = wobble();
      e.ropes = [];
      const n = p.tentacles || 6;
      const len = p.tentacleLength || 9;
      for (let i = 0; i < n; i++) {
        e.ropes.push(makeRope(e, lerp(-0.9, 0.9, i / (n - 1)), len + ((Math.random() * 4) | 0), e.size * 0.13, false));
      }
      e.ropes.push(makeRope(e, -0.16, 6, e.size * 0.13, true));
      e.ropes.push(makeRope(e, 0.16, 6, e.size * 0.13, true));
    },

    update(e, dt, w) {
      e.pp += dt / e.period;
      if (e.pp >= 1) e.pp -= 1;
      const ph = e.pp;
      e.squeeze = ph < 0.16 ? smooth(ph / 0.16) : ph < 0.6 ? 1 - smooth((ph - 0.16) / 0.44) : 0;
      const push = ph < 0.2 ? Math.sin((ph / 0.2) * Math.PI) : 0;

      const dirx = Math.cos(e.angle), diry = Math.sin(e.angle);
      e.vx += dirx * e.thrust * push * dt * 2.4;
      e.vy += diry * e.thrust * push * dt * 2.4;
      const f = Math.exp(-1.15 * dt);
      e.vx *= f;
      e.vy *= f;
      e.vy += 5 * w.scale * dt;

      let target = -Math.PI / 2 + e.noise(w.t * 0.07 + e.seed * 40) * 0.85;
      const a = avoid(e, w, e.size * 2, 1.3);
      if (a.m > 0.002) {
        target += angleDiff(target, Math.atan2(a.y, a.x)) * a.m * 0.9;
        e.vx += a.x * 34 * dt;
        e.vy += a.y * 34 * dt;
      }
      e.angle = dampAngle(e.angle, target, 0.8, dt);

      e.x += e.vx * dt;
      e.y += e.vy * dt;
      const s = wrap(e, w, e.size * 2.6);
      if (s) for (const r of e.ropes) shiftPoints(r.pts, s);

      // Rope update in the bell's local frame.
      const rot = e.angle + Math.PI / 2;
      const cr = Math.cos(rot), sr = Math.sin(rot);
      const bw = e.size * 0.58 * (1 - 0.18 * e.squeeze);
      const sag = 16 * w.scale;
      for (const r of e.ropes) {
        const pts = r.pts;
        const lx = r.u * bw, ly = -e.size * 0.02;
        pts[0].x = e.x + lx * cr - ly * sr;
        pts[0].y = e.y + lx * sr + ly * cr;
        const sway = (r.thick ? 6 : 11) * w.scale;
        for (let j = 1; j < pts.length; j++) {
          const pt = pts[j], prev = pts[j - 1];
          const wav = Math.sin(w.t * 1.3 + j * 0.55 + r.phase) * sway;
          pt.x += (-dirx * sag + -diry * wav) * dt;
          pt.y += (-diry * sag + dirx * wav) * dt;
          const dx = pt.x - prev.x, dy = pt.y - prev.y;
          const d = Math.hypot(dx, dy) || 1;
          pt.x = prev.x + (dx / d) * r.seg;
          pt.y = prev.y + (dy / d) * r.seg;
        }
      }

      const rate = e.params.sparkRate == null ? 1 : e.params.sparkRate;
      if (e.cGlow && Math.random() < dt * rate) {
        const r = e.ropes[(Math.random() * e.ropes.length) | 0];
        const tip = r.pts[r.pts.length - 1];
        w.particles.emit(tip.x, tip.y, rand(-5, 5), rand(-6, 3), rand(1.6, 3), e.z, e.cGlow, 0.7, 0.35);
      }
    },

    onImpulse(e, x, y, w) {
      const dx = e.x - x, dy = e.y - y;
      const d = Math.hypot(dx, dy);
      const R = 260 * w.scale;
      if (d < R && d > 0) {
        const k = 1 - d / R;
        e.vx += (dx / d) * 60 * k;
        e.vy += (dy / d) * 60 * k;
        e.pp = 0;
      }
    },
  };
})(window.NT);
