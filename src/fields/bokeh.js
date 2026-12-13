/* Bokeh: a few large, out-of-focus discs drifting far behind the scene,
 * brighter at their rims like real lens blur. Adds depth without detail. */
(function (NT) {
  'use strict';
  const { lin, hash2, smooth } = NT.math;

  NT.fields.bokeh = {
    name: 'bokeh',
    every: 2,
    material: { ramp: ' .,:o', sat: 1.3, overrideMin: 0, dither: 'hash' },
    prepare(w, p) {
      const n = p.count || 7;
      if (!this.d || this.d.length !== n || this.p !== p) {
        this.p = p;
        this.d = [];
        const cols = (p.colors || ['#2b4f9e']).map(lin);
        for (let i = 0; i < n; i++) {
          this.d.push({
            fx: hash2(i, 1), fy: hash2(i, 2), vx: (hash2(i, 3) - 0.5) * 0.012, vy: (hash2(i, 4) - 0.6) * 0.008,
            r: 50 + hash2(i, 5) * 80, c: cols[i % cols.length], k: 0.5 + hash2(i, 6) * 0.5,
          });
        }
      }
      const W = w.w, H = w.h, t = w.t;
      for (const d of this.d) {
        d.x = (((d.fx + d.vx * t) % 1) + 1) % 1 * (W + 200) - 100;
        d.y = (((d.fy + d.vy * t) % 1) + 1) % 1 * (H + 200) - 100;
        d.R = d.r * w.scale;
      }
      this.I = p.intensity || 0.035;
    },
    sample(x, y, col, row, w, p, o) {
      let r = 0, g = 0, b = 0;
      for (const d of this.d) {
        const dx = x - d.x, dy = y - d.y;
        const q = (dx * dx + dy * dy) / (d.R * d.R);
        if (q >= 1) continue;
        const I = (0.35 + 0.65 * smooth((Math.sqrt(q) - 0.7) / 0.3)) * d.k * this.I;
        r += d.c[0] * I; g += d.c[1] * I; b += d.c[2] * I;
      }
      o[0] = r; o[1] = g; o[2] = b;
      o[4] = 0.9;
    },
  };
})(window.NT);
