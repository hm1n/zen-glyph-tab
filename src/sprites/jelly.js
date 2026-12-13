/* Jellyfish: a glassy, breathing bell lit mostly from its rim and from an
 * inner glow, with tentacles drawn as strokes of direction glyphs and frilled
 * oral arms. Needs `ropes`, `angle`, `squeeze` from the pulse behavior. */
(function (NT) {
  'use strict';
  const { lin } = NT.math;

  const BELL = { ramp: ' .:-=+*#%@', sat: 1.45, spec: 0.7, gloss: 36, rim: 1.1, wrap: 0.5, overrideMin: 0.18 };
  const ARM = { ramp: '.,:;~=*', sat: 1.4, spec: 0.3, gloss: 16, rim: 0.7, wrap: 0.6 };
  const TENT = { ramp: '.,:;', sat: 1.4, overrideMin: 0.12, emissive: true };

  function bellShade(u, v, o, e) {
    // Keep the dome above a scalloped margin.
    const edge = 0.12 + 0.07 * Math.cos(u * 16 + e.frill);
    if (v > edge) return false;
    const q = u * u + v * v;
    const c = e.cBell, ci = e.cInner;
    // Inner organs: a brighter ring under the dome.
    const ring = Math.exp(-Math.pow((Math.hypot(u * 1.25, v + 0.42) - 0.38) / 0.12, 2));
    const t = Math.min(1, ring * 0.9 + (1 - q) * 0.25);
    o[0] = c[0] + (ci[0] - c[0]) * t;
    o[1] = c[1] + (ci[1] - c[1]) * t;
    o[2] = c[2] + (ci[2] - c[2]) * t;
    o[4] = (0.12 + ring * 0.5) * e.glowK;
    if (v > edge - 0.12) o[3] = 126; // '~' along the margin
  }

  function armShade(u, s, o, e) {
    const c = e.cInner;
    const k = 0.7 + 0.3 * Math.sin(u * 18 + e.frill * 2);
    o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k;
    o[4] = 0.15 * e.glowK;
    if (Math.abs(s) > 0.6) o[3] = 126;
  }

  NT.sprites.jelly = {
    init(e) {
      const v = e.variant || {};
      e.cBell = lin(v.bell || '#c75bb8');
      e.cInner = lin(v.inner || '#f2a9e4');
      e.cTent = lin(v.tentacle || v.bell || '#a8489c');
      e.cGlow = v.glow || v.inner || '#f6b8ec';
      e.cGlowL = lin(e.cGlow);
      e.frill = Math.random() * 6;
      e.glowK = 1;
      e.ax = new Float32Array(12); e.ay = new Float32Array(12); e.ar = new Float32Array(12);
    },

    draw(P, e) {
      const s = e.size, k = e.squeeze, z = e.z, A = e.light;
      e.glowK = 0.7 + 0.6 * k;
      const tent = P.mat('jelly.tent', TENT);
      const arm = P.mat('jelly.arm', ARM);
      const bell = P.mat('jelly.bell', BELL);

      // Tentacles: thin strokes fading towards the tips.
      const tc = e.cTent;
      for (const r of e.ropes) {
        if (r.thick) continue;
        const pts = r.pts, m = pts.length;
        for (let j = 0; j < m - 1; j++) {
          const f = (1 - j / m) * 0.3 + 0.03;
          P.line(pts[j].x, pts[j].y, pts[j + 1].x, pts[j + 1].y, tent, z + 0.004, A,
            tc[0] * f, tc[1] * f, tc[2] * f);
        }
      }
      // Oral arms: short frilled tubes.
      for (const r of e.ropes) {
        if (!r.thick) continue;
        const pts = r.pts, m = Math.min(pts.length, 12);
        for (let j = 0; j < m; j++) {
          e.ax[j] = pts[j].x; e.ay[j] = pts[j].y;
          e.ar[j] = s * 0.07 * (1 - j / m) + s * 0.015;
        }
        P.tube(e.ax, e.ay, e.ar, m, arm, z + 0.003, A, armShade, e);
      }

      const bw = s * 0.58 * (1 - 0.18 * k);
      const bh = s * 0.52 * (1 + 0.16 * k);
      // The ellipse is centred on the bell's base; only its upper half is kept.
      P.ellipse(e.x, e.y, bw, bh, e.angle + Math.PI / 2, bell, z, A, 0.9, bellShade, e);

      // Inner light: feeds the halo pass and spills onto nearby surfaces.
      const gl = e.cGlowL, I = (0.05 + 0.08 * k) * A * (1 - z * 0.5);
      const ux = Math.cos(e.angle), uy = Math.sin(e.angle);
      P.glow(e.x + ux * bh * 0.4, e.y + uy * bh * 0.4, gl[0] * I, gl[1] * I, gl[2] * I);
    },
  };
})(window.NT);
