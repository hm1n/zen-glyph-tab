/* Speck: the air's own light.
 *
 * kind 'speck': a single tiny glyph, a mote of dust catching light. Its
 * brightness picks the glyph (. , : ;), it twinkles at its own rate, the
 * brightest near ones spill a faint halo, and when the air throws it fast
 * it leaves a short trail.
 *
 * kind 'bokeh': an out-of-focus point of light, a soft disc of faint
 * glyphs a little brighter at its rim, the way a lens draws light it is
 * not focused on. Discs sit behind the feathers.
 *
 * Both show more where the air is dense with them (e.dens from float). */
(function (NT) {
  'use strict';
  const { lin, rand, range, smooth, hash2 } = NT.math;
  const SPECK = { ramp: ' ..,:;', sat: 1.1, overrideMin: 2, emissive: true, dither: 'hash' };
  const DISC = { ramp: ' ..,:', sat: 1.25, overrideMin: 2, emissive: true, dither: 'hash' };

  NT.sprites.speck = {
    init(e) {
      const v = e.variant || {};
      e.color = lin(v.color || e.params.color || '#dfe4ff');
      e.kind = e.params.kind || 'speck';
      e.bri = range(e.params.bright, [0.4, 1]);
      e.twF = rand(0.3, 1.6);
      e.twP = rand(0, 6.283);
      e.hs = (Math.random() * 1e4) | 0;
    },

    draw(P, e, w) {
      const g = P.g, c = e.color;
      const dens = e.dens == null ? 1 : e.dens;
      const A = e.light * (0.6 + 0.4 * dens);
      if (A < 0.02) return;
      const z = e.z;
      if (e.kind === 'bokeh') {
        const mid = P.mat('speck.disc', DISC);
        const R = e.size * 0.5;
        const breathe = 0.85 + 0.15 * Math.sin(w.t * e.twF * 0.5 + e.twP);
        const I0 = e.bri * A * breathe * (1 - z * 0.45);
        const zd = 900 + z * 90;
        // Too small to show a disc: one soft ring glyph.
        if (R < g.cwCss * 1.4) {
          const k = I0 * 1.4;
          P.point(e.x, e.y, mid, z, 1, c[0] * k, c[1] * k, c[2] * k, 111);
          return;
        }
        if (!P.box(e.x - R, e.y - R, e.x + R, e.y + R)) return;
        const cc = g.col(e.x), cr = g.row(e.y);
        for (let row = P.r0; row <= P.r1; row++) {
          const dy = g.rowY[row] - e.y;
          for (let col = P.c0; col <= P.c1; col++) {
            const dx = g.colX[col] - e.x;
            const q = Math.sqrt(dx * dx + dy * dy) / R;
            if (q >= 1) continue;
            // Brighter at the rim, sparse inside so it reads as light, not
            // a filled plate; the pattern travels with the disc.
            const h = hash2(col - cc + e.hs, row - cr);
            const rim = smooth((q - 0.68) / 0.24) * (1 - smooth((q - 0.9) / 0.1));
            if (rim < 0.3 && h < 0.55) continue;
            const I = I0 * (0.45 + 0.75 * rim) * (0.8 + 0.4 * h);
            P.flat(row * g.C + col, zd, mid, c[0] * I, c[1] * I, c[2] * I, 0, z, 1);
          }
        }
        return;
      }
      const mid = P.mat('speck.dot', SPECK);
      const tw = 0.55 + 0.45 * Math.sin(w.t * e.twF + e.twP);
      const I = e.bri * A * tw * (1 - z * 0.55) * (1 + Math.min(1, e.stir * 0.004));
      P.point(e.x, e.y, mid, z, 1, c[0] * I, c[1] * I, c[2] * I, 0);
      // Thrown by a gust: a short fading trail behind it.
      const sp = Math.hypot(e.vx, e.vy);
      if (sp > 70) {
        const n = Math.min(3, Math.floor(sp / 70));
        for (let i = 1; i <= n; i++) {
          const k = I * (1 - i / (n + 1)) * 0.6;
          P.point(e.x - e.vx * 0.022 * i, e.y - e.vy * 0.022 * i, mid, z + 0.001, 1, c[0] * k, c[1] * k, c[2] * k, 0);
        }
      }
      if (e.bri > 0.85 && z < 0.35) {
        const gk = I * 0.05;
        P.glow(e.x, e.y, c[0] * gk, c[1] * gk, c[2] * gk);
      }
    },
  };
})(window.NT);
