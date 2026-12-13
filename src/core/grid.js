/* The character canvas, ported from the ASCII render engine and reduced to 2D.
 *
 * Every cell holds linear radiance, a material id, depth and glyph hints.
 * Sprites and fields fill it each frame; `glow` spreads emitted light into
 * halos and spill; `finalize` tonemaps, saturates and picks a glyph per cell
 * from the material's ramp with ordered dithering. */
(function (NT) {
  'use strict';
  const { clamp, hash2, aces } = NT.math;
  const EMPTY = -1;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const gammaOnly = (x) => Math.pow(clamp(x, 0, 1), 1 / 2.2);

  class CellGrid {
    constructor() {
      this.mats = [];
      this.byName = new Map();
      this.C = this.R = this.N = 0;
      this.glyphCount = 0;
    }

    /* Register (or redefine) a material and return its id.
     * ramp: glyphs from dark to bright, a space leaves the cell blank. */
    material(name, def) {
      let id = this.byName.get(name);
      if (id == null) {
        id = this.mats.length;
        this.byName.set(name, id);
        this.mats.push(null);
      }
      this.mats[id] = {
        id,
        name,
        codes: Uint8Array.from(def.ramp, (c) => c.charCodeAt(0)),
        sat: def.sat == null ? 1.3 : def.sat,
        dither: def.dither || 'bayer',
        overrideMin: def.overrideMin == null ? 0.2 : def.overrideMin,
        tonemap: def.tonemap !== false,
        emissive: !!def.emissive,
        field: !!def.field,
        spec: def.spec == null ? 0.2 : def.spec,
        gloss: def.gloss == null ? 24 : def.gloss,
        rim: def.rim == null ? 0.3 : def.rim,
        wrap: def.wrap == null ? 0.25 : def.wrap,
        gain: def.gain == null ? 1 : def.gain,
      };
      return id;
    }

    /* Sizes are in device pixels. */
    resize(W, H, cw, ch, dpr) {
      this.W = W; this.H = H; this.cw = cw; this.ch = ch; this.dpr = dpr;
      const C = (this.C = Math.ceil(W / cw));
      const R = (this.R = Math.ceil(H / ch));
      const N = (this.N = C * R);
      this.offX = Math.floor((W - C * cw) / 2);
      this.offY = Math.floor((H - R * ch) / 2);
      this.zbuf = new Float32Array(N);
      this.rr = new Float32Array(N); this.rg = new Float32Array(N); this.rb = new Float32Array(N);
      this.kind = new Int16Array(N);
      this.chr = new Uint8Array(N);
      this.gain = new Float32Array(N);
      this.scale = new Float32Array(N);
      this.gr = new Float32Array(N); this.gg = new Float32Array(N); this.gb = new Float32Array(N);
      this.tr = new Float32Array(N); this.tg = new Float32Array(N); this.tb = new Float32Array(N);
      this.shadow = new Float32Array(N);
      this.veil = new Float32Array(N).fill(1);
      this.out = new Uint8Array(N * 4);
      this.aux = new Uint8Array(N * 4);
      this.emitters = new Int32Array(N);
      this.emitN = 0;
      // Cell centres in CSS pixels, for primitives and fields.
      this.colX = new Float32Array(C);
      this.rowY = new Float32Array(R);
      for (let c = 0; c < C; c++) this.colX[c] = (this.offX + (c + 0.5) * cw) / dpr;
      for (let r = 0; r < R; r++) this.rowY[r] = (this.offY + (r + 0.5) * ch) / dpr;
      this.cwCss = cw / dpr;
      this.chCss = ch / dpr;
    }

    clear() {
      this.zbuf.fill(1e9);
      this.rr.fill(0); this.rg.fill(0); this.rb.fill(0);
      this.kind.fill(EMPTY);
      this.chr.fill(0);
      this.gain.fill(1);
      this.scale.fill(1);
      for (let i = 0; i < this.emitN; i++) {
        const ci = this.emitters[i];
        this.gr[ci] = this.gg[ci] = this.gb[ci] = 0;
      }
      this.emitN = 0;
      this.shadow.fill(0);
    }

    col(x) { return Math.floor((x * this.dpr - this.offX) / this.cw); }
    row(y) { return Math.floor((y * this.dpr - this.offY) / this.ch); }

    index(x, y) {
      const c = this.col(x), r = this.row(y);
      if (c < 0 || r < 0 || c >= this.C || r >= this.R) return -1;
      return r * this.C + c;
    }

    depthTest(ci, depth) {
      if (depth >= this.zbuf[ci]) return false;
      this.zbuf[ci] = depth;
      return true;
    }

    put(ci, kind, r, g, b, chr, scale, gain) {
      this.kind[ci] = kind;
      this.rr[ci] = r; this.rg[ci] = g; this.rb[ci] = b;
      this.chr[ci] = chr || 0;
      this.scale[ci] = scale == null ? 1 : scale;
      this.gain[ci] = gain == null ? 1 : gain;
    }

    /* Light that bleeds into neighbouring cells during `glow`. */
    emit(ci, r, g, b) {
      if (this.gr[ci] + this.gg[ci] + this.gb[ci] === 0) this.emitters[this.emitN++] = ci;
      this.gr[ci] += r; this.gg[ci] += g; this.gb[ci] += b;
    }

    /* Spread emitted light: spill onto lit surfaces, halo glyphs in empty space
     * and over background fields. Only emitting cells are visited. */
    glow(o, haloKind) {
      const { C, R, tr, tg, tb } = this;
      const asp = this.cw / this.ch;
      if (!this._kern || this._kernKey !== o.rx + ':' + o.ry + ':' + o.sigma + ':' + asp) {
        this._kern = [];
        for (let dy = -o.ry; dy <= o.ry; dy++) for (let dx = -o.rx; dx <= o.rx; dx++) {
          this._kern.push(Math.exp(-((dx * asp) ** 2 + dy * dy) / (2 * o.sigma * o.sigma)));
        }
        this._kernKey = o.rx + ':' + o.ry + ':' + o.sigma + ':' + asp;
      }
      const kern = this._kern;
      const touched = this._touched || (this._touched = []);
      touched.length = 0;
      for (let e = 0; e < this.emitN; e++) {
        const ci = this.emitters[e];
        const er = this.gr[ci], eg = this.gg[ci], eb = this.gb[ci];
        const col = ci % C, row = (ci - col) / C;
        let ki = 0;
        for (let dy = -o.ry; dy <= o.ry; dy++) {
          const rr = row + dy;
          if (rr < 0 || rr >= R) { ki += o.rx * 2 + 1; continue; }
          for (let dx = -o.rx; dx <= o.rx; dx++, ki++) {
            const cc = col + dx;
            if (cc < 0 || cc >= C) continue;
            const w = kern[ki], j = rr * C + cc;
            if (tr[j] + tg[j] + tb[j] === 0) touched.push(j);
            tr[j] += er * w; tg[j] += eg * w; tb[j] += eb * w;
          }
        }
      }
      for (let i = 0; i < touched.length; i++) {
        const ci = touched[i];
        const r = tr[ci], g = tg[ci], b = tb[ci];
        tr[ci] = tg[ci] = tb[ci] = 0;
        const k = this.kind[ci];
        const m = k === EMPTY ? null : this.mats[k];
        if (!m || m.field) {
          if (0.3 * r + 0.59 * g + 0.11 * b > o.haloMin) {
            const base = m ? 0.35 : 0;
            this.put(ci, haloKind, r * o.haloBoost + this.rr[ci] * base, g * o.haloBoost + this.rg[ci] * base,
              b * o.haloBoost + this.rb[ci] * base, 0, o.haloScale, 1.1);
          } else if (m) {
            this.rr[ci] += r * o.spill; this.rg[ci] += g * o.spill; this.rb[ci] += b * o.spill;
          }
        } else if (!m.emissive) {
          this.rr[ci] += r * o.spill; this.rg[ci] += g * o.spill; this.rb[ci] += b * o.spill;
        }
      }
    }

    /* Tonemap, saturate and choose a glyph for every cell. aux.r is glyph
     * scale, aux.g the cell's level on its ramp (used by the pixel style). */
    finalize() {
      const { C, R, out, aux, veil } = this;
      let count = 0;
      for (let row = 0; row < R; row++) for (let col = 0; col < C; col++) {
        const ci = row * C + col, o = ci * 4;
        const k = this.kind[ci];
        if (k === EMPTY) {
          out[o] = out[o + 1] = out[o + 2] = out[o + 3] = 0;
          aux[o] = aux[o + 1] = 0;
          continue;
        }
        const m = this.mats[k];
        const tm = m.tonemap ? aces : gammaOnly;
        const vl = veil[ci];
        let r = tm(this.rr[ci] * vl), g = tm(this.rg[ci] * vl), b = tm(this.rb[ci] * vl);
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const sat = m.sat;
        if (sat !== 1) {
          r = clamp(lum + (r - lum) * sat, 0, 1);
          g = clamp(lum + (g - lum) * sat, 0, 1);
          b = clamp(lum + (b - lum) * sat, 0, 1);
        }
        const n = m.codes.length;
        const dith = m.dither === 'hash' ? hash2(col * 3, row * 7) : BAYER[(row & 3) * 4 + (col & 3)];
        const f = Math.pow(lum, 0.85) * this.gain[ci] * m.gain * n + (dith - 0.5) * 0.9;
        const level = clamp(Math.floor(f), 0, n - 1);
        let chr = this.chr[ci];
        if (!chr || lum < m.overrideMin) chr = m.codes[level];
        out[o] = r * 255; out[o + 1] = g * 255; out[o + 2] = b * 255;
        out[o + 3] = chr === 32 ? 0 : chr - 32;
        aux[o] = clamp(this.scale[ci], 0, 1) * 255;
        aux[o + 1] = chr === 32 ? 0 : ((level + 1) / n) * 255;
        if (chr !== 32) count++;
      }
      this.glyphCount = count;
    }
  }

  CellGrid.EMPTY = EMPTY;
  NT.CellGrid = CellGrid;
})(window.NT);
