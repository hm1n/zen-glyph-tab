/* Crystal: a six-armed snowflake drawn as strokes of direction glyphs, with
 * side branches, turning in 3D (flip squashes it) and glinting as it turns. */
(function (NT) {
  'use strict';
  const { lin } = NT.math;
  const LINE = { ramp: '.,:;+', sat: 1.1, overrideMin: 0.06, emissive: true };

  NT.sprites.crystal = {
    init(e) {
      e.color = lin((e.variant && e.variant.color) || e.params.color || '#eef4ff');
      e.arms = e.params.arms || 6;
    },

    draw(P, e) {
      const mid = P.mat('crystal', LINE);
      const R = e.size * 0.5, z = e.z, A = e.light;
      const flip = e.flip == null ? 1 : e.flip;
      const sx = Math.max(0.2, Math.abs(flip));
      const glint = Math.pow(1 - Math.abs(flip), 6);
      const k = (0.35 + 0.25 * sx + glint * 0.9) * A;
      const c = e.color, r = c[0] * k, g = c[1] * k, b = c[2] * k;
      const ca = Math.cos(e.angle || 0), sa = Math.sin(e.angle || 0);
      const pt = (lx, ly) => {
        const x = lx * sx;
        return [e.x + x * ca - ly * sa, e.y + x * sa + ly * ca];
      };
      for (let i = 0; i < e.arms; i++) {
        const a = (i / e.arms) * Math.PI * 2;
        const dx = Math.cos(a), dy = Math.sin(a);
        const [x1, y1] = pt(dx * R, dy * R);
        P.line(e.x, e.y, x1, y1, mid, z, 1, r, g, b);
        for (const f of [0.55]) {
          const bl = R * 0.3;
          const [bx, by] = pt(dx * R * f, dy * R * f);
          for (const s of [-1, 1]) {
            const ba = a + s * 1.0;
            const [ex, ey] = pt(dx * R * f + Math.cos(ba) * bl, dy * R * f + Math.sin(ba) * bl);
            P.line(bx, by, ex, ey, mid, z, 1, r * 0.8, g * 0.8, b * 0.8);
          }
        }
      }
      if (glint > 0.05) P.glow(e.x, e.y, c[0] * glint * 0.25 * A, c[1] * glint * 0.25 * A, c[2] * glint * 0.25 * A);
    },
  };
})(window.NT);
