/* Mote: one twinkling glyph. Dust, plankton, pollen, snow. Bigger and nearer
 * motes climb the ramp from '.' towards '*'. */
(function (NT) {
  'use strict';
  const { rand, lin, TAU } = NT.math;
  const MOTE = { ramp: '.,:+*', sat: 1.2, overrideMin: 0 };

  NT.sprites.mote = {
    init(e) {
      e.color = lin((e.variant && e.variant.color) || e.params.color || '#ffffff');
      e.mAlpha = e.params.alpha == null ? 0.5 : e.params.alpha;
      e.twF = rand(0.4, 1.4);
      e.twP = rand(0, TAU);
    },

    draw(P, e, w) {
      const mid = P.mat('mote', MOTE);
      const k = e.mAlpha * e.light * (0.6 + 0.4 * Math.sin(w.t * e.twF + e.twP)) * (e.size / 6);
      P.point(e.x, e.y, mid, e.z, 1, e.color[0] * k, e.color[1] * k, e.color[2] * k, 0);
    },
  };
})(window.NT);
