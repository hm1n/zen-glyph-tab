NT.themes.register({
  id: 'jellyfish',
  label: { en: 'Jellyfish', ko: '해파리' },
  accent: '#e07ad6',
  palette: { bg: '#03030a' },
  light: {
    dir: [0.1, -0.85, 0.5],
    key: '#a9b8ff', keyI: 0.55,
    amb: '#151a3c', ambI: 0.6,
    rim: '#e0a6ff', rimI: 1.1,
    haze: '#030410', hazeAmt: 0.65,
  },
  field: { type: 'rays', color: '#3a64d8', intensity: 0.16 },
  glow: { rx: 7, ry: 4, sigma: 1.35, spill: 0.22, haloMin: 0.025, haloBoost: 1.3, haloScale: 0.8 },
  species: [
    {
      sprite: 'mote', behavior: 'drift',
      density: 40, max: 100, size: [3, 6], depth: [0.1, 1],
      params: { color: '#9fb4ff', alpha: 0.3, speed: [2, 5], flow: [0, -7] },
    },
    {
      sprite: 'jelly', behavior: 'pulse',
      density: 6, min: 4, max: 13, size: [70, 120], depth: [0, 0.8],
      params: { tentacles: 5, tentacleLength: 9, sparkRate: 1.1 },
      variants: [
        { w: 3, bell: '#c34fb6', inner: '#ffb2ee', tentacle: '#e68ad8', glow: '#ff9ff0' },
        { w: 1.5, bell: '#7c58d8', inner: '#d6c4ff', tentacle: '#a88cf0', glow: '#c9b2ff' },
        { w: 1, bell: '#3f9cc8', inner: '#b6ecff', tentacle: '#7cc8ea', glow: '#9fe6ff' },
      ],
    },
  ],
});
