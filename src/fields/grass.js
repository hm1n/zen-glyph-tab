/* Grass: a swaying silhouette along the bottom edge, drawn with slope glyphs
 * like the forest ridge in the ASCII engine, under a thin sky of stars.
 * It is a lit surface, so nearby glows spill onto it. */
(function (NT) {
  'use strict';
  const { vnoise2, hash2, lin } = NT.math;

  NT.fields.grass = {
    name: 'grass',
    every: 2,
    material: { ramp: ' .,:;|', sat: 1.3, overrideMin: 0.05, field: false, dither: 'hash' },
    prepare(w, p, g) {
      const C = g.C, t = w.t;
      if (!this.top || this.top.length !== C) { this.top = new Float32Array(C); this.sway = new Float32Array(C); }
      const H = w.h, base = (p.height || 90) * w.scale;
      for (let c = 0; c < C; c++) {
        const x = g.colX[c];
        let h = base * (0.35 + 0.65 * vnoise2(x * 0.006, 1.3));
        const blade = hash2(c, 77);
        if (blade > 0.7) h *= 1 + (blade - 0.7) * 2.2;
        this.top[c] = H - h;
        this.sway[c] = Math.sin(t * 0.9 + x * 0.012) * 0.6 + (vnoise2(x * 0.02, t * 0.3) - 0.5);
      }
      this.c = lin(p.color || '#1a3a24');
      this.s = lin(p.star || '#9fb0d8');
      this.t = t;
      this.chH = g.chCss;
    },
    sample(x, y, col, row, w, p, o) {
      const top = this.top[col];
      if (y >= top) {
        const d = (y - top) / Math.max(1, w.h - top);
        const I = 0.03 * (1 - d * 0.75);
        o[0] = this.c[0] * I * 6; o[1] = this.c[1] * I * 6; o[2] = this.c[2] * I * 6;
        if (y - top < this.chH * 1.2) {
          const s = this.sway[col];
          o[3] = s > 0.25 ? 47 : s < -0.25 ? 92 : 124;
        } else {
          o[3] = hash2(col, row) < 0.5 ? 124 : 59;
        }
        o[4] = 0.95;
        return;
      }
      // A sparse sky of faint stars above.
      const hv = hash2(col * 31, row * 17);
      if (hv > 0.994 && y < w.h * 0.7) {
        const I = 0.03 * (0.6 + 0.4 * Math.sin(this.t * (1 + hv * 3) + hv * 50));
        o[0] = this.s[0] * I; o[1] = this.s[1] * I; o[2] = this.s[2] * I;
        o[3] = 46;
        o[4] = 0.7;
      }
    },
  };
})(window.NT);
