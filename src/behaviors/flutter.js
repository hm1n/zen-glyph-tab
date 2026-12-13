/* Flutter: erratic flapping flight. Each downstroke lifts, so the path is a
 * soft zigzag; occasional glides hold the wings open. Curious about a still
 * pointer, wary of a fast one. */
(function (NT) {
  'use strict';
  const { rand, range, clamp, damp, angleDiff, wobble } = NT.math;
  const { avoid, wrap } = NT.steer;

  NT.behaviors.flutter = {
    init(e, w) {
      const p = e.params;
      e.heading = rand(0, Math.PI * 2);
      e.base = range(p.speed, [38, 62]) * w.scale * e.depthK;
      e.speed = e.base;
      e.flap = rand(0, Math.PI * 2);
      e.flapRate = range(p.flapRate, [2.2, 3.2]);
      e.open = 1;
      e.glide = 0;
      e.nextGlide = rand(2, 7);
      e.turnNoise = wobble();
      e.scatter = 0;
    },

    update(e, dt, w) {
      const t = w.t * 0.55 + e.seed * 61;
      let turn = e.turnNoise(t) * 1.9;

      const a = avoid(e, w, e.size * 2.2, 0.9);
      const ptr = w.pointer;
      const ptrSpeed = Math.hypot(ptr.vx, ptr.vy);
      if (a.m > 0.002) {
        const away = Math.atan2(a.y, a.x);
        if (a.pointer > 0 && ptrSpeed < 140) {
          // Curious: orbit a resting pointer instead of fleeing it.
          turn += angleDiff(e.heading, away + Math.PI / 2) * a.pointer * 2;
        } else {
          turn += angleDiff(e.heading, away) * a.m * 3;
        }
      }
      e.heading += clamp(turn, -3.2, 3.2) * dt;

      e.nextGlide -= dt;
      if (e.nextGlide <= 0 && e.glide <= 0) {
        e.glide = rand(0.6, 1.4);
        e.nextGlide = rand(3, 9);
      }
      const gliding = e.glide > 0;
      if (gliding) e.glide -= dt;

      e.scatter = Math.max(0, e.scatter - dt * 0.8);
      const rate = e.flapRate * (1 + e.scatter * 1.5);
      if (gliding) {
        // Settle to the nearest open pose and hold it.
        e.open = damp(e.open, 0.95, 6, dt);
      } else {
        e.flap += dt * Math.PI * 2 * rate;
        // Quick downstroke, slower recovery: wings spend more time open.
        const c = 0.5 + 0.5 * Math.cos(e.flap);
        e.open = 0.2 + 0.8 * Math.sqrt(c);
      }

      const target = e.base * (gliding ? 0.8 : 1) * (1 + e.scatter * 1.6);
      e.speed = damp(e.speed, target, 2, dt);
      const lift = gliding ? 6 * w.scale : Math.sin(e.flap) * e.speed * 0.45;
      e.x += Math.cos(e.heading) * e.speed * dt;
      e.y += Math.sin(e.heading) * e.speed * dt + lift * dt;

      if (e.cSpark && Math.random() < dt * (e.params.sparkRate || 0.5)) {
        w.particles.emit(e.x, e.y, rand(-4, 4), rand(4, 12), rand(1.2, 2.4), e.z, e.cSpark, 0.5, 0.3);
      }
      wrap(e, w, e.size * 1.2);
    },

    onImpulse(e, x, y, w) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < 300 * w.scale) {
        e.heading = Math.atan2(e.y - y, e.x - x) + rand(-0.5, 0.5);
        e.scatter = 1 - d / (300 * w.scale);
        e.glide = 0;
      }
    },
  };
})(window.NT);
