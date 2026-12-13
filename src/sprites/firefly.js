/* Firefly: an emissive core whose light feeds the glow pass, so its halo is
 * made of glyphs and it lights the grass it hovers over. */
(function (NT) {
  'use strict';
  const { lin } = NT.math;
  const CORE = { ramp: '.:+*o@', sat: 1.4, overrideMin: 0, emissive: true };

  NT.sprites.firefly = {
    init(e) {
      const v = e.variant || {};
      e.cGlow = lin(v.color || '#e6f56f');
      e.cCore = lin(v.core || '#fbffd9');
    },

    draw(P, e) {
      const g = e.glow, A = e.light * (1 - e.z * 0.35);
      const core = P.mat('firefly.core', CORE);
      const k = (0.04 + g * 1.6) * A;
      P.point(e.x, e.y, core, e.z, 1, e.cCore[0] * k, e.cCore[1] * k, e.cCore[2] * k, 0);
      const h = g * g * 0.55 * A * (e.size / 5);
      if (h > 0.003) P.glow(e.x, e.y, e.cGlow[0] * h, e.cGlow[1] * h, e.cGlow[2] * h);
    },
  };
})(window.NT);
