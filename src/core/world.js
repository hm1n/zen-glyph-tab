/* The world owns entities, shared fields (pointer, UI obstacles, lures,
 * wind) and the theme lifecycle. It knows nothing about specific creatures:
 * every entity delegates motion to a behavior and drawing to a sprite. */
(function (NT) {
  'use strict';
  const { rand, range, clamp, damp, pickWeighted, lin, TAU } = NT.math;

  class World {
    constructor(opts) {
      opts = opts || {};
      this.w = 0;
      this.h = 0;
      this.t = 0;
      this.scale = 1;
      this.theme = null;
      this.entities = [];
      this.effects = [];
      this.lures = [];
      this.obstacles = [];
      this.pointer = { x: 0, y: 0, vx: 0, vy: 0, active: false, time: 0 };
      this.pointerRadius = 130;
      this.quality = 1;
      this.reducedMotion = !!opts.reducedMotion;
      this.motion = this.reducedMotion ? 0.45 : 1;
      this.calm = 0;
      this.calmTarget = 0;
      this.fieldAlpha = 1;
      this.particles = new NT.ParticlePool(360);
      // Shared environment signals. Creatures publish light and wakes; the
      // rest of the scene (particles, other creatures) reacts a frame later.
      this.lights = new Signals(16, 6);
      this.lightsNext = new Signals(16, 6);
      this.wakes = new Signals(96, 5);
      this.wakesNext = new Signals(96, 5);
      this.clock = 0;
      this.sched = new Map();
      this.tagged = new Map(); // tag -> live entities, rebuilt each update
      this.bursts = [];
      this.nextBurst = 0;
    }

    /* Nearest live entity carrying `tag` within `reach`, other than `self`. */
    nearestTagged(self, tag, reach, filter) {
      const list = this.tagged.get(tag);
      if (!list) return null;
      let best = null, bd = reach * reach;
      for (const o of list) {
        if (o === self || o.gone || o.alpha < 0.2) continue;
        if (filter && !filter(o)) continue;
        const d = (o.x - self.x) ** 2 + (o.y - self.y) ** 2;
        if (d < bd) { bd = d; best = o; }
      }
      return best;
    }

    /* An entity is eaten or otherwise removed with a small flurry of light. */
    consume(e, color) {
      e.gone = true;
      for (let i = 0; i < 5; i++) {
        this.particles.emit(e.x, e.y, rand(-14, 14), rand(-14, 10), rand(0.6, 1.4), e.z, color || '#bfe8ff', 1.6, 0.5);
      }
    }

    tagIndex() {
      for (const l of this.tagged.values()) l.length = 0;
      for (const e of this.entities) {
        const tags = e.def.tags;
        if (!tags || e.leaving) continue;
        for (const t of tags) {
          let l = this.tagged.get(t);
          if (!l) this.tagged.set(t, (l = []));
          l.push(e);
        }
      }
    }

    /* Bioluminescence or any light source: position, linear colour, reach. */
    addLight(x, y, r, g, b, R) { this.lightsNext.push6(x, y, r, g, b, R); }
    /* Water displaced by a moving body: position, velocity, reach. */
    addWake(x, y, vx, vy, R) { this.wakesNext.push5(x, y, vx, vy, R); }

    resize(w, h) {
      this.w = w;
      this.h = h;
      this.scale = clamp(Math.sqrt(w * h) / 1150, 0.86, 1.3);
      this.pointerRadius = 140 * this.scale;
      if (this.theme) this.rebalance(false);
    }

    setQuality(q) {
      this.quality = clamp(q, 0.35, 1);
      if (this.theme) this.rebalance(false);
    }

    setTheme(theme, instant) {
      if (this.theme === theme) return;
      if (instant) {
        this.entities.length = 0;
        this.particles.clear();
      } else {
        for (const e of this.entities) { e.leaving = true; e.fadeOut = 0.9; }
        this.fieldAlpha = 0;
      }
      this.theme = theme;
      this.accent = lin(theme.accent);
      this.rebalance(true);
      this.planVisits(theme);
    }

    /* Visiting species are not kept on screen. Each one arrives on its own
     * schedule, stays a while and leaves, so the scene breathes between
     * crowded and empty. One random visitor is due soon after opening, and
     * some may already be there, so every new tab starts differently. */
    planVisits(theme) {
      this.sched.clear();
      const visits = theme.species.filter((d) => d.visit);
      this.nextBurst = this.clock + range(theme.bursts && theme.bursts.first, [15, 35]);
      if (!visits.length) return;
      const lead = pickWeighted(visits.map((d) => ({ d, w: d.visit.lead == null ? 1 : d.visit.lead }))).d;
      for (const d of visits) {
        const v = d.visit;
        if (Math.random() < (v.present || 0)) this.visit(d, true);
        this.sched.set(d, this.clock + (d === lead ? rand(1.2, 3.5) : range(v.first, [10, 30])));
      }
    }

    visit(def, already) {
      const v = def.visit;
      const mode = already && v.mode !== 'edge' ? 'emerge' : Array.isArray(v.mode) ? v.mode[(Math.random() * v.mode.length) | 0] : v.mode || 'emerge';
      const lead = this.spawn(def, false, null, { visitor: true, mode, already });
      // Schooling species arrive together around the first one.
      const n = v.group ? Math.round(range(v.group)) : 1;
      for (let i = 1; i < n; i++) {
        const e = this.spawn(def, false, null, { visitor: true, mode, already, at: lead });
        e.stay = lead.stay + rand(-3, 3);
      }
      return lead;
    }

    targetCount(def) {
      const area = (this.w * this.h) / 1e6;
      const k = this.quality * (this.reducedMotion ? 0.65 : 1);
      const n = Math.round((def.density || 0) * area * k);
      return clamp(n, Math.ceil((def.min || 0) * k), def.max == null ? 999 : def.max);
    }

    rebalance(fresh) {
      for (const def of this.theme.species) {
        if (def.visit) continue;
        const target = this.targetCount(def);
        const active = this.entities.filter((e) => e.def === def && !e.leaving);
        for (let i = active.length; i < target; i++) active.push(this.spawn(def, fresh, active));
        for (let i = target; i < active.length; i++) active[i].leaving = true;
      }
    }

    /* Best-candidate placement: of a few random spots, take the one furthest
     * from its siblings, so the first frame is evenly composed, not clumped. */
    place(siblings) {
      let bx = rand(0, this.w), by = rand(0, this.h), bd = -1;
      if (!siblings.length) return [bx, by];
      for (let k = 0; k < 10; k++) {
        const x = rand(0, this.w), y = rand(0, this.h);
        let d = 1e18;
        for (const s of siblings) {
          const dd = (s.x - x) ** 2 + (s.y - y) ** 2;
          if (dd < d) d = dd;
        }
        if (d > bd) { bd = d; bx = x; by = y; }
      }
      return [bx, by];
    }

    spawn(def, fresh, siblings, opts) {
      opts = opts || {};
      const e = {
        def,
        params: def.params || {},
        behavior: NT.resolve(NT.behaviors, def.behavior, 'behavior'),
        sprite: NT.resolve(NT.sprites, def.sprite, 'sprite'),
        variant: def.variants ? pickWeighted(def.variants) : null,
        x: 0, y: 0,
        z: range(def.depth, [0, 1]),
        seed: Math.random(),
        alpha: 0,
        fadeIn: fresh ? rand(0.6, 1.8) : 1.4,
        fadeOut: 0.9,
        leaving: false,
        age: 0,
      };
      // Farther means smaller, slower, dimmer: the main depth cue.
      e.depthK = 1 - e.z * (def.depthScale == null ? 0.38 : def.depthScale);
      e.size = range(def.size, 40) * this.scale * e.depthK;
      if (opts.visitor) {
        const v = def.visit;
        e.visitor = true;
        e.mode = opts.mode;
        e.stay = range(v.stay, [30, 60]);
        e.fadeIn = opts.already ? rand(1.5, 3) : range(v.fadeIn, [3, 6]);
        e.fadeOut = range(v.fadeOut, [3, 6]);
        if (opts.at) {
          const a = rand(0, Math.PI * 2), r = rand(10, 70) * this.scale;
          e.x = opts.at.x + Math.cos(a) * r;
          e.y = opts.at.y + Math.sin(a) * r * 0.6;
          if (opts.at.heading != null) e.heading = opts.at.heading + rand(-0.2, 0.2);
        } else if (opts.mode === 'edge') this.placeAtEdge(e);
        else [e.x, e.y] = this.placeOpen(e.size * 0.5);
        e.inside = opts.mode !== 'edge';
      } else {
        [e.x, e.y] = this.place(siblings || []);
      }
      e.behavior.init(e, this);
      if (e.sprite.init) e.sprite.init(e, this);
      this.entities.push(e);
      return e;
    }

    /* Just outside a side edge, heading in. Long bodies trail off screen. */
    placeAtEdge(e) {
      const left = Math.random() < 0.5;
      const m = 30 * this.scale;
      e.x = left ? -m : this.w + m;
      e.y = rand(0.18, 0.82) * this.h;
      e.heading = (left ? 0 : Math.PI) + rand(-0.3, 0.3);
    }

    /* Open water: the spot furthest from UI panels and other creatures. */
    placeOpen(pad) {
      const others = this.entities.filter((o) => o.visitor && !o.leaving);
      let bx = this.w / 2, by = this.h / 2, bd = -1;
      for (let k = 0; k < 14; k++) {
        const x = rand(0.1, 0.9) * this.w, y = rand(0.12, 0.88) * this.h;
        let d = 1e9;
        for (const r of this.obstacles) {
          const dx = Math.max(r.x - x, 0, x - (r.x + r.w)), dy = Math.max(r.y - y, 0, y - (r.y + r.h));
          d = Math.min(d, Math.hypot(dx, dy) * 1.4);
        }
        for (const o of others) d = Math.min(d, Math.hypot(o.x - x, o.y - y));
        d += rand(0, pad);
        if (d > bd) { bd = d; bx = x; by = y; }
      }
      return [bx, by];
    }

    impulse(x, y) {
      this.lures.push({ x, y, age: 0, life: 4.5 });
      if (this.lures.length > 4) this.lures.shift();
      this.effects.push({ x, y, age: 0, life: 1.8 });
      for (const e of this.entities) {
        if (!e.leaving && e.behavior.onImpulse) e.behavior.onImpulse(e, x, y, this);
      }
    }

    nearestLure(x, y, reach) {
      let best = null, bd = reach;
      for (const l of this.lures) {
        const d = Math.hypot(l.x - x, l.y - y);
        if (d < bd) {
          bd = d;
          best = l;
        }
      }
      return best;
    }

    /* Shared, slowly gusting wind so loose objects move as one weather. */
    wind(y) {
      const t = this.t;
      return (
        Math.sin(t * 0.11) * 0.55 +
        Math.sin(t * 0.29 + 1.7) * 0.3 +
        Math.sin(t * 0.73 + y * 0.004) * 0.15
      );
    }

    update(rawDt) {
      this.clock += rawDt;
      let sw = this.wakes;
      this.wakes = this.wakesNext;
      this.wakesNext = sw;
      sw.n = 0;
      this.calm = damp(this.calm, this.calmTarget, 3, rawDt);
      this.fieldAlpha = Math.min(1, this.fieldAlpha + rawDt / 1.2);
      const dt = rawDt * this.motion * (1 - this.calm * 0.3);
      this.t += dt;

      const p = this.pointer;
      p.vx = damp(p.vx, 0, 5, rawDt);
      p.vy = damp(p.vy, 0, 5, rawDt);

      for (let i = this.lures.length - 1; i >= 0; i--) {
        const l = this.lures[i];
        l.age += rawDt;
        if (l.age > l.life) this.lures.splice(i, 1);
      }
      for (let i = this.effects.length - 1; i >= 0; i--) {
        const f = this.effects[i];
        f.age += rawDt;
        if (f.age > f.life) this.effects.splice(i, 1);
      }

      this.runVisits();
      this.tagIndex();
      this.runBursts(rawDt);

      const ents = this.entities;
      for (let i = ents.length - 1; i >= 0; i--) {
        const e = ents[i];
        e.age += dt;
        e.behavior.update(e, dt, this);
        if (e.sprite.update) e.sprite.update(e, dt, this);
        if (e.visitor && !e.leaving && e.age > e.stay) {
          // Travellers swim off screen; the rest sink back into the dark.
          if (e.mode === 'edge' && e.age < e.stay + 90) e.exiting = true;
          else e.leaving = true;
        }
        if (e.gone) {
          ents.splice(i, 1);
        } else if (e.leaving) {
          e.alpha -= rawDt / e.fadeOut;
          if (e.alpha <= 0) ents.splice(i, 1);
        } else if (e.alpha < 1) {
          e.alpha = Math.min(1, e.alpha + rawDt / e.fadeIn);
        }
      }
      this.particles.update(dt);
    }

    /* Sudden light: somewhere in the dark, something flashes and scatters
     * a cloud of glowing sparks, then it is dark again. */
    runBursts(dt) {
      const B = this.theme && this.theme.bursts;
      if (!B) return;
      if (this.clock > this.nextBurst) {
        this.nextBurst = this.clock + range(B.gap, [25, 60]);
        const [x, y] = this.placeOpen(100);
        this.bursts.push({ x, y, age: 0, life: rand(2.2, 3.4), color: B.colors[(Math.random() * B.colors.length) | 0], z: rand(0.2, 0.8) });
      }
      for (let i = this.bursts.length - 1; i >= 0; i--) {
        const b = this.bursts[i];
        b.age += dt;
        if (b.age < 0.5 && Math.random() < dt * 40) {
          const a = rand(0, Math.PI * 2), sp = rand(8, 40) * this.scale;
          this.particles.emit(b.x, b.y, Math.cos(a) * sp, Math.sin(a) * sp * 0.7, rand(1.2, 2.6), b.z, b.color, 1.1, rand(0.5, 1));
        }
        if (b.age > b.life) this.bursts.splice(i, 1);
      }
    }

    runVisits() {
      if (!this.sched.size) return;
      for (const [d, at] of this.sched) {
        if (this.clock < at) continue;
        const v = d.visit;
        let n = 0;
        for (const e of this.entities) if (e.def === d && !e.leaving) n++;
        const max = Math.max(1, Math.round((v.max || 1) * (this.quality < 0.7 ? 0.5 : 1)));
        if (n < max) {
          this.visit(d);
          this.sched.set(d, this.clock + range(v.gap, [20, 50]));
        } else {
          this.sched.set(d, this.clock + rand(4, 10));
        }
      }
    }

    draw(P) {
      const sl = this.lights;
      this.lights = this.lightsNext;
      this.lightsNext = sl;
      sl.n = 0;
      P.lights = this.lights;
      const calmK = 1 - this.calm * 0.35;
      const ents = this.entities;
      for (let i = 0; i < ents.length; i++) {
        const e = ents[i];
        if (e.alpha <= 0) continue;
        e.light = e.alpha * calmK;
        e.sprite.draw(P, e, this);
      }
      this.particles.draw(P, calmK);
      for (const b of this.bursts) {
        const k = b.age < 0.15 ? b.age / 0.15 : Math.exp(-(b.age - 0.15) * 1.8);
        const c = lin(b.color), I = k * 0.8 * (1 - b.z * 0.5);
        this.addLight(b.x, b.y, c[0] * I, c[1] * I, c[2] * I, 260 * this.scale);
        P.glow(b.x, b.y, c[0] * I * 0.3, c[1] * I * 0.3, c[2] * I * 0.3);
      }
      this.drawRipples(P);
    }

    /* Click ripples: rings of direction glyphs, tinted with the theme accent. */
    drawRipples(P) {
      if (!this.effects.length) return;
      if (this.theme && this.theme.ripples === false) {
        // No rings: a brief, soft light instead, which nearby particles catch.
        const a = this.accent;
        for (const f of this.effects) {
          const k = Math.exp(-f.age * 2.6) * 0.5;
          this.addLight(f.x, f.y, a[0] * k, a[1] * k, a[2] * k, 200 * this.scale);
        }
        return;
      }
      const mid = P.mat('ripple', { ramp: '.-~=', sat: 1.3, overrideMin: 0, emissive: true });
      const a = this.accent;
      const g = P.g;
      for (const f of this.effects) {
        const k = f.age / f.life;
        for (let ring = 0; ring < 2; ring++) {
          const rk = k - ring * 0.16;
          if (rk <= 0) continue;
          const R = 10 + rk * 190 * this.scale;
          const I = (1 - rk) * (1 - rk) * 0.9;
          const steps = Math.max(12, Math.ceil((TAU * R) / (g.cwCss * 0.8)));
          for (let s = 0; s < steps; s++) {
            const th = (s / steps) * TAU;
            const x = f.x + Math.cos(th) * R, y = f.y + Math.sin(th) * R * 0.8;
            const ch = NT.math.dirChar(-Math.sin(th) / g.cwCss, -Math.cos(th) * 0.8 / g.chCss);
            P.point(x, y, mid, 0.2, 1, a[0] * I, a[1] * I, a[2] * I, ch);
          }
        }
      }
    }
  }

  /* Fixed-size float records, reused every frame without allocation. */
  class Signals {
    constructor(max, stride) {
      this.max = max;
      this.s = stride;
      this.a = new Float32Array(max * stride);
      this.n = 0;
    }
    push5(a, b, c, d, e) {
      if (this.n >= this.max) return;
      const o = this.n++ * this.s, A = this.a;
      A[o] = a; A[o + 1] = b; A[o + 2] = c; A[o + 3] = d; A[o + 4] = e;
    }
    push6(a, b, c, d, e, f) {
      if (this.n >= this.max) return;
      const o = this.n++ * this.s, A = this.a;
      A[o] = a; A[o + 1] = b; A[o + 2] = c; A[o + 3] = d; A[o + 4] = e; A[o + 5] = f;
    }
  }

  NT.World = World;
})(window.NT);
