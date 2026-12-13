/* Painter: 2.5D primitives that rasterize straight into the cell grid.
 *
 * Shapes carry a height profile (tubes are round, ellipses domed), so every
 * covered cell gets a surface normal and is lit by the theme's light rig:
 * wrapped diffuse, a specular lobe, a rim term and depth haze, all in linear
 * light. The grid later tonemaps and turns that radiance into glyphs.
 *
 * Coordinates are CSS pixels. `z` is scene depth in 0 (near) .. 1 (far). */
(function (NT) {
  'use strict';
  const { clamp, lerp, lin, dirChar } = NT.math;
  const EMPTY = NT.CellGrid.EMPTY;
  const DEFAULT_LIGHT = {
    dir: [-0.45, -0.6, 0.66],
    key: '#f1ecff', keyI: 1.25,
    amb: '#1b2338', ambI: 0.55,
    rim: '#7fa0ff', rimI: 0.6,
    haze: '#05070c', hazeAmt: 0.55,
  };

  class Painter {
    constructor(grid) {
      this.g = grid;
      this.out = new Float32Array(8); // albedo rgb, chr, emission k, alpha (fields: slot, env)
      this.matIds = new Map();
      this.fieldCache = null;
      this.lights = null; // world light signals: x, y, r, g, b, reach
      this.setLight(DEFAULT_LIGHT);
    }

    /* Materials are registered lazily by name, so sprites own their looks. */
    mat(name, def) {
      let id = this.matIds.get(name);
      if (id == null) {
        id = this.g.material(name, def);
        this.matIds.set(name, id);
      }
      return id;
    }

    setLight(l) {
      l = Object.assign({}, DEFAULT_LIGHT, l);
      const d = l.dir, n = Math.hypot(d[0], d[1], d[2]);
      this.L = [d[0] / n, d[1] / n, d[2] / n];
      const hx = this.L[0], hy = this.L[1], hz = this.L[2] + 1, hn = Math.hypot(hx, hy, hz);
      this.Hv = [hx / hn, hy / hn, hz / hn];
      const sc = (hex, k) => lin(hex).map((v) => v * k);
      this.key = sc(l.key, l.keyI);
      this.amb = sc(l.amb, l.ambI);
      this.rimC = sc(l.rim, l.rimI);
      this.haze = lin(l.haze);
      this.hazeAmt = l.hazeAmt;
      // Ambient light carried by the background field (e.g. light shafts).
      this.envC = l.env ? sc(l.env, l.envI == null ? 1 : l.envI) : null;
    }

    /* Shade one covered cell. Returns false if something nearer is there. */
    surface(ci, depth, nx, ny, nz, mid, z, alpha) {
      const g = this.g;
      if (!g.depthTest(ci, depth)) return false;
      const m = g.mats[mid], o = this.out;
      const L = this.L, H = this.Hv, K = this.key, A = this.amb, Rc = this.rimC;
      const ndl = nx * L[0] + ny * L[1] + nz * L[2];
      const diff = Math.max(0, (ndl + m.wrap) / (1 + m.wrap));
      const ndh = Math.max(0, nx * H[0] + ny * H[1] + nz * H[2]);
      const spec = m.spec > 0 ? Math.pow(ndh, m.gloss) * m.spec : 0;
      const rim = m.rim > 0 ? Math.pow(1 - Math.max(0, nz), 2.4) * m.rim : 0;
      const ar = o[0], ag = o[1], ab = o[2], ek = o[4];
      // Local lights (bioluminescence) shine on nearby surfaces.
      let lr = 0, lg = 0, lb = 0;
      const PL = this.lights;
      if (PL && PL.n) {
        const col = ci % g.C;
        const px = g.colX[col], py = g.rowY[(ci - col) / g.C];
        const a = PL.a;
        for (let i = 0, k = 0; i < PL.n; i++, k += 6) {
          const dx = a[k] - px, dy = a[k + 1] - py, R = a[k + 5];
          const d2 = dx * dx + dy * dy;
          if (d2 >= R * R) continue;
          const dz = R * 0.3, dl = Math.sqrt(d2 + dz * dz);
          const nd = Math.max(0, ((nx * dx + ny * dy + nz * dz) / dl + m.wrap) / (1 + m.wrap));
          const f = 1 - d2 / (R * R);
          const w = nd * f * f;
          lr += a[k + 2] * w; lg += a[k + 3] * w; lb += a[k + 4] * w;
        }
      }
      const E = this.envC, fc = this.fieldCache;
      if (E && fc && fc.N === g.N) {
        // Field light arrives from above: lit tops, darker undersides.
        const ev = fc.e[ci] * (0.35 + 0.65 * Math.max(0, -ny * 0.8 + nz * 0.4));
        lr += E[0] * ev; lg += E[1] * ev; lb += E[2] * ev;
      }
      let r = ar * (K[0] * diff + A[0] + ek + lr) + K[0] * spec + Rc[0] * rim * (0.35 + ar);
      let gg = ag * (K[1] * diff + A[1] + ek + lg) + K[1] * spec + Rc[1] * rim * (0.35 + ag);
      let b = ab * (K[2] * diff + A[2] + ek + lb) + K[2] * spec + Rc[2] * rim * (0.35 + ab);
      const hz = z * this.hazeAmt;
      r = lerp(r, this.haze[0], hz) * alpha;
      gg = lerp(gg, this.haze[1], hz) * alpha;
      b = lerp(b, this.haze[2], hz) * alpha;
      g.put(ci, mid, r, gg, b, o[3], lerp(1, 0.6, z) * (0.6 + 0.4 * alpha), 1);
      return true;
    }

    /* Unlit cell: radiance as given (sparks, motes, lines of light). */
    flat(ci, depth, mid, r, gg, b, chr, z, alpha) {
      const g = this.g;
      if (!g.depthTest(ci, depth)) return false;
      const hz = z * this.hazeAmt;
      g.put(ci, mid, lerp(r, this.haze[0], hz) * alpha, lerp(gg, this.haze[1], hz) * alpha,
        lerp(b, this.haze[2], hz) * alpha, chr, lerp(1, 0.6, z) * (0.6 + 0.4 * alpha), 1);
      return true;
    }

    /* Cell range covering a CSS-pixel box; false if off screen. */
    box(x0, y0, x1, y1) {
      const g = this.g;
      this.c0 = Math.max(0, g.col(x0));
      this.c1 = Math.min(g.C - 1, g.col(x1));
      this.r0 = Math.max(0, g.row(y0));
      this.r1 = Math.min(g.R - 1, g.row(y1));
      return this.c0 <= this.c1 && this.r0 <= this.r1;
    }

    /* A round body along a polyline with per-point radii (fish, arms, bodies).
     * shade(u, s, out, ctx): u 0..1 along the spine, s -1..1 across it.
     * u0..u1 maps a chunk of a long body back to its full length. */
    tube(xs, ys, rs, n, mid, z, alpha, shade, ctx, u0, u1) {
      if (u0 == null) { u0 = 0; u1 = 1; }
      const g = this.g;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < n; i++) {
        const r = rs[i];
        if (xs[i] - r < x0) x0 = xs[i] - r;
        if (xs[i] + r > x1) x1 = xs[i] + r;
        if (ys[i] - r < y0) y0 = ys[i] - r;
        if (ys[i] + r > y1) y1 = ys[i] + r;
      }
      if (!this.box(x0, y0, x1, y1)) return;
      const pad = g.cwCss * 0.28;
      const zd = z * 1000, o = this.out;
      for (let row = this.r0; row <= this.r1; row++) {
        const py = g.rowY[row];
        for (let col = this.c0; col <= this.c1; col++) {
          const px = g.colX[col];
          let best = 1e9, bi = 0, bt = 0, bd = 0, br = 1, bdx = 0, bdy = 0, side = 1;
          for (let i = 0; i < n - 1; i++) {
            const ax = xs[i], ay = ys[i], abx = xs[i + 1] - ax, aby = ys[i + 1] - ay;
            const l2 = abx * abx + aby * aby || 1e-6;
            const t = clamp(((px - ax) * abx + (py - ay) * aby) / l2, 0, 1);
            const dx = px - (ax + abx * t), dy = py - (ay + aby * t);
            const d = Math.sqrt(dx * dx + dy * dy);
            const r = rs[i] + (rs[i + 1] - rs[i]) * t;
            if (d - r < best) {
              best = d - r; bi = i; bt = t; bd = d; br = r; bdx = dx; bdy = dy;
              side = abx * (py - ay) - aby * (px - ax) >= 0 ? 1 : -1;
            }
          }
          if (best > pad || br <= 0) continue;
          const k = Math.min(1, bd / br);
          const hn = Math.sqrt(1 - k * k);
          const inv = bd > 1e-4 ? k / bd : 0;
          o[3] = 0; o[4] = 0; o[5] = 1;
          if (shade(u0 + ((bi + bt) / (n - 1)) * (u1 - u0), side * k, o, ctx) === false) continue;
          this.surface(row * g.C + col, zd - hn * br, bdx * inv, bdy * inv, hn, mid, z, alpha * o[5]);
        }
      }
    }

    /* A domed ellipse. dome 1 = hemisphere, 0 = flat card. tiltX/tiltY bend
     * the whole surface (wings folding, petals tumbling).
     * shade(u, v, out, ctx): local coords in -1..1, may return false to skip. */
    ellipse(cx, cy, rx, ry, rot, mid, z, alpha, dome, shade, ctx, tiltX, tiltY) {
      const g = this.g;
      const R = Math.max(rx, ry);
      if (!this.box(cx - R, cy - R, cx + R, cy + R)) return;
      const cs = Math.cos(rot), sn = Math.sin(rot);
      const pad = g.cwCss * 0.28;
      const qx = 1 + pad / Math.max(rx, 1), qy = 1 + pad / Math.max(ry, 1);
      const zd = z * 1000, o = this.out;
      const tx = tiltX || 0, ty = tiltY || 0;
      for (let row = this.r0; row <= this.r1; row++) {
        const dy = g.rowY[row] - cy;
        for (let col = this.c0; col <= this.c1; col++) {
          const dx = g.colX[col] - cx;
          const u = (dx * cs + dy * sn) / rx;
          const v = (-dx * sn + dy * cs) / ry;
          const qq = (u * u) / (qx * qx) + (v * v) / (qy * qy);
          if (qq > 1) continue;
          const q = Math.min(1, u * u + v * v);
          const h = Math.sqrt(1 - q);
          let lnx = u * dome + tx, lny = v * dome + ty, lnz = h + 0.05;
          const nn = Math.hypot(lnx, lny, lnz);
          lnx /= nn; lny /= nn; lnz /= nn;
          o[3] = 0; o[4] = 0; o[5] = 1;
          if (shade(u, v, o, ctx) === false) continue;
          this.surface(row * g.C + col, zd - h * R * dome, lnx * cs - lny * sn, lnx * sn + lny * cs, lnz, mid, z, alpha * o[5]);
        }
      }
    }

    /* A line of light drawn with direction glyphs (- / | \). */
    line(xa, ya, xb, yb, mid, z, alpha, r, gg, b, chr) {
      const g = this.g;
      const dx = xb - xa, dy = yb - ya;
      const len = Math.hypot(dx, dy);
      const step = Math.min(g.cwCss, g.chCss) * 0.5;
      const n = Math.max(1, Math.ceil(len / step));
      const c = chr || dirChar(dx / g.cwCss, -dy / g.chCss);
      const zd = z * 1000;
      let last = -1;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const ci = g.index(xa + dx * t, ya + dy * t);
        if (ci < 0 || ci === last) continue;
        last = ci;
        this.flat(ci, zd, mid, r, gg, b, c, z, alpha);
      }
    }

    point(x, y, mid, z, alpha, r, gg, b, chr) {
      const ci = this.g.index(x, y);
      if (ci >= 0) this.flat(ci, z * 1000, mid, r, gg, b, chr || 0, z, alpha);
      return ci;
    }

    /* Emit light at a point; the glow pass turns it into halo glyphs. */
    glow(x, y, r, gg, b) {
      const ci = this.g.index(x, y);
      if (ci >= 0) this.g.emit(ci, r, gg, b);
    }

    /* Soft shadow cast onto the background field (e.g. a pond floor). */
    shadow(x, y, rx, ry, k) {
      const g = this.g;
      if (!this.box(x - rx, y - ry, x + rx, y + ry)) return;
      for (let row = this.r0; row <= this.r1; row++) {
        const v = (g.rowY[row] - y) / ry;
        for (let col = this.c0; col <= this.c1; col++) {
          const u = (g.colX[col] - x) / rx;
          const q = u * u + v * v;
          if (q >= 1) continue;
          const ci = row * g.C + col;
          const s = k * (1 - q) * (1 - q);
          if (s > g.shadow[ci]) g.shadow[ci] = s;
        }
      }
    }

    /* Ambient field light at a point (0 when the field has none). */
    envAt(x, y) {
      const fc = this.fieldCache;
      if (!fc || fc.N !== this.g.N) return 0;
      const ci = this.g.index(x, y);
      return ci < 0 ? 0 : fc.e[ci];
    }

    /* Fill empty cells from a background field. Fields are evaluated every
     * `every` frames and cached; shadows are applied each frame. */
    field(f, params, world, frame) {
      const g = this.g;
      const N = g.N;
      let fc = this.fieldCache;
      if (!fc || fc.N !== N || fc.f !== f || fc.params !== params) {
        fc = this.fieldCache = {
          N, f, params,
          r: new Float32Array(N), g: new Float32Array(N), b: new Float32Array(N),
          c: new Uint8Array(N), s: new Float32Array(N), m: new Uint8Array(N), e: new Float32Array(N), stamp: -1,
        };
      }
      const every = f.every || 2;
      if (fc.stamp < 0 || frame % every === 0) {
        fc.stamp = frame;
        const o = this.out;
        if (f.prepare) f.prepare(world, params, g);
        for (let row = 0; row < g.R; row++) {
          const y = g.rowY[row];
          for (let col = 0; col < g.C; col++) {
            const ci = row * g.C + col;
            o[0] = o[1] = o[2] = 0; o[3] = 0; o[4] = 1; o[5] = 0; o[6] = 0;
            f.sample(g.colX[col], y, col, row, world, params, o);
            fc.r[ci] = o[0]; fc.g[ci] = o[1]; fc.b[ci] = o[2]; fc.c[ci] = o[3]; fc.s[ci] = o[4];
            fc.m[ci] = o[5]; fc.e[ci] = o[6];
          }
        }
      }
      const fa = world.fieldAlpha == null ? 1 : world.fieldAlpha;
      // A field may use several materials (water, rock...), picked per cell.
      const defs = f.materials || [f.material];
      const mids = this._fieldMids || (this._fieldMids = []);
      for (let i = 0; i < defs.length; i++) {
        mids[i] = this.mat('field:' + (f.name || 'field') + ':' + i, Object.assign({ field: true }, defs[i]));
      }
      for (let ci = 0; ci < N; ci++) {
        if (g.kind[ci] !== EMPTY) continue;
        const r = fc.r[ci], gg = fc.g[ci], b = fc.b[ci];
        if (r + gg + b < 1e-4) continue;
        const sh = (1 - g.shadow[ci]) * fa;
        g.put(ci, mids[fc.m[ci]], r * sh, gg * sh, b * sh, fc.c[ci], fc.s[ci], 1);
      }
    }
  }

  NT.Painter = Painter;
})(window.NT);
