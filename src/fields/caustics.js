/* Caustics: the shifting light net on a pond floor. Two drifting noise
 * layers; where they meet, a thin bright line. Creatures cast shadows on it. */
(function (NT) {
  'use strict';
  const { vnoise2, hash2, lin } = NT.math;

  NT.fields.caustics = {
    name: 'caustics',
    every: 2,
    material: { ramp: ' .,-~:', sat: 1.3, overrideMin: 0, dither: 'hash' },
    prepare(w, p) {
      this.t = w.t * (p.speed || 0.07);
      this.c = lin(p.color || '#5fb4c8');
      this.s = p.scale || 0.0065;
      this.I = p.intensity || 0.05;
    },
    sample(x, y, col, row, w, p, o) {
      const t = this.t, s = this.s;
      // Domain-warped layers, so the net has no visible lattice.
      const wx = vnoise2(x * s * 0.35 + 4.2, y * s * 0.35 - t * 0.3) * 2.2;
      const wy = vnoise2(x * s * 0.35 - 7.1 + t * 0.2, y * s * 0.35 + 1.3) * 2.2;
      const a = vnoise2(x * s + wx + t, y * s * 1.2 + wy - t * 0.7);
      const b = vnoise2(x * s * 1.6 - wy - t * 0.8 + 9.1, y * s * 1.7 + wx + t * 0.5 + 3.7);
      const hv = hash2(col, row);
      let c = 1 - Math.abs(a - b) * 7;
      let I = hv < 0.05 ? 0.005 : 0;
      // Thin, broken lines: drop a share of cells so the net shimmers.
      if (c > 0 && hv > 0.22) {
        c *= c;
        I += c * this.I;
        if (c > 0.75) o[3] = 126;
      }
      o[0] = this.c[0] * I; o[1] = this.c[1] * I; o[2] = this.c[2] * I;
      o[4] = 0.85;
    },
  };
})(window.NT);
