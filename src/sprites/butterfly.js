/* Butterfly seen from above. Each side is one lit card cut to a real wing
 * outline: a triangular forewing with a rounded apex over a rounded hindwing.
 * As the wings fold, their normals tilt, so the iridescent highlight sweeps
 * across them with every beat. Dark margins carry a string of pale spots. */
(function (NT) {
  'use strict';
  const { lin, hash2 } = NT.math;

  const WING = { ramp: '.,:;=+*%#@', sat: 1.5, spec: 0.35, gloss: 22, rim: 0.35, wrap: 0.35, overrideMin: 0.2 };
  const BODY = { ramp: '.:;|', sat: 1.0, spec: 0.2, gloss: 10, rim: 0.3 };
  const ANT = { ramp: '.,:', overrideMin: 0 };

  // Forewing outline in wing coords: a = 0 at the body .. 1 at the tip,
  // b = -1 front .. +1 back. Convex, listed clockwise.
  const FORE = [[0, -0.32], [0.62, -0.98], [1, -0.82], [0.78, 0.06], [0, 0.1]];
  const FORE_IN = FORE.map(([a, b]) => [0.3 + (a - 0.3) * 0.72, -0.35 + (b + 0.35) * 0.72]);

  function inside(poly, a, b) {
    for (let i = 0; i < poly.length; i++) {
      const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length];
      if ((x1 - x0) * (b - y0) - (y1 - y0) * (a - x0) < 0) return false;
    }
    return true;
  }

  function wingShade(u, v, o, w) {
    const e = w.e;
    const a = (u * w.side + 1) / 2, b = v;
    let edge, spotA;
    if (inside(FORE, a, b)) {
      edge = !inside(FORE_IN, a, b);
      spotA = Math.atan2(b + 0.3, a) * 7;
      o[4] = 0;
    } else {
      // Hindwing: a rounded lobe tucked behind the forewing.
      const ha = (a - 0.36) / 0.4, hb = (b - 0.42) / 0.52;
      const q = ha * ha + hb * hb;
      if (q > 1 || b < 0.02) return false;
      edge = q > 0.55;
      spotA = Math.atan2(hb, ha) * 4.5;
    }
    let c;
    if (edge) {
      c = e.cEdge;
      if (spotA - Math.floor(spotA) < 0.28 && hash2(Math.floor(spotA), w.side + 3) > 0.25) {
        c = e.cSpot;
        o[3] = 111; // 'o'
      }
    } else {
      // Bright towards the root, deeper towards the margin.
      const t = Math.max(0, 1 - Math.hypot(a * 0.9, b * 0.7));
      const m = e.cMain, l = e.cLight;
      c = w.tmp;
      c[0] = m[0] + (l[0] - m[0]) * t; c[1] = m[1] + (l[1] - m[1]) * t; c[2] = m[2] + (l[2] - m[2]) * t;
    }
    o[0] = c[0]; o[1] = c[1]; o[2] = c[2];
  }

  NT.sprites.butterfly = {
    init(e) {
      const v = e.variant || {};
      e.cEdge = lin(v.edge || '#0d1d40');
      e.cMain = lin(v.main || '#2f74e6');
      e.cLight = lin(v.light || '#8cc0ff');
      e.cSpot = lin(v.spot || '#dfe9ff');
      e.cBody = lin(v.body || '#1a1c26');
      e.cAnt = lin(v.antenna || '#8aa0c8');
      e.cSpark = v.spark || null;
      e.wings = [{ e, side: -1, tmp: [0, 0, 0] }, { e, side: 1, tmp: [0, 0, 0] }];
      e.bx = new Float32Array(3); e.by = new Float32Array(3); e.br = new Float32Array(3);
    },

    draw(P, e) {
      const s = e.size, o = Math.max(0.16, e.open), z = e.z, A = e.light;
      const wing = P.mat('butterfly.wing', WING);
      const body = P.mat('butterfly.body', BODY);
      const ant = P.mat('butterfly.ant', ANT);
      const rot = e.heading + Math.PI / 2; // local -y is forward
      const cs = Math.cos(rot), sn = Math.sin(rot);
      const at = (lx, ly) => [e.x + lx * cs - ly * sn, e.y + lx * sn + ly * cs];
      const fold = Math.sqrt(1 - o * o);
      const span = s * 0.5 * o + 1;

      for (const w of e.wings) {
        const [x, y] = at(w.side * span, 0);
        P.ellipse(x, y, span, s * 0.5, rot, wing, z + 0.002, A, 0.08, wingShade, w, w.side * fold * 1.1, 0);
      }

      for (let i = 0; i < 3; i++) {
        const [x, y] = at(0, -s * 0.18 + i * s * 0.2);
        e.bx[i] = x; e.by[i] = y; e.br[i] = s * (i === 0 ? 0.045 : 0.04 - i * 0.008);
      }
      P.tube(e.bx, e.by, e.br, 3, body, z, A, (u, sd, out) => {
        out[0] = e.cBody[0]; out[1] = e.cBody[1]; out[2] = e.cBody[2];
      });

      const c = e.cAnt, k = 0.18;
      for (let side = -1; side <= 1; side += 2) {
        const [x0, y0] = at(0, -s * 0.22);
        const [x1, y1] = at(side * s * 0.1, -s * 0.38);
        P.line(x0, y0, x1, y1, ant, z + 0.003, A, c[0] * k, c[1] * k, c[2] * k);
      }
    },
  };
})(window.NT);
