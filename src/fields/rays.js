/* Rays: light shafts slanting down from a distant surface, fading with depth,
 * over a scatter of very faint particles. */
(function (NT) {
  'use strict';
  const { vnoise2, hash2, lin } = NT.math;

  NT.fields.rays = {
    name: 'rays',
    every: 3,
    material: { ramp: ' .,:', sat: 1.2, overrideMin: 0, dither: 'hash' },
    prepare(w, p) {
      this.t = w.t;
      this.c = lin(p.color || '#3b5bbf');
      this.I = p.intensity || 0.05;
      this.h = w.h || 1;
    },
    sample(x, y, col, row, w, p, o) {
      const depth = Math.max(0, 1 - y / (this.h * 1.1));
      const s = vnoise2((x + y * 0.42) * 0.0055 + this.t * 0.025, this.t * 0.03);
      let I = Math.pow(s, 4) * depth * depth * this.I * 2.2;
      if (hash2(col * 13, row * 7) < 0.025) I += 0.005 * (0.4 + depth);
      o[0] = this.c[0] * I; o[1] = this.c[1] * I; o[2] = this.c[2] * I;
      o[4] = 0.8;
    },
  };
})(window.NT);
