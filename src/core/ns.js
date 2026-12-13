/* Global namespace and plugin registries.
 * Plain scripts (no modules) so the page also works from file:// in Firefox/Zen. */
(function () {
  'use strict';
  const NT = (window.NT = window.NT || {});
  NT.sprites = NT.sprites || {};
  NT.behaviors = NT.behaviors || {};
  NT.fields = NT.fields || {};

  const themes = [];
  NT.themes = {
    register(theme) {
      if (!theme || !theme.id || !Array.isArray(theme.species)) {
        throw new Error('Theme needs an id and a species list');
      }
      const i = themes.findIndex((t) => t.id === theme.id);
      if (i >= 0) themes[i] = theme;
      else themes.push(theme);
      return theme;
    },
    all: () => themes.slice(),
    get: (id) => themes.find((t) => t.id === id),
  };

  NT.resolve = function (registry, ref, kind) {
    if (typeof ref !== 'string') return ref;
    const found = registry[ref];
    if (!found) throw new Error('Unknown ' + kind + ': ' + ref);
    return found;
  };
})();
