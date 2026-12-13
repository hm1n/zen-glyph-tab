/* Renderer: owns the cell grid, the painter and the GPU view, and runs one
 * frame: clear → field → entities → glow → finalize → upload → draw.
 * Two cell styles share the whole pipeline: "ascii" (glyphs in tall cells)
 * and "pixel" (rounded blocks in square cells). */
(function (NT) {
  'use strict';
  const { clamp, hexToRgb, damp } = NT.math;

  class Renderer {
    constructor(host, opts) {
      this.opts = Object.assign({ style: 'ascii', rowHeight: 11, pixelSize: 9 }, opts);
      this.canvas = document.createElement('canvas');
      this.canvas.className = 'stage-canvas';
      host.append(this.canvas);
      this.gl = new NT.GLView(this.canvas);
      this.grid = new NT.CellGrid();
      this.P = new NT.Painter(this.grid);
      this.frameNo = 0;
      this.bg = [0, 0, 0];
      this.bgTarget = [0, 0, 0];
      this.veils = [];
      this.glowOpts = { rx: 6, ry: 3, sigma: 1.2, spill: 0.18, haloMin: 0.03, haloBoost: 1.35, haloScale: 0.8 };
      this.haloKind = this.P.mat('halo', { ramp: '  .,:+*', sat: 1.5, overrideMin: 0.22, emissive: true, dither: 'hash' });
    }

    setStyle(style) {
      this.opts.style = style;
      this.gl.style = style === 'pixel' ? 1 : 0;
      if (this.w) this.resize(this.w, this.h, this.dprRaw);
    }

    resize(w, h, dprRaw) {
      this.w = w; this.h = h; this.dprRaw = dprRaw;
      const dpr = Math.min(dprRaw || 1, 2);
      const W = Math.floor(w * dpr), H = Math.floor(h * dpr);
      this.canvas.width = W;
      this.canvas.height = H;
      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';
      let cw, ch, fontPx;
      if (this.opts.style === 'pixel') {
        cw = ch = Math.max(4, Math.round(this.opts.pixelSize * dpr));
        fontPx = ch * 0.95;
      } else {
        // Slightly larger cells on big screens so creatures keep their detail.
        const rowCss = clamp(h / 108, 7, this.opts.rowHeight);
        ch = Math.round(rowCss * dpr);
        fontPx = ch * 0.95;
        cw = Math.round(NT.GLView.measure(fontPx));
      }
      this.grid.resize(W, H, cw, ch, dpr);
      this.gl.resize(W, H, cw, ch, this.grid.C, this.grid.R, this.grid.offX, this.grid.offY, fontPx);
      this.P.fieldCache = null;
      this.paintVeil();
    }

    setTheme(theme, instant) {
      this.bgTarget = hexToRgb(theme.palette.bg).map((v) => v / 255);
      if (instant) this.bg = this.bgTarget.slice();
      this.P.setLight(theme.light || {});
      Object.assign(this.glowOpts, theme.glow || {});
      this.gl.bloomK = theme.bloom == null ? 0.85 : theme.bloom;
      this.theme = theme;
    }

    /* Dim the scene behind text so the UI always reads first. */
    setVeils(rects) {
      this.veils = rects;
      this.paintVeil();
    }

    paintVeil() {
      const g = this.grid;
      if (!g.N) return;
      g.veil.fill(1);
      for (const v of this.veils) {
        const soft = v.soft || 18;
        for (let row = 0; row < g.R; row++) {
          const y = g.rowY[row];
          const dy = Math.max(v.y - y, 0, y - (v.y + v.h));
          if (dy > soft) continue;
          for (let col = 0; col < g.C; col++) {
            const x = g.colX[col];
            const dx = Math.max(v.x - x, 0, x - (v.x + v.w));
            const d = Math.hypot(dx, dy);
            if (d > soft) continue;
            const k = v.k + (1 - v.k) * (d / soft) * (d / soft);
            const ci = row * g.C + col;
            if (k < g.veil[ci]) g.veil[ci] = k;
          }
        }
      }
    }

    frame(world, dt) {
      const g = this.grid, P = this.P;
      for (let i = 0; i < 3; i++) this.bg[i] = damp(this.bg[i], this.bgTarget[i], 2.5, dt);
      this.gl.bg = this.bg;
      g.clear();
      world.draw(P);
      const th = world.theme;
      if (th && th.field) {
        const f = NT.resolve(NT.fields, th.field.type, 'field');
        P.field(f, th.field, world, this.frameNo);
      }
      g.glow(this.glowOpts, this.haloKind);
      g.finalize();
      this.gl.upload(g.out, g.aux);
      this.gl.draw();
      this.frameNo++;
    }
  }

  NT.Renderer = Renderer;
})(window.NT);
