/* Shared, cached assets. Images are decoded once and kept as small linear
 * colour + alpha planes that sprites can sample per cell. */
(function (NT) {
  'use strict';
  const pixels = new Map();
  const MAX = 48;

  NT.assets = {
    svg(markup) {
      return 'data:image/svg+xml,' + encodeURIComponent(markup);
    },

    /* Returns a record that fills in once the image has loaded. */
    pixels(src) {
      let rec = pixels.get(src);
      if (rec) return rec;
      rec = { ready: false, w: 1, h: 1 };
      pixels.set(src, rec);
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        const k = MAX / Math.max(img.naturalWidth || MAX, img.naturalHeight || MAX);
        const w = Math.max(3, Math.round((img.naturalWidth || MAX) * k));
        const h = Math.max(3, Math.round((img.naturalHeight || MAX) * k));
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        const ctx = cv.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        const d = ctx.getImageData(0, 0, w, h).data;
        const n = w * h;
        rec.r = new Float32Array(n); rec.g = new Float32Array(n); rec.b = new Float32Array(n); rec.a = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          const al = d[i * 4 + 3] / 255;
          // Un-premultiply edge pixels so outlines keep their colour.
          const un = al > 0.01 ? 1 : 0;
          rec.r[i] = Math.pow(d[i * 4] / 255, 2.2) * un;
          rec.g[i] = Math.pow(d[i * 4 + 1] / 255, 2.2) * un;
          rec.b[i] = Math.pow(d[i * 4 + 2] / 255, 2.2) * un;
          rec.a[i] = al;
        }
        // Coverage: a 3x3 box-filtered alpha, so thin strokes survive sampling
        // at cell resolution and give a smooth gradient for normals and edges.
        rec.c = new Float32Array(n);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          let s = 0, k = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx, yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
            s += rec.a[yy * w + xx]; k++;
          }
          rec.c[y * w + x] = s / k;
        }
        rec.w = w;
        rec.h = h;
        rec.ready = true;
      };
      img.src = src;
      return rec;
    },
  };
})(window.NT);
