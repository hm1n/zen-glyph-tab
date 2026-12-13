/* Koi: a lit, round body along the swim spine with a travelling wave, organic
 * colour patches, translucent fins, and a shadow on the pond floor.
 * Needs a behavior that provides `spine`, `heading` and `phase`. */
(function (NT) {
  'use strict';
  const { lerp, lin, vnoise2, rand } = NT.math;
  const PROFILE = [0.72, 0.95, 1, 0.97, 0.88, 0.75, 0.6, 0.45, 0.32, 0.2];
  const profile = (u) => {
    const f = u * (PROFILE.length - 1);
    const i = Math.min(PROFILE.length - 2, Math.floor(f));
    return lerp(PROFILE[i], PROFILE[i + 1], f - i);
  };

  const BODY = { ramp: '.,:;=+*o%#@', sat: 1.35, spec: 0.55, gloss: 28, rim: 0.35, wrap: 0.3, overrideMin: 0.25 };
  const FIN = { ramp: '.,-~=', sat: 1.25, spec: 0.15, gloss: 12, rim: 0.6, wrap: 0.6, gain: 0.9 };

  function bodyShade(u, s, o, e) {
    // Patches: smooth noise over the body surface, thresholded.
    const n = vnoise2(u * 4.2 + e.pSeed, s * 1.4 + e.pSeed * 0.7);
    let c = e.cBase;
    if (e.cPatch && n > e.pThresh) c = e.cPatch;
    if (e.cPatch2 && n < 0.24) c = e.cPatch2;
    if (e.cCrown && u < 0.16 && Math.abs(s) < 0.65 && u > 0.04) c = e.cCrown;
    // The head is slightly darker and the tail thins into fin colour.
    const shade = u < 0.08 ? 0.8 : 1;
    o[0] = c[0] * shade; o[1] = c[1] * shade; o[2] = c[2] * shade;
    if (u < 0.12 && u > 0.06 && Math.abs(s) > 0.55 && Math.abs(s) < 0.95) {
      o[0] = o[1] = o[2] = 0.01; // eyes
      o[3] = 111; // 'o'
    }
  }

  function finShade(u, v, o, e) {
    const q = u * u + v * v;
    const c = e.cFin;
    const k = 0.55 + 0.45 * (1 - q);
    o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k;
    // Fin rays: thin radial streaks, every other one dimmer.
    if ((Math.floor((Math.atan2(v, u) + 4) * 4) & 1) === 0) o[5] = 0.75;
  }

  NT.sprites.koi = {
    init(e) {
      const v = e.variant || { base: '#e9e4dc' };
      e.cBase = lin(v.base);
      e.cPatch = v.patch ? lin(v.patch) : null;
      e.cPatch2 = v.patch2 ? lin(v.patch2) : null;
      e.cCrown = v.crown ? lin(v.crown) : null;
      e.cFin = lin(v.fin || v.base);
      e.pSeed = rand(0, 50);
      e.pThresh = v.coverage == null ? 0.55 : 1 - v.coverage;
      const n = e.spine.length;
      e.px = new Float32Array(n);
      e.py = new Float32Array(n);
      e.pr = new Float32Array(n);
    },

    draw(P, e) {
      const sp = e.spine, n = sp.length;
      const half = e.size * 0.17;
      const amp = e.size * 0.06;
      const { px, py, pr } = e;
      for (let i = 0; i < n; i++) {
        const a = i === 0 ? e.heading : Math.atan2(sp[i - 1].y - sp[i].y, sp[i - 1].x - sp[i].x);
        const u = i / (n - 1);
        const off = Math.sin(e.phase - i * 0.75) * amp * Math.pow(u, 1.2);
        px[i] = sp[i].x - Math.sin(a) * off;
        py[i] = sp[i].y + Math.cos(a) * off;
        pr[i] = half * profile(u);
      }
      const z = e.z, A = e.light;

      // Shadow on the pond floor, further offset for fish nearer the surface.
      const so = e.size * (0.12 + 0.12 * (1 - z));
      for (let i = 0; i < n; i += 2) P.shadow(px[i] + so, py[i] + so * 1.2, pr[i] * 2.2, pr[i] * 2.2, 0.75 * A);

      const fin = P.mat('koi.fin', FIN);
      const body = P.mat('koi.body', BODY);

      // Tail fin: two lobes that lag the body wave.
      const ta = Math.atan2(py[n - 1] - py[n - 2], px[n - 1] - px[n - 2]);
      const flap = Math.sin(e.phase - n * 0.75) * 0.4;
      const tl = e.size * 0.2;
      for (const side of [-1, 1]) {
        const ang = ta + flap + side * 0.42;
        P.ellipse(px[n - 1] + Math.cos(ang) * tl * 0.55, py[n - 1] + Math.sin(ang) * tl * 0.55,
          tl * 0.7, tl * 0.3, ang, fin, z + 0.002, A, 0.25, finShade, e);
      }
      // Pectoral fins paddle gently behind the head.
      const ha = Math.atan2(py[1] - py[3], px[1] - px[3]);
      const paddle = Math.sin(e.phase * 0.45) * 0.3;
      const fl = e.size * 0.15;
      for (const side of [-1, 1]) {
        const ang = ha + Math.PI + side * (1.05 + paddle);
        P.ellipse(px[2] + Math.cos(ang) * fl * 0.85, py[2] + Math.sin(ang) * fl * 0.85,
          fl * 0.75, fl * 0.34, ang, fin, z + 0.002, A, 0.25, finShade, e);
      }

      P.tube(px, py, pr, n, body, z, A, bodyShade, e);
    },
  };
})(window.NT);
