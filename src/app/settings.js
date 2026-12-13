(function (NT) {
  'use strict';
  const KEY = 'nt.settings.v1';
  const SAVED = ['name', 'searchEngine', 'themeOnOpen', 'lastTheme', 'style'];

  function read() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch (_) {
      return {};
    }
  }

  const state = Object.assign({}, window.NT_CONFIG, read());

  NT.settings = {
    state,
    set(patch) {
      Object.assign(state, patch);
      const out = {};
      for (const k of SAVED) if (state[k] !== undefined) out[k] = state[k];
      try {
        localStorage.setItem(KEY, JSON.stringify(out));
      } catch (_) {
        /* storage may be unavailable in private windows */
      }
    },
  };
})(window.NT);
