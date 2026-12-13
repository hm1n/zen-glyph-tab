(function (NT) {
  'use strict';
  const settings = NT.settings;
  const s = settings.state;
  const themes = NT.themes.all();
  const stage = document.getElementById('stage');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer = null;
  try {
    renderer = new NT.Renderer(stage, { style: s.style, rowHeight: s.rowHeight, pixelSize: s.pixelSize });
    renderer.setStyle(s.style);
  } catch (err) {
    // No WebGL2: keep the page fully usable with a still background.
    console.warn('[new tab] rendering disabled:', err);
    document.documentElement.classList.add('no-gl');
  }
  const world = new NT.World({ reducedMotion });

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    if (renderer) renderer.resize(w, h, window.devicePixelRatio || 1);
    world.resize(w, h);
  }
  let resizeQueued = false;
  window.addEventListener('resize', () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => {
      resizeQueued = false;
      resize();
    });
  });
  resize();

  function initialTheme() {
    const last = NT.themes.get(s.lastTheme) || NT.themes.get(s.defaultTheme) || themes[0];
    if (s.themeOnOpen === 'random' && themes.length > 1) {
      const others = themes.filter((t) => t !== last);
      return others[(Math.random() * others.length) | 0];
    }
    if (s.themeOnOpen === 'cycle' && s.lastTheme) {
      return themes[(themes.indexOf(last) + 1) % themes.length];
    }
    return last;
  }

  let ui;
  function setTheme(theme, instant) {
    world.setTheme(theme, instant);
    if (renderer) renderer.setTheme(theme, instant);
    settings.set({ lastTheme: theme.id });
    if (ui) ui.markTheme(theme);
  }

  ui = NT.ui.init({
    world, settings, themes, setTheme,
    setVeils: (v) => renderer && renderer.setVeils(v),
    setStyle: (st) => renderer && renderer.setStyle(st),
  });
  setTheme(initialTheme(), true);

  const loop = new NT.Loop((dt) => {
    world.update(dt);
    if (renderer) renderer.frame(world, dt);
  }, { maxFps: s.maxFps });

  // Lower the frame rate while visible but unfocused (e.g. split view).
  window.addEventListener('blur', () => loop.setMaxFps(s.idleFps));
  window.addEventListener('focus', () => loop.setMaxFps(s.maxFps));

  // Adapt population if frames are expensive on this machine.
  setInterval(() => {
    if (!loop.running) return;
    if (loop.cost > 10 && world.quality > 0.4) world.setQuality(world.quality - 0.15);
  }, 2000);

  if (renderer) loop.start();
  NT.app = { world, renderer, loop, setTheme }; // handy for console tinkering
  requestAnimationFrame(() => stage.classList.add('ready'));
})(window.NT);
