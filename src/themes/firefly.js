NT.themes.register({
  id: 'firefly',
  label: { en: 'Fireflies', ko: '반딧불' },
  accent: '#d8ef6a',
  palette: { bg: '#010302' },
  light: {
    dir: [0.3, -0.8, 0.5],
    key: '#9db0ff', keyI: 0.2,
    amb: '#0a120d', ambI: 0.4,
    rim: '#7f9cff', rimI: 0.2,
    haze: '#010302', hazeAmt: 0.5,
  },
  field: { type: 'grass', color: '#1c3d24', star: '#a8b8e0', height: 110 },
  glow: { rx: 7, ry: 4, sigma: 1.15, spill: 0.4, haloMin: 0.03, haloBoost: 1.1, haloScale: 0.75 },
  bloom: 1.1,
  species: [
    {
      sprite: 'firefly', behavior: 'glow',
      density: 30, min: 14, max: 60, size: [4, 7], depth: [0, 1],
      params: { speed: [8, 20], cycle: [2.6, 5.5] },
      variants: [
        { w: 3, color: '#e3f46c', core: '#fbffd8' },
        { w: 2, color: '#b2ef69', core: '#efffd6' },
        { w: 1, color: '#ffd468', core: '#fff3d0' },
      ],
    },
  ],
});
