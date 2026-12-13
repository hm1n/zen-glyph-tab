/* Swim: a steering agent with a rope-like spine. Wandering heading noise,
 * occasional bursts, startle on pointer, gathering at lures. The spine follows
 * the head, so bodies bend through turns instead of rotating rigidly. */
(function (NT) {
  'use strict';
  const { rand, range, clamp, damp, angleDiff, wobble, smooth } = NT.math;
  const { avoid, wrap, shiftPoints } = NT.steer;

  NT.behaviors.swim = {
    init(e, w) {
      const p = e.params;
      e.heading = rand(0, Math.PI * 2);
      e.base = range(p.speed, [30, 48]) * w.scale * e.depthK;
      e.speed = e.base * rand(0.6, 1);
      e.turnNoise = wobble();
      e.speedNoise = wobble();
      e.noiseRate = rand(0.12, 0.22);
      e.phase = rand(0, Math.PI * 2);
      e.burst = 0;
      e.nextBurst = rand(3, 12);
      const n = p.segments || 10;
      e.seg = (e.size / n) * 0.95;
      e.spine = [];
      for (let i = 0; i < n; i++) {
        e.spine.push({
          x: e.x - Math.cos(e.heading) * e.seg * i,
          y: e.y - Math.sin(e.heading) * e.seg * i,
        });
      }
    },

    update(e, dt, w) {
      const p = e.params;
      const t = w.t * e.noiseRate + e.seed * 97;
      let turn = e.turnNoise(t) * (p.turn || 0.9);
      let speedK = 0.8 + 0.3 * e.speedNoise(t * 0.7);

      const a = avoid(e, w, e.size * 1.5);
      if (a.m > 0.002) {
        const away = Math.atan2(a.y, a.x);
        turn += angleDiff(e.heading, away) * a.m * 3;
        if (a.pointer > 0.25 && e.burst < 0.3) e.burst = 1;
      }

      const lure = w.nearestLure(e.x, e.y, 520 * w.scale);
      if (lure) {
        const s = 1 - lure.age / lure.life;
        const d = Math.hypot(lure.x - e.x, lure.y - e.y);
        const to = Math.atan2(lure.y - e.y, lure.x - e.x);
        // Approach, then circle lazily once close.
        const aim = d < e.size * 0.9 ? to + Math.PI / 2 : to;
        turn += angleDiff(e.heading, aim) * 1.6 * s;
        speedK += 0.35 * s;
      }

      e.heading += clamp(turn, -2.6, 2.6) * dt;

      e.nextBurst -= dt;
      if (e.nextBurst <= 0) {
        e.burst = Math.max(e.burst, rand(0.5, 0.9));
        e.nextBurst = rand(6, 16);
      }
      e.burst = Math.max(0, e.burst - dt * 0.6);
      speedK += smooth(e.burst) * 1.7;

      e.speed = damp(e.speed, e.base * speedK, 1.6, dt);
      e.x += Math.cos(e.heading) * e.speed * dt;
      e.y += Math.sin(e.heading) * e.speed * dt;
      // Tail beat follows effort: faster swimming, faster beat.
      e.phase += dt * (2.6 + 5 * (e.speed / e.base));

      const sp = e.spine;
      sp[0].x = e.x;
      sp[0].y = e.y;
      for (let i = 1; i < sp.length; i++) {
        const prev = sp[i - 1], cur = sp[i];
        const dx = cur.x - prev.x, dy = cur.y - prev.y;
        const d = Math.hypot(dx, dy) || 1;
        cur.x = prev.x + (dx / d) * e.seg;
        cur.y = prev.y + (dy / d) * e.seg;
      }

      const s = wrap(e, w, e.size * 1.3);
      if (s) shiftPoints(sp, s);
    },

    onImpulse(e, x, y) {
      if (Math.hypot(e.x - x, e.y - y) < 90) e.burst = 1;
    },
  };
})(window.NT);
