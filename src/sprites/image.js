/* Image: any bitmap or SVG, sampled per cell and lit like the other shapes.
 * Alpha gives coverage; its gradient gives a bevel normal, so flat artwork
 * still catches light. `angle`/`heading` rotate it, `flip` tumbles it
 * (the normal tilts as it turns). The drop-in path for custom assets. */
(function (NT) {
  'use strict';
  const { pick, clamp, dirChar } = NT.math;
  const IMAGE = { ramp: '.,:;=+*%#@', sat: 1.35, spec: 0.35, gloss: 18, rim: 0.4, wrap: 0.4, overrideMin: 0.2 };

  NT.sprites.image = {
    init(e) {
      const v = e.variant || {};
      let src = v.src || e.params.src;
      if (Array.isArray(src)) src = pick(src);
      e.pix = NT.assets.pixels(src);
      e.imgRotate = (v.rotate == null ? e.params.rotate : v.rotate) !== false;
      e.imgOffset = e.params.angleOffset || 0;
      e.matName = 'image:' + (e.params.material ? JSON.stringify(e.params.material) : '');
    },

    draw(P, e) {
      const px = e.pix;
      if (!px.ready) return;
      const g = P.g;
      const w = e.size, h = (w * px.h) / px.w;
      const R = Math.max(w, h) * 0.6;
      if (!P.box(e.x - R, e.y - R, e.x + R, e.y + R)) return;
      const mid = P.mat(e.matName, Object.assign({}, IMAGE, e.params.material));
      const ang = e.imgRotate ? (e.angle != null ? e.angle : e.heading || 0) + e.imgOffset : 0;
      const cs = Math.cos(ang), sn = Math.sin(ang);
      const flip = e.flip == null ? 1 : e.flip;
      const fx = Math.sign(flip || 1) * Math.max(0.12, Math.abs(flip));
      const tilt = Math.sign(flip || 1) * Math.sqrt(Math.max(0, 1 - flip * flip)) * 1.4;
      const o = P.out, z = e.z, A = e.light, zd = z * 1000;
      const PW = px.w, PH = px.h, a = px.c;
      // Image pixels per cell, to find the neighbourhood a cell covers.
      const step = Math.max(1, Math.round((g.cwCss / Math.abs(w * fx)) * PW * 0.5));
      for (let row = P.r0; row <= P.r1; row++) {
        const dy = g.rowY[row] - e.y;
        for (let col = P.c0; col <= P.c1; col++) {
          const dx = g.colX[col] - e.x;
          const lx = (dx * cs + dy * sn) / (w * fx);
          const ly = (-dx * sn + dy * cs) / h;
          if (lx < -0.5 || lx > 0.5 || ly < -0.5 || ly > 0.5) continue;
          const sx = clamp(Math.floor((lx + 0.5) * PW), 1, PW - 2);
          const sy = clamp(Math.floor((ly + 0.5) * PH), 1, PH - 2);
          const i = sy * PW + sx;
          // Take the strongest coverage in the cell's footprint: thin lines stay.
          let cov = a[i];
          for (let k = -step; k <= step; k += step) {
            const xx = clamp(sx + k, 0, PW - 1), yy = clamp(sy + k, 0, PH - 1);
            cov = Math.max(cov, a[sy * PW + xx], a[yy * PW + sx]);
          }
          if (cov < 0.3) continue;
          const gx = (a[i + 1] - a[i - 1]) * 1.2, gy = (a[i + PW] - a[i - PW]) * 1.2;
          let nx = -gx * Math.sign(fx) + tilt, ny = -gy, nz = 1;
          const nn = Math.hypot(nx, ny, nz);
          nx /= nn; ny /= nn; nz /= nn;
          // Colour from the most opaque nearby pixel (edges keep their tint).
          let j = i;
          if (px.a[j] < 0.5) {
            for (let k = -step; k <= step; k++) {
              const t1 = sy * PW + clamp(sx + k, 0, PW - 1), t2 = clamp(sy + k, 0, PH - 1) * PW + sx;
              if (px.a[t1] > px.a[j]) j = t1;
              if (px.a[t2] > px.a[j]) j = t2;
            }
          }
          o[0] = px.r[j]; o[1] = px.g[j]; o[2] = px.b[j]; o[4] = 0;
          // Thin strokes and outlines read as direction glyphs, like the
          // engine's edge strokes: perpendicular to the coverage gradient.
          const gm = Math.hypot(gx, gy);
          if (e.params.strokes !== false && cov < 0.8 && gm > 0.3) {
            const ux = (gx * cs - gy * sn) * Math.sign(fx), uy = gx * sn + gy * cs;
            o[3] = dirChar(-uy / g.cwCss, -ux / g.chCss);
          } else o[3] = 0;
          P.surface(row * g.C + col, zd - a[i] * 4, nx * cs - ny * sn, nx * sn + ny * cs, nz, mid, z, A);
        }
      }
    },
  };
})(window.NT);
