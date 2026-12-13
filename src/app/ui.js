/* Functional UI: theme switcher, greeting, search, settings, and the
 * bridge that feeds pointer and panel geometry into the world. */
(function (NT) {
  'use strict';
  const lang = (navigator.language || 'en').toLowerCase().startsWith('ko') ? 'ko' : 'en';
  const STR = {
    en: {
      placeholder: 'Search or enter address',
      greet: ['Still up', 'Good morning', 'Good afternoon', 'Good evening', 'Good night'],
      withName: (g, n) => `${g}, ${n}`,
      settings: 'Settings', name: 'Your name', engine: 'Search engine',
      onOpen: 'Theme on new tab', last: 'Keep last used', random: 'Random', cycle: 'Next in order',
      style: 'Style', ascii: 'ASCII', pixel: 'Pixel',
      hint: 'Click empty space to interact. Press [ and ] to switch themes.',
    },
    ko: {
      placeholder: '검색어 또는 주소 입력',
      greet: ['아직 깨어 있네요', '좋은 아침이에요', '좋은 오후예요', '좋은 저녁이에요', '편안한 밤 보내세요'],
      withName: (g, n) => `${g}, ${n}님`,
      settings: '설정', name: '이름', engine: '검색 엔진',
      onOpen: '새 탭을 열 때 테마', last: '마지막 테마 유지', random: '무작위', cycle: '순서대로',
      style: '스타일', ascii: 'ASCII', pixel: '픽셀',
      hint: '빈 곳을 클릭해 보세요. [ 와 ] 키로 테마를 바꿀 수 있어요.',
    },
  };
  const T = STR[lang];
  const $ = (id) => document.getElementById(id);
  const label = (theme) => (typeof theme.label === 'string' ? theme.label : theme.label[lang] || theme.label.en);

  function greeting(name) {
    const h = new Date().getHours();
    const g = T.greet[h < 5 ? 0 : h < 11 ? 1 : h < 17 ? 2 : h < 22 ? 3 : 4];
    return name ? T.withName(g, name) : g;
  }

  function looksLikeUrl(q) {
    if (/\s/.test(q)) return false;
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(q) || /^about:/i.test(q)) return true;
    return /^(localhost|\d{1,3}(\.\d{1,3}){3}|([a-z0-9-]+\.)+[a-z]{2,})(:\d+)?(\/.*)?$/i.test(q);
  }

  NT.ui = {
    init({ world, settings, themes, setTheme, setVeils, setStyle }) {
      const s = settings.state;
      document.documentElement.lang = lang;

      /* Theme switcher */
      const nav = $('themes').querySelector('.themes-track');
      const pills = new Map();
      for (const th of themes) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pill';
        b.style.setProperty('--dot', th.accent);
        b.innerHTML = '<i></i><span></span>';
        b.lastChild.textContent = label(th);
        b.addEventListener('click', () => setTheme(th));
        nav.append(b);
        pills.set(th.id, b);
      }
      const lens = nav.querySelector('.lens');
      let activePill = null;
      const placeLens = () => {
        if (!activePill) return;
        lens.style.width = activePill.offsetWidth + 'px';
        lens.style.transform = `translateX(${activePill.offsetLeft}px)`;
      };
      const markTheme = (th) => {
        for (const [id, b] of pills) b.setAttribute('aria-pressed', String(id === th.id));
        activePill = pills.get(th.id);
        placeLens();
        activePill.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        document.documentElement.style.setProperty('--accent', th.accent);
        document.documentElement.style.setProperty('--page-bg', th.palette.bg);
      };

      /* Greeting follows the time of day; refreshed on minute boundaries. */
      const tick = () => {
        $('greeting').textContent = greeting(s.name);
        setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
      };
      tick();

      /* Search */
      const input = $('q');
      input.placeholder = T.placeholder;
      $('search').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const q = input.value.trim();
        if (!q) return;
        if (looksLikeUrl(q)) {
          location.href = /^[a-z][a-z0-9+.-]*:/i.test(q) && !/^localhost:/i.test(q) ? q : 'https://' + q;
        } else {
          const eng = s.engines[s.searchEngine] || s.engines.google;
          location.href = eng.url.replace('%s', encodeURIComponent(q));
        }
      });
      input.addEventListener('focus', () => (world.calmTarget = 1));
      input.addEventListener('blur', () => (world.calmTarget = 0));

      /* Keyboard: type anywhere to search, [ ] to switch themes. */
      const isTyping = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA');
      document.addEventListener('keydown', (ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
        const typing = isTyping(document.activeElement);
        if (ev.key === 'Escape') {
          if (!panel.hidden) togglePanel(false);
          else if (typing) document.activeElement.blur();
          return;
        }
        if (typing) return;
        if (ev.key === '[' || ev.key === ']') {
          const i = themes.indexOf(world.theme);
          const d = ev.key === ']' ? 1 : -1;
          setTheme(themes[(i + d + themes.length) % themes.length]);
          ev.preventDefault();
        } else if (ev.key === '/') {
          input.focus();
          ev.preventDefault();
        } else if (ev.key.length === 1) {
          input.focus();
        }
      });

      /* Settings panel */
      const panel = $('panel');
      const toggle = $('settings-toggle');
      toggle.setAttribute('aria-label', T.settings);
      toggle.title = T.settings;
      $('lbl-name').textContent = T.name;
      $('lbl-engine').textContent = T.engine;
      $('lbl-open').textContent = T.onOpen;
      $('lbl-style').textContent = T.style;
      $('hint').textContent = T.hint;
      const fName = $('f-name'), fEngine = $('f-engine'), fOpen = $('f-open'), fStyle = $('f-style');
      for (const k of ['ascii', 'pixel']) fStyle.add(new Option(T[k], k));
      fStyle.value = s.style;
      fStyle.addEventListener('change', () => {
        settings.set({ style: fStyle.value });
        setStyle(fStyle.value);
      });
      fName.value = s.name || '';
      for (const [id, eng] of Object.entries(s.engines)) fEngine.add(new Option(eng.label, id));
      fEngine.value = s.searchEngine;
      for (const k of ['last', 'random', 'cycle']) fOpen.add(new Option(T[k], k));
      fOpen.value = s.themeOnOpen;
      fName.addEventListener('input', () => {
        settings.set({ name: fName.value.trim() });
        $('greeting').textContent = greeting(s.name);
      });
      fEngine.addEventListener('change', () => settings.set({ searchEngine: fEngine.value }));
      fOpen.addEventListener('change', () => settings.set({ themeOnOpen: fOpen.value }));

      const togglePanel = (open) => {
        panel.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        updateObstacles();
      };
      toggle.addEventListener('click', () => togglePanel(panel.hidden));
      document.addEventListener('pointerdown', (ev) => {
        if (!panel.hidden && !ev.target.closest('.corner')) togglePanel(false);
      });

      /* Glass catches light where the pointer is. */
      const glass = [...document.querySelectorAll('.glass')];
      let glassQueued = false, gx = -1e4, gy = -1e4;
      const lightGlass = () => {
        glassQueued = false;
        for (const el of glass) {
          if (!el.offsetParent) continue;
          const r = el.getBoundingClientRect();
          const dx = Math.max(r.left - gx, 0, gx - r.right), dy = Math.max(r.top - gy, 0, gy - r.bottom);
          const near = Math.max(0, 1 - Math.hypot(dx, dy) / 220);
          el.style.setProperty('--mx', gx - r.left + 'px');
          el.style.setProperty('--my', gy - r.top + 'px');
          el.style.setProperty('--hl', (0.35 + near * 0.65).toFixed(2));
        }
      };
      window.addEventListener('pointermove', (ev) => {
        gx = ev.clientX; gy = ev.clientY;
        if (!glassQueued) { glassQueued = true; requestAnimationFrame(lightGlass); }
      }, { passive: true });
      window.addEventListener('resize', placeLens);
      if (document.fonts) document.fonts.ready.then(placeLens);

      /* Pointer and clicks feed the world. */
      const p = world.pointer;
      window.addEventListener('pointermove', (ev) => {
        const now = performance.now();
        if (p.active) {
          const dtm = Math.max(16, now - p.time);
          p.vx = ((ev.clientX - p.x) / dtm) * 1000;
          p.vy = ((ev.clientY - p.y) / dtm) * 1000;
        }
        p.x = ev.clientX;
        p.y = ev.clientY;
        p.time = now;
        p.active = ev.pointerType === 'mouse' || ev.pressure > 0;
      }, { passive: true });
      document.documentElement.addEventListener('pointerleave', () => (p.active = false));
      window.addEventListener('blur', () => (p.active = false));
      window.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0 || ev.target.closest('.ui-block, button, input, select, a')) return;
        world.impulse(ev.clientX, ev.clientY);
        if (ev.pointerType !== 'mouse') setTimeout(() => (p.active = false), 400);
      });

      /* UI panels are soft obstacles creatures tend to swim around. */
      const blocks = document.querySelectorAll('.ui-block');
      function updateObstacles() {
        const pad = 6;
        world.obstacles = [];
        const veils = [];
        for (const el of blocks) {
          if (el.hidden || !el.offsetParent) continue;
          const r = el.getBoundingClientRect();
          // Glass panes are only lightly avoided, so creatures drift behind them.
          const k = parseFloat(el.dataset.avoid || '1');
          world.obstacles.push({ x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2, k });
          // Text sits on the scene directly, so dim what is behind it.
          const vk = parseFloat(el.dataset.veil || '0.5');
          veils.push({ x: r.left - 10, y: r.top - 6, w: r.width + 20, h: r.height + 12, k: vk, soft: 22 });
        }
        setVeils(veils);
      }
      if ('ResizeObserver' in window) {
        const ro = new ResizeObserver(updateObstacles);
        for (const el of blocks) ro.observe(el);
      }
      window.addEventListener('resize', updateObstacles);
      updateObstacles();

      return { markTheme };
    },
  };
})(window.NT);
