/* GPU back end, ported from the ASCII render engine.
 *
 * 1. Glyph pass: one full-screen triangle; each fragment finds its cell, reads
 *    colour + glyph from a cell texture and samples a glyph atlas. In the
 *    "pixel" style the glyph is replaced by a rounded block whose size follows
 *    the cell's level on its ramp.
 * 2. Bloom: bright-pass downsample to quarter size, two separable blurs.
 * 3. Composite: theme background + scene + bloom, with a soft vignette. */
(function (NT) {
  'use strict';
  const FONT = 'Menlo, "SF Mono", Monaco, Consolas, "DejaVu Sans Mono", "Courier New", monospace';
  const ATLAS_COLS = 16, ATLAS_ROWS = 6;
  const PAD = 2;

  const VS = `#version 300 es
layout(location=0) in vec2 p;
void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

  const FS_GLYPH = `#version 300 es
precision highp float;
uniform sampler2D uCell, uAux, uAtlas;
uniform vec2 uCellPx, uGrid, uOffset, uRes, uAtlasSize;
uniform float uPad, uStyle;
out vec4 o;
void main(){
  vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uOffset;
  vec2 cf = frag / uCellPx;
  vec2 cell = floor(cf);
  vec3 col = vec3(0.0);
  if (cell.x >= 0.0 && cell.y >= 0.0 && cell.x < uGrid.x && cell.y < uGrid.y) {
    ivec2 ic = ivec2(cell);
    vec4 c = texelFetch(uCell, ic, 0);
    vec4 a = texelFetch(uAux, ic, 0);
    float s = a.r;
    float g = floor(c.a * 255.0 + 0.5);
    if (g > 0.5 && s > 0.01) {
      if (uStyle > 0.5) {
        // Rounded block, sized by level and depth scale.
        float size = mix(0.42, 0.9, a.g) * s;
        vec2 q = abs(cf - cell - 0.5) * 2.0;
        float rad = 0.28;
        vec2 d = max(q - (size - rad), 0.0);
        float sdf = length(d) - rad;
        float px = 2.0 / uCellPx.x;
        col = c.rgb * (1.0 - smoothstep(-px, px, sdf));
      } else {
        vec2 l = (cf - cell - 0.5) / s + 0.5;
        if (l.x >= 0.0 && l.y >= 0.0 && l.x <= 1.0 && l.y <= 1.0) {
          vec2 gc = vec2(mod(g, ${ATLAS_COLS}.0), floor(g / ${ATLAS_COLS}.0));
          vec2 px = gc * (uCellPx + 2.0 * uPad) + uPad + l * uCellPx;
          col = c.rgb * texture(uAtlas, px / uAtlasSize).r;
        }
      }
    }
  }
  o = vec4(col, 1.0);
}`;

  const FS_DOWN = `#version 300 es
precision highp float;
uniform sampler2D uSrc; uniform vec2 uDst; uniform vec2 uTexel;
out vec4 o;
void main(){
  vec2 uv = gl_FragCoord.xy / uDst;
  vec3 c = texture(uSrc, uv + uTexel * vec2(-1.0,-1.0)).rgb + texture(uSrc, uv + uTexel * vec2(1.0,-1.0)).rgb
         + texture(uSrc, uv + uTexel * vec2(-1.0, 1.0)).rgb + texture(uSrc, uv + uTexel * vec2(1.0, 1.0)).rgb;
  c *= 0.25;
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  o = vec4(c * smoothstep(0.06, 0.5, l), 1.0);
}`;

  const FS_BLUR = `#version 300 es
precision highp float;
uniform sampler2D uSrc; uniform vec2 uDst; uniform vec2 uDir;
out vec4 o;
void main(){
  vec2 uv = gl_FragCoord.xy / uDst;
  vec3 c = texture(uSrc, uv).rgb * 0.227027;
  c += (texture(uSrc, uv + uDir * 1.3846).rgb + texture(uSrc, uv - uDir * 1.3846).rgb) * 0.3162162;
  c += (texture(uSrc, uv + uDir * 3.2308).rgb + texture(uSrc, uv - uDir * 3.2308).rgb) * 0.0702703;
  o = vec4(c, 1.0);
}`;

  const FS_COMP = `#version 300 es
precision highp float;
uniform sampler2D uScene, uBloom; uniform vec2 uRes; uniform vec3 uBg; uniform float uBloomK;
out vec4 o;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 q = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  // A faint lift towards the upper middle keeps the background from reading flat.
  vec3 bg = uBg * (1.0 + 0.55 * exp(-dot(q - vec2(0.0, 0.18), q - vec2(0.0, 0.18)) * 2.2));
  vec3 col = bg + texture(uScene, uv).rgb + texture(uBloom, uv).rgb * uBloomK;
  col *= mix(0.6, 1.0, 1.0 - smoothstep(0.45, 1.15, length(q)));
  // Dither away 8-bit banding in the dark gradients.
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  o = vec4(col + (n - 0.5) / 255.0, 1.0);
}`;

  class GLView {
    constructor(canvas) {
      const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: 'low-power' });
      if (!gl) throw new Error('WebGL2 is not available');
      this.gl = gl;
      this.pGlyph = this.program(FS_GLYPH);
      this.pDown = this.program(FS_DOWN);
      this.pBlur = this.program(FS_BLUR);
      this.pComp = this.program(FS_COMP);
      this.loc = new Map();
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.texCell = this.texture(gl.NEAREST);
      this.texAux = this.texture(gl.NEAREST);
      this.texAtlas = this.texture(gl.LINEAR);
      this.style = 0;
      this.bg = [0, 0, 0];
      this.bloomK = 0.85;
    }

    static measure(fontPx) {
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.font = `${fontPx}px ${FONT}`;
      return ctx.measureText('M').width;
    }

    resize(W, H, cw, ch, C, R, offX, offY, fontPx) {
      const gl = this.gl;
      this.dims = { W, H, cw, ch, C, R, offX, offY };
      const cv = document.createElement('canvas');
      cv.width = this.atlasW = ATLAS_COLS * (cw + PAD * 2);
      cv.height = this.atlasH = ATLAS_ROWS * (ch + PAD * 2);
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = '#fff';
      ctx.font = `${fontPx}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let code = 33; code < 127; code++) {
        const i = code - 32;
        const x = (i % ATLAS_COLS) * (cw + PAD * 2) + PAD + cw / 2;
        const y = Math.floor(i / ATLAS_COLS) * (ch + PAD * 2) + PAD + ch / 2 + fontPx * 0.04;
        ctx.fillText(String.fromCharCode(code), x, y);
      }
      gl.bindTexture(gl.TEXTURE_2D, this.texAtlas);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      for (const t of [this.texCell, this.texAux]) {
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, C, R, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      }
      for (const t of [this.scene, this.bloomA, this.bloomB]) if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }
      this.scene = this.target(W, H);
      const bw = Math.max(1, Math.floor(W / 4)), bh = Math.max(1, Math.floor(H / 4));
      this.bloomA = this.target(bw, bh);
      this.bloomB = this.target(bw, bh);
    }

    upload(cells, aux) {
      const gl = this.gl, { C, R } = this.dims;
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.bindTexture(gl.TEXTURE_2D, this.texCell);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, C, R, gl.RGBA, gl.UNSIGNED_BYTE, cells);
      gl.bindTexture(gl.TEXTURE_2D, this.texAux);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, C, R, gl.RGBA, gl.UNSIGNED_BYTE, aux);
    }

    draw() {
      const gl = this.gl, d = this.dims;
      this.bind(this.scene);
      gl.useProgram(this.pGlyph);
      this.tex(this.pGlyph, 'uCell', this.texCell, 0);
      this.tex(this.pGlyph, 'uAux', this.texAux, 1);
      this.tex(this.pGlyph, 'uAtlas', this.texAtlas, 2);
      this.u2(this.pGlyph, 'uCellPx', d.cw, d.ch);
      this.u2(this.pGlyph, 'uGrid', d.C, d.R);
      this.u2(this.pGlyph, 'uOffset', d.offX, d.offY);
      this.u2(this.pGlyph, 'uRes', d.W, d.H);
      this.u2(this.pGlyph, 'uAtlasSize', this.atlasW, this.atlasH);
      gl.uniform1f(this.u(this.pGlyph, 'uPad'), PAD);
      gl.uniform1f(this.u(this.pGlyph, 'uStyle'), this.style);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      this.bind(this.bloomA);
      gl.useProgram(this.pDown);
      this.tex(this.pDown, 'uSrc', this.scene.tex, 0);
      this.u2(this.pDown, 'uDst', this.bloomA.w, this.bloomA.h);
      this.u2(this.pDown, 'uTexel', 1 / d.W, 1 / d.H);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.useProgram(this.pBlur);
      for (const spread of [1, 2.2]) {
        this.blur(this.bloomA, this.bloomB, spread / this.bloomA.w, 0);
        this.blur(this.bloomB, this.bloomA, 0, spread / this.bloomA.h);
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, d.W, d.H);
      gl.useProgram(this.pComp);
      this.tex(this.pComp, 'uScene', this.scene.tex, 0);
      this.tex(this.pComp, 'uBloom', this.bloomA.tex, 1);
      this.u2(this.pComp, 'uRes', d.W, d.H);
      gl.uniform3f(this.u(this.pComp, 'uBg'), this.bg[0], this.bg[1], this.bg[2]);
      gl.uniform1f(this.u(this.pComp, 'uBloomK'), this.bloomK);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    blur(src, dst, dx, dy) {
      this.bind(dst);
      this.tex(this.pBlur, 'uSrc', src.tex, 0);
      this.u2(this.pBlur, 'uDst', dst.w, dst.h);
      this.u2(this.pBlur, 'uDir', dx, dy);
      this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
    }

    bind(t) {
      this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, t.fbo);
      this.gl.viewport(0, 0, t.w, t.h);
    }

    u(p, name) {
      const key = p.__id + name;
      let l = this.loc.get(key);
      if (l === undefined) {
        l = this.gl.getUniformLocation(p, name);
        this.loc.set(key, l);
      }
      return l;
    }

    tex(p, name, t, unit) {
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(this.u(p, name), unit);
    }

    u2(p, name, a, b) {
      this.gl.uniform2f(this.u(p, name), a, b);
    }

    texture(filter) {
      const gl = this.gl;
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }

    target(w, h) {
      const gl = this.gl;
      const tex = this.texture(gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return { tex, fbo, w, h };
    }

    program(fs) {
      const gl = this.gl;
      const sh = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader error');
        return s;
      };
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      gl.bindAttribLocation(p, 0, 'p');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link error');
      p.__id = (GLView._pid = (GLView._pid || 0) + 1) + ':';
      return p;
    }
  }

  NT.GLView = GLView;
})(window.NT);
