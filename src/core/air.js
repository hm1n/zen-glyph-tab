/* Air: a light, local wind field that things carried by the air can sample.
 *
 * The pointer does not push anything directly. As it moves it leaves puffs
 * of moving air along its path; each puff carries some of the pointer's
 * velocity, spreads and slows, and curls into a swirl on either side of the
 * path. A click is a burst of air outwards. Underneath it all runs a gentle
 * divergence-free turbulence that grows wherever the air has been stirred,
 * so nothing moves in the same way twice. Created on demand per world. */
(function (NT) {
  'use strict';
  const { vnoise2 } = NT.math;
  const MAX = 48;

  class Air {
    static of(world) {
      return world.air || (world.air = new Air());
    }

    constructor() {
      this.puffs = [];
      this.stamp = -1;
      this.lx = null;
      this.ly = 0;
      this.lastBurst = null;
    }

    /* Advance once per frame; safe to call from every entity. */
    step(w, dt) {
      if (this.stamp === w.clock) return;
      this.stamp = w.clock;
      const s = w.scale, p = w.pointer;
      if (p.active) {
        const sp = Math.hypot(p.vx, p.vy);
        if (this.lx == null) { this.lx = p.x; this.ly = p.y; }
        const d = Math.hypot(p.x - this.lx, p.y - this.ly);
        if (d > 9 * s && sp > 20) {
          this.lx = p.x; this.ly = p.y;
          this.add({
            x: p.x, y: p.y, vx: p.vx * 0.45, vy: p.vy * 0.45,
            r: (46 + Math.min(sp, 2500) * 0.035) * s, life: 1.5 + Math.min(sp, 2000) / 2000, age: 0, burst: 0,
          });
        }
      } else this.lx = null;
      for (let i = this.puffs.length - 1; i >= 0; i--) {
        const f = this.puffs[i];
        f.age += dt;
        if (f.age > f.life) { this.puffs.splice(i, 1); continue; }
        const k = Math.exp(-2 * dt);
        f.x += f.vx * 0.35 * dt;
        f.y += f.vy * 0.35 * dt;
        f.vx *= k; f.vy *= k;
        f.r += (f.burst ? 150 : 26) * s * dt;
      }
    }

    add(f) {
      if (this.puffs.length >= MAX) this.puffs.shift();
      this.puffs.push(f);
    }

    burst(x, y, w) {
      const b = this.lastBurst;
      if (b && b.x === x && b.y === y && b.t === w.clock) return;
      this.lastBurst = { x, y, t: w.clock };
      this.add({ x, y, vx: 0, vy: -40 * w.scale, r: 90 * w.scale, life: 2, age: 0, burst: 240 * w.scale });
    }

    /* Air velocity (px/s) at a point into out.x/out.y; out.e is how stirred
     * the air is there. */
    sample(x, y, t, out, scale) {
      let ax = 0, ay = 0, en = 0;
      const P = this.puffs;
      for (let i = 0; i < P.length; i++) {
        const f = P[i];
        const dx = x - f.x, dy = y - f.y, R = f.r;
        const d2 = dx * dx + dy * dy;
        if (d2 > 6 * R * R) continue;
        const life = 1 - f.age / f.life;
        const g = Math.exp(-d2 / (R * R)) * life * life * Math.min(1, f.age * 12 + 0.2);
        const d = Math.sqrt(d2) + 1e-3;
        if (f.burst) {
          const v = f.burst * (d / R) * 1.6 * g;
          ax += (dx / d) * v; ay += (dy / d) * v + f.vy * g;
          en += v;
          continue;
        }
        const sp = Math.hypot(f.vx, f.vy);
        ax += f.vx * g; ay += f.vy * g;
        // Air rolls off either side of the path in a pair of swirls.
        const side = f.vx * dy - f.vy * dx >= 0 ? 1 : -1;
        const sw = sp * 0.45 * g * Math.min(1, d / (R * 0.5)) * side;
        ax += (dy / d) * sw; ay -= (dx / d) * sw;
        // Stirring is fresh air only: it fades well before the puff does.
        en += sp * g * Math.exp(-f.age * 2.5);
      }
      // Turbulence: always faintly there, stronger where the air was stirred.
      const s = scale || 1;
      const amp = 7 * s + Math.min(en, 500) * 0.25;
      const fq = 0.011 / s, h = 0.35;
      const nx = x * fq + t * 0.23, ny = y * fq - t * 0.17 + 31.7;
      const dpy = vnoise2(nx, ny + h) - vnoise2(nx, ny - h);
      const dpx = vnoise2(nx + h, ny) - vnoise2(nx - h, ny);
      ax += (dpy / (2 * h)) * amp;
      ay -= (dpx / (2 * h)) * amp;
      out.x = ax; out.y = ay; out.e = en;
      return out;
    }
  }

  NT.Air = Air;
})(window.NT);
