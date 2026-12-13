/* Shared steering helpers used by behaviors: soft avoidance of UI panels and
 * the pointer, and toroidal wrapping just outside the viewport. */
(function (NT) {
  'use strict';
  const { clamp } = NT.math;
  const out = { x: 0, y: 0, m: 0, pointer: 0 };
  const shift = { dx: 0, dy: 0 };

  NT.steer = {
    /* Returns a reused object {x, y, m, pointer}: a push direction, its
     * magnitude (0..1) and how much of it came from the pointer. */
    avoid(e, world, reach, pointerScale) {
      let fx = 0, fy = 0, pw = 0;
      const near = 1 - e.z * 0.6;
      const obs = world.obstacles;
      for (let i = 0; i < obs.length; i++) {
        const r = obs[i];
        const cx = clamp(e.x, r.x, r.x + r.w);
        const cy = clamp(e.y, r.y, r.y + r.h);
        let dx = e.x - cx, dy = e.y - cy;
        let d = Math.hypot(dx, dy);
        const rk = r.k == null ? 1 : r.k;
        if (d === 0) {
          dx = e.x - (r.x + r.w / 2);
          dy = (e.y - (r.y + r.h / 2)) * 2;
          d = Math.hypot(dx, dy) || 1;
          fx += (dx / d) * 0.8 * rk;
          fy += (dy / d) * 0.8 * rk;
        } else if (d < reach) {
          const k = 1 - d / reach;
          fx += (dx / d) * k * k * rk;
          fy += (dy / d) * k * k * rk;
        }
      }
      fx *= near * 0.7;
      fy *= near * 0.7;

      const p = world.pointer;
      if (p.active) {
        const R = world.pointerRadius * (pointerScale == null ? 1 : pointerScale);
        const dx = e.x - p.x, dy = e.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < R && d > 0.001) {
          let k = 1 - d / R;
          k *= k;
          fx += (dx / d) * k * 1.6;
          fy += (dy / d) * k * 1.6;
          pw = k;
        }
      }
      out.x = fx;
      out.y = fy;
      out.m = Math.min(1, Math.hypot(fx, fy));
      out.pointer = pw;
      return out;
    },

    /* Wraps the entity around the viewport with a margin; returns the shift
     * applied (so behaviors can move attached geometry along) or null. */
    wrap(e, world, margin) {
      if (e.visitor) {
        // Visitors never wrap: once they have been in view and swim out, they are gone.
        const inView = e.x > 0 && e.x < world.w && e.y > 0 && e.y < world.h;
        if (inView) e.inside = true;
        else if (e.inside && e.age > 3 &&
          (e.x < -margin || e.x > world.w + margin || e.y < -margin || e.y > world.h + margin)) e.gone = true;
        return null;
      }
      let dx = 0, dy = 0;
      const W = world.w + margin * 2, H = world.h + margin * 2;
      if (e.x < -margin) dx = W;
      else if (e.x > world.w + margin) dx = -W;
      if (e.y < -margin) dy = H;
      else if (e.y > world.h + margin) dy = -H;
      if (!dx && !dy) return null;
      e.x += dx;
      e.y += dy;
      shift.dx = dx;
      shift.dy = dy;
      return shift;
    },

    shiftPoints(pts, s) {
      for (let i = 0; i < pts.length; i++) {
        pts[i].x += s.dx;
        pts[i].y += s.dy;
      }
    },
  };
})(window.NT);
