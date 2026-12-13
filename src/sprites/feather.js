/* Feather: a curved shaft (rachis) carrying two vanes of barbs.
 *
 * The vane is rasterised per cell. Every cell is mapped back onto the
 * feather's own plane, finds the barb that passes through it and is drawn as
 * that barb's direction glyph, so the vane reads as fibres, not a filled
 * shape. Barbs have their own length, brightness and wave; a few vanes split.
 * Near the quill the barbs turn to loose down that moves with the air.
 *
 * Rolling about the shaft squashes and mirrors the vane, and every fibre has
 * a slightly different normal, so the sheen breaks into glints that run
 * across the fibres as the feather turns. Seen from behind, light comes
 * through the vane: cooler and softer.
 *
 * Nothing here is a fixed image. The shaft bends and twists with the state
 * the waft behavior keeps, and every barb is a damped spring of its own:
 * it is swept by the air moving past it, flutters at its own rate, pulls a
 * little on its neighbours so motion travels along the vane, and bends
 * most towards its free end. */
(function (NT) {
  'use strict';
  const { lin, hash2, clamp, smooth, rand, randInt } = NT.math;
  const atmp = { x: 0, y: 0, e: 0 };

  const FIBRE = { ramp: ' ..,:;+', sat: 1.1, spec: 0.7, gloss: 18, rim: 0.4, wrap: 0.7, overrideMin: 0.2 };
  const DOWN = { ramp: ' .,:', sat: 1.05, spec: 0.3, gloss: 10, rim: 0.4, wrap: 0.7, overrideMin: 2 };
  const VEIL = { ramp: ' .', sat: 1.0, overrideMin: 2, emissive: true, dither: 'hash' };

  /* Glyph for a thread through a cell, from its direction in cell units
   * (x right, y down) and where it crosses the cell: shallow threads step
   * between - and _ so they read smoother than four directions allow. */
  function glyph(g, ci, X, Y, dx, dy) {
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (ay < ax * 0.42) {
      const fy = (Y * g.dpr - g.offY) / g.ch;
      const q = fy - Math.floor(fy);
      return q > 0.62 ? 95 : 45; // _ -
    }
    if (ax < ay * 0.42) return 124; // |
    return dx * dy > 0 ? 92 : 47; // \ /
  }

  /* A straight thread of light, glyph per cell. */
  function stroke(P, g, xa, ya, xb, yb, mid, zd, z, A, r, gg, b) {
    const dx = xb - xa, dy = yb - ya;
    const len = Math.hypot(dx, dy);
    const n = Math.max(1, Math.ceil(len / (Math.min(g.cwCss, g.chCss) * 0.4)));
    let last = -1;
    for (let i = 0; i <= n; i++) {
      const X = xa + (dx * i) / n, Y = ya + (dy * i) / n;
      const ci = g.index(X, Y);
      if (ci < 0 || ci === last) continue;
      last = ci;
      P.flat(ci, zd, mid, r, gg, b, glyph(g, ci, X, Y, dx / g.cwCss, dy / g.chCss), z, A);
    }
  }
  const SOFT = { ramp: ' ..,:;', sat: 1.05, spec: 0.3, gloss: 10, rim: 0.3, wrap: 0.7, overrideMin: 2 };
  const SHAFT = { ramp: '.,:;', sat: 1.0, overrideMin: 0.05, emissive: true };

  // Shapes, in units of the feather's length. width: barb length at the
  // widest point; asym: the narrow side of the vane; down: how far up the
  // shaft the barbs stay loose; theta: barb angle off the shaft.
  const TYPES = {
    plume: { width: [0.3, 0.4], asym: [0.78, 0.95], down: 0.32, downLen: 1.5, theta: 0.7, peak: 0.42, shaft: 1, bend: 0.32, curl: 1.4, splits: [1, 3] },
    quill: { width: [0.17, 0.22], asym: [0.5, 0.62], down: 0.14, downLen: 1.7, theta: 0.52, peak: 0.5, shaft: 1, bend: 0.22, curl: 1.8, splits: [1, 3] },
    down: { width: [0.42, 0.5], asym: [0.85, 1], down: 1, downLen: 1, theta: 0.95, peak: 0.4, shaft: 0.55, bend: 0.35, curl: 0.8, splits: [0, 0] },
  };

  function profile(e, u, side) {
    if (u < 0.05 || u > 1) return 0;
    const T = e.T;
    let w = 0.25 + 0.75 * smooth((u - 0.05) / 0.3);
    if (u > T.peak) {
      const q = (u - T.peak) / (1 - T.peak);
      w *= Math.pow(Math.max(0, 1 - q * q), 0.55);
    }
    return w * e.width * (side < 0 ? e.asym : 1);
  }

  function downness(e, u) {
    const d = e.T.down;
    if (d >= 1) return 1;
    return 1 - smooth((u - d * 0.5) / (d * 0.5));
  }

  /* Shaft displacement across its length (px) at u in 0..1, and its slope
   * per unit u: a Catmull-Rom curve through the behavior's spring chain. */
  function disp(d, u, out) {
    const n = d.length - 1;
    const x = clamp(u, 0, 1) * n;
    const i = Math.min(n - 1, x | 0), t = x - i;
    const p0 = d[Math.max(0, i - 1)], p1 = d[i], p2 = d[i + 1], p3 = d[Math.min(n, i + 2)];
    const t2 = t * t, t3 = t2 * t;
    out[0] = 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
    out[1] = 0.5 * ((p2 - p0) + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * t + 3 * (3 * p1 - p0 - 3 * p2 + p3) * t2) * n;
  }

  NT.sprites.feather = {
    init(e) {
      const v = e.variant || {};
      const T = (e.T = TYPES[v.type || e.params.type || 'plume']);
      e.color = lin(v.color || e.params.color || '#e8ecff');
      e.trans = lin(v.trans || e.params.trans || '#8a96ff');
      e.edgeC = lin(v.edge || e.params.edge || '#a9b2ff');
      e.shaftC = lin(v.shaft || '#f4f6ff');
      e.quillC = lin(v.quill || '#cfc6a0');
      e.width = rand(T.width[0], T.width[1]);
      e.asym = rand(T.asym[0], T.asym[1]);
      if (Math.random() < 0.5) e.asym = 1 / e.asym; // narrow side on either flank
      e.bend = rand(0.35, 1) * T.bend * (Math.random() < 0.5 ? -1 : 1);
      e.sbend = rand(-0.5, 0.5) * T.bend; // a hint of S curve
      e.cupK = rand(0.5, 1.1);
      e.spacing = rand(1.5, 1.8);
      e.hs = randInt(1, 9999);
      e.phase = [rand(0, 1), rand(0, 1)];
      e.splits = [[], []];
      for (let s = 0; s < 2; s++) {
        const n = randInt(T.splits[0], T.splits[1]);
        for (let i = 0; i < n; i++) e.splits[s].push({ u: rand(0.35, 0.9), v: rand(0.2, 0.6), w: rand(0.025, 0.06) });
      }
      e.sx = new Float32Array(14);
      e.sy = new Float32Array(14);
      e.tmp2 = [0, 0];
      e.nb = 0;
    },

    /* Barb state, sized once the cell grid tells us how many barbs fit. */
    barbs(e, NB) {
      if (e.nb === NB) return;
      const n = NB * 4; // two sides, half steps
      e.nb = NB;
      e.bd = new Float32Array(n); e.bv = new Float32Array(n); // sweep in the vane plane
      e.bl = new Float32Array(n); e.blv = new Float32Array(n); // lift out of it
      e.bx = new Float32Array(n); e.by = new Float32Array(n); // where the barb was drawn
      e.bon = new Uint8Array(n);
      e.bK = new Float32Array(n); e.bw = new Float32Array(n); e.bp = new Float32Array(n);
      e.bdk = new Float32Array(n);
      e.bex = new Float32Array(n); // how stirred the barb is right now
      for (let i = 0; i < n; i++) {
        e.bK[i] = 26 * rand(0.7, 1.35);
        e.bw[i] = rand(3.5, 8.5);
        // Neighbours start close in phase, so flutter runs along the vane.
        e.bp[i] = (i % (NB * 2)) * 0.42 + rand(0, 0.8);
      }
    },

    update(e, dt, w) {
      if (!e.nb || dt <= 0) return;
      dt = Math.min(dt, 0.05);
      const air = NT.Air.of(w), t = w.t, sc = w.scale;
      const ca = Math.cos(e.angle), sa = Math.sin(e.angle);
      const wind = w.wind(e.y) * (e.params.wind == null ? 14 : e.params.wind) * sc;
      const n2 = e.nb * 2;
      const fb = Math.sign(Math.cos(e.roll)) || 1;
      let rx = 0, ry = 0, en = 0;
      for (let side = 0; side < 2; side++) {
        const sg = (side ? 1 : -1) * fb;
        const o = side * n2;
        for (let j = 0; j < n2; j++) {
          const i = o + j;
          if (e.bon[i]) {
            air.sample(e.bx[i], e.by[i], t, atmp, sc);
            rx = atmp.x + wind - e.vx; ry = atmp.y - e.vy; en = atmp.e;
          }
          // Air along the shaft sweeps barbs towards the tip or the quill;
          // air across it opens one vane and presses the other in.
          const ra = rx * ca + ry * sa, rb = -rx * sa + ry * ca;
          const loose = 1 + 1.4 * e.bdk[i];
          const K = e.bK[i] / loose;
          // Barbs answer to freshly stirred air: they rise at once with a
          // gust and settle soon after it has passed, instead of fluttering
          // on in the air it leaves behind.
          const gust = Math.min(0.45, en * 0.0011);
          const ex = (e.bex[i] = Math.max(gust, e.bex[i] * Math.exp(-5 * dt)));
          const fl = (0.012 + ex) * loose;
          const hold = 0.25 + Math.min(0.75, ex * 4);
          // Once the gust has gone the barbs ease back instead of ringing.
          const calm = 1 - Math.min(1, ex * 5), C = 4.5 + 7 * calm, Cl = 4 + 6 * calm;
          const target = clamp((-ra * 0.0018 + rb * sg * 0.0026) * loose * hold, -0.5, 0.5) + fl * Math.sin(t * e.bw[i] + e.bp[i]);
          const lap = (j > 0 ? e.bd[i - 1] : e.bd[i]) + (j < n2 - 1 ? e.bd[i + 1] : e.bd[i]) - 2 * e.bd[i];
          e.bv[i] += (K * (target - e.bd[i]) - C * e.bv[i] + 40 * lap) * dt;
          const lapl = (j > 0 ? e.bl[i - 1] : e.bl[i]) + (j < n2 - 1 ? e.bl[i + 1] : e.bl[i]) - 2 * e.bl[i];
          const Fl = (0.015 + ex * 1.2) * Math.sin(t * e.bw[i] * 0.61 + e.bp[i] * 1.3) * loose;
          e.blv[i] += (Fl * K - K * e.bl[i] - Cl * e.blv[i] + 40 * lapl) * dt;
        }
        for (let j = 0; j < n2; j++) {
          const i = o + j;
          e.bd[i] = clamp(e.bd[i] + e.bv[i] * dt, -0.9, 0.9);
          e.bl[i] = clamp(e.bl[i] + e.blv[i] * dt, -0.9, 0.9);
        }
      }
    },

    draw(P, e, w) {
      const g = P.g, L = e.size, T = e.T, A = e.light;
      if (A <= 0.01) return;
      const z = e.z;
      const sharp = clamp(1.5 - z * 1.4, 0, 1);
      const crisp = sharp > 0.15;
      const fibreM = crisp ? P.mat('feather.fibre', FIBRE) : P.mat('feather.soft', SOFT);
      const veilM = P.mat('feather.veil', VEIL);
      const downM = P.mat('feather.down', DOWN);
      const shaftM = P.mat('feather.shaft', SHAFT);
      const ca = Math.cos(e.angle), sa = Math.sin(e.angle);
      const roll = e.roll, twist = e.twist || 0;
      const cp = e.cp == null ? 1 : e.cp;
      const bend = e.bend, sc = e.sbend;
      const bOff = (L * bend) / 12;
      const theta = T.theta;
      const bright = 1.35 * (1 - z * 0.5) * (e.glowK || 1);
      const zd = z * 1000;
      const cwc = g.cwCss, chc = g.chCss;
      const o = P.out, col = e.color, tr = e.trans, ed = e.edgeC;
      const D = e.sd, dd = e.tmp2;
      // Rest curve plus the live bend of the shaft, in the feather's plane.
      const spineB = (u) => {
        const x = u - 0.5;
        let b = L * (bend * x * x + sc * x * x * x) - bOff;
        if (D) { disp(D, u, dd); b += dd[0]; }
        return b;
      };
      const spineS = (u) => {
        const x = u - 0.5;
        let sl = 2 * bend * x + 3 * sc * x * x;
        if (D) { disp(D, u, dd); sl += dd[1] / L; }
        return sl;
      };
      // Roll changes along the shaft when the feather twists.
      const crAt = (u) => {
        const c = Math.cos(roll + twist * (u - 0.5));
        return c >= 0 ? Math.max(0.1, c) : Math.min(-0.1, c);
      };

      // Shaft: brightest at the quill, thinning to nothing at the tip.
      const n = T.shaft >= 1 ? 13 : 8;
      for (let i = 0; i < n; i++) {
        const u = -0.06 + (i / (n - 1)) * (T.shaft + 0.04);
        const la = (u - 0.5) * L * cp, lb = spineB(u) * crAt(u);
        e.sx[i] = e.x + la * ca - lb * sa;
        e.sy[i] = e.y + la * sa + lb * ca;
      }
      for (let i = 0; i < n - 1; i++) {
        const u = -0.06 + ((i + 0.5) / (n - 1)) * (T.shaft + 0.04);
        const q = u < 0.05 ? e.quillC : e.shaftC;
        const I = (u < 0.05 ? 0.3 : 0.62 * (1 - 0.7 * (u / T.shaft))) * bright * (T.shaft < 1 ? 0.5 : 1);
        stroke(P, g, e.sx[i], e.sy[i], e.sx[i + 1], e.sy[i + 1], shaftM, zd, z, A, q[0] * I, q[1] * I, q[2] * I);
      }

      // Barbs, each stroked as its own thread of glyphs.
      const ds = Math.min(cwc, chc) * 0.4;
      const NB = Math.max(6, Math.round((L * Math.sin(theta)) / (chc * e.spacing)));
      NT.sprites.feather.barbs(e, NB);
      e.bon.fill(0);
      const cupK = e.cupK * 0.5;
      const gap = (0.5 * 0.95 * L) / NB;
      for (let side = -1; side <= 1; side += 2) {
        const si = side > 0 ? 1 : 0;
        // Half steps add extra threads where the barbs turn to down.
        for (let j = 0; j < NB * 2; j++) {
          const ub = 0.05 + ((j * 0.5 + e.phase[si]) / NB) * 0.95;
          const dk = downness(e, ub);
          const bi = si * NB * 2 + j;
          e.bdk[bi] = dk;
          if ((j & 1) && dk < 0.3) continue;
          const p0 = profile(e, ub, side);
          if (p0 <= 0) continue;
          const h1 = hash2(j, e.hs + side), h2 = hash2(j + 911, e.hs - side * 3);
          let B = p0 * L * (1 + (T.downLen - 1) * dk) * (0.82 + 0.3 * h1);
          if (h2 > 0.9) B *= 1.18;
          // Near the tip barbs shorten so the outline closes round.
          B = Math.min(B, ((1.02 - ub) * L) / (Math.cos(theta) * 1.05 + 0.05));
          if (B < ds * 2) continue;
          let cut = 1;
          for (const s of e.splits[si]) if (Math.abs(ub - s.u) < s.w) cut = Math.min(cut, s.v + Math.abs(ub - s.u) / s.w * (1 - s.v));
          const held = h2 > 0.8 ? 1.5 : 0.7 + 0.35 * h2; // some fibres hold more light
          const tilt = (h1 - 0.5) * 0.5;
          const bow = (h2 - 0.5) * 0.6; // no two barbs quite alike
          const sl = spineS(ub), ns = 1 / Math.sqrt(1 + sl * sl);
          const ta = ns, tb = sl * ns;
          const crS = crAt(ub), rollB = roll + twist * (ub - 0.5);
          const sw = e.bd[bi], lift = e.bl[bi];
          let a = (ub - 0.5) * L, b = spineB(ub);
          let last = -1;
          const steps = Math.ceil((B * cut) / ds);
          const half = steps >> 1;
          for (let k = 1; k <= steps; k++) {
            const f = k / (B / ds);
            // Barbs leave the shaft steep and sweep round towards the tip;
            // the live sweep bends them most near their free ends.
            const th = theta * (1.22 - T.curl * 0.55 * Math.pow(f, 0.8)) + bow * f * (1 - f) +
              sw * (0.3 * f + 1.1 * f * f);
            const ph = side * th, cph = Math.cos(ph), sph = Math.sin(ph);
            const da = ta * cph - tb * sph, db = ta * sph + tb * cph;
            // Lifted out of the plane, a barb looks shorter.
            const step = ds * (1 - 0.35 * Math.abs(lift) * f);
            a += da * step; b += db * step;
            // Down is loose: its threads break up.
            if (dk > 0.05 && hash2(j * 13 + ((f * 9) | 0), e.hs + si) < (T.down >= 1 ? 0.18 : 0.3) * dk) continue;
            // Vane barbs part here and there, a cell at a time.
            if (hash2(j * 7 + ((f * 14) | 0), e.hs * 3 + si) < 0.05) continue;
            const la = a * cp, lb = b * crS;
            const X = e.x + la * ca - lb * sa, Y = e.y + la * sa + lb * ca;
            if (k === half) { e.bx[bi] = X; e.by[bi] = Y; e.bon[bi] = 1; }
            const ci = g.index(X, Y);
            if (ci < 0 || ci === last) continue;
            last = ci;
            const end = 1 - smooth((f - 0.62) / 0.38);
            // Bright along the shaft, dissolving into dots towards the edge.
            const I = held * (0.1 + 1.15 * Math.pow(1 - f, 0.75)) * (0.55 + 0.45 * end) * (1 - 0.35 * dk) * bright;
            const an = cupK * side * f + tilt + rollB + lift * f * 1.4;
            let nb = -Math.sin(an), nz = Math.cos(an);
            const back = nz < 0;
            if (back) { nb = -nb; nz = -nz; }
            // White near the shaft, cooler towards the edge and in the down.
            const tc = back ? tr : col, m = back ? 0.3 : Math.min(1, f * 0.75 + dk * 0.4);
            const Ib = I * (back ? 0.8 : 1) * (f > 0.9 ? 0.6 : 1);
            o[0] = (tc[0] + (ed[0] - tc[0]) * m) * Ib; o[1] = (tc[1] + (ed[1] - tc[1]) * m) * Ib; o[2] = (tc[2] + (ed[2] - tc[2]) * m) * Ib;
            const pa = da * cp, pb = db * crS;
            const fluff = dk > 0.4 && hash2(ci, j) < dk * (T.down >= 1 ? 0.25 : 0.6);
            o[3] = crisp && !fluff ? glyph(g, ci, X, Y, (pa * ca - pb * sa) / cwc, (pa * sa + pb * ca) / chc) : 0;
            o[4] = (back ? 0.95 : 0.7) * held;
            o[5] = 1;
            P.surface(ci, zd + 1 + f, -nb * sa, nb * ca, nz, fluff ? downM : fibreM, z, A);
            // Fibres that hold the most light let a little of it out.
            if (held > 1.4 && crisp && f < 0.55 && (k & 3) === 0) {
              const gk = 0.035 * Ib * A;
              P.glow(X, Y, tc[0] * gk, tc[1] * gk, tc[2] * gk);
            }
            // The vane between threads: a faint veil halfway to the next barb.
            if (crisp && f < 0.92 && hash2(ci, e.hs) < 0.55) {
              const va = (a + gap) * cp, vb = (b + gap * tb) * crS;
              const vi = g.index(e.x + va * ca - vb * sa, e.y + va * sa + vb * ca);
              if (vi >= 0) {
                const Iv = 0.07 * (1 - 0.7 * dk) * (1 - f * 0.6) * bright;
                P.flat(vi, zd + 3, veilM, col[0] * Iv, col[1] * Iv, col[2] * Iv, 0, z, A);
              }
            }
          }
          // Barbules: a little fuzz past the end of some barbs.
          if (crisp && cut >= 1 && h1 > 0.45) {
            const la = (a + ta * ds * 3) * cp, lb = (b + (tb + side) * ds * 2) * crS;
            const fi = g.index(e.x + la * ca - lb * sa, e.y + la * sa + lb * ca);
            const Iv = 0.06 * bright;
            if (fi >= 0) P.flat(fi, zd + 3, veilM, col[0] * Iv, col[1] * Iv, col[2] * Iv, 0, z, A);
          }
        }
      }

      if (crisp && T.shaft >= 1) {
        const gk = 0.04 * bright * A * sharp, cc = e.shaftC;
        P.glow(e.sx[2], e.sy[2], cc[0] * gk, cc[1] * gk, cc[2] * gk * 1.2);
      }
    },
  };
})(window.NT);
