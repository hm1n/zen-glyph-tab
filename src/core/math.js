(function (NT) {
  'use strict';
  const TAU = Math.PI * 2;
  const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const range = (r, fallback) => {
    if (r === undefined) r = fallback;
    return Array.isArray(r) ? rand(r[0], r[1]) : r;
  };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  };
  /* Frame-rate independent exponential approach. */
  const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
  const angleDiff = (from, to) => {
    let d = (to - from) % TAU;
    if (d > Math.PI) d -= TAU;
    else if (d < -Math.PI) d += TAU;
    return d;
  };
  const dampAngle = (a, b, rate, dt) => a + angleDiff(a, b) * (1 - Math.exp(-rate * dt));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  /* Weighted pick: items may carry a numeric `w`. */
  function pickWeighted(list) {
    let total = 0;
    for (const it of list) total += it.w == null ? 1 : it.w;
    let r = Math.random() * total;
    for (const it of list) {
      r -= it.w == null ? 1 : it.w;
      if (r <= 0) return it;
    }
    return list[list.length - 1];
  }

  /* Smooth, non-repeating 1D signal in roughly [-1, 1].
   * Three incommensurate sines: cheap and organic enough for steering. */
  function wobble() {
    const p1 = rand(0, TAU), p2 = rand(0, TAU), p3 = rand(0, TAU);
    const f = rand(0.8, 1.25);
    return (t) =>
      Math.sin(t * f + p1) * 0.55 +
      Math.sin(t * f * 2.137 + p2) * 0.3 +
      Math.sin(t * f * 4.373 + p3) * 0.15;
  }

  function hexToRgb(hex) {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgbStr = (c) => 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')';

  NT.math = {
    TAU, rand, randInt, range, clamp, lerp, smooth, damp, angleDiff, dampAngle,
    pick, pickWeighted, wobble, hexToRgb, rgbStr,
  };
})(window.NT);

/* Noise, tone and colour helpers ported from the ASCII render engine. */
(function (NT) {
  'use strict';
  const M = NT.math;

  function hash2(x, y) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function vnoise2(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a + (a - b + d - c) * u) * v;
  }

  /* ACES filmic curve plus display gamma. */
  function aces(x) {
    const v = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
    return Math.pow(M.clamp(v, 0, 1), 1 / 2.2);
  }

  /* sRGB hex to linear light, so lighting maths happens in linear space. */
  const linCache = new Map();
  function lin(hex) {
    let c = linCache.get(hex);
    if (!c) {
      c = M.hexToRgb(hex).map((v) => Math.pow(v / 255, 2.2));
      linCache.set(hex, c);
    }
    return c;
  }

  /* Glyph for a direction in cell units (x right, y up): - / | \ */
  function dirChar(dx, dy) {
    let t = Math.atan2(dy, dx);
    if (t < 0) t += Math.PI;
    const deg = (t * 180) / Math.PI;
    if (deg < 22.5 || deg >= 157.5) return 45;
    if (deg < 67.5) return 47;
    if (deg < 112.5) return 124;
    return 92;
  }

  Object.assign(M, { hash2, vnoise2, aces, lin, dirChar });
})(window.NT);
