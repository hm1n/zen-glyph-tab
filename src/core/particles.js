/* Fixed-size particle pool. No allocation after construction, so long
 * sessions do not churn the garbage collector. Particles are drawn as small
 * emissive glyphs through the painter. */
(function (NT) {
  'use strict';
  const { lin } = NT.math;

  class ParticlePool {
    constructor(max) {
      this.max = max;
      this.n = 0;
      this.items = [];
      for (let i = 0; i < max; i++) {
        this.items.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, z: 0, c: null, drag: 1, k: 1 });
      }
    }

    /* color: hex; k: brightness. */
    emit(x, y, vx, vy, life, z, color, drag, k) {
      if (this.n >= this.max) return;
      const p = this.items[this.n++];
      p.x = x; p.y = y; p.vx = vx; p.vy = vy;
      p.life = p.max = life;
      p.z = z || 0;
      p.c = lin(color);
      p.drag = drag == null ? 1 : drag;
      p.k = k == null ? 1 : k;
    }

    update(dt) {
      const items = this.items;
      for (let i = 0; i < this.n; i++) {
        const p = items[i];
        p.life -= dt;
        if (p.life <= 0) {
          items[i] = items[this.n - 1];
          items[this.n - 1] = p;
          this.n--;
          i--;
          continue;
        }
        const f = Math.exp(-p.drag * dt);
        p.vx *= f;
        p.vy *= f;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }

    draw(P, alpha) {
      const mid = P.mat('spark', { ramp: '.,:+*', sat: 1.4, overrideMin: 0, emissive: true });
      const items = this.items;
      for (let i = 0; i < this.n; i++) {
        const p = items[i];
        const t = p.life / p.max;
        const k = Math.sin(Math.PI * Math.min(1, t * 1.2)) * p.k * alpha;
        P.point(p.x, p.y, mid, p.z + 0.001, 1, p.c[0] * k, p.c[1] * k, p.c[2] * k, 0);
      }
    }

    clear() {
      this.n = 0;
    }
  }

  NT.ParticlePool = ParticlePool;
})(window.NT);
