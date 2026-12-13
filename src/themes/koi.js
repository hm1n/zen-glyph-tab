NT.themes.register({
  id: 'koi',
  label: { en: 'Koi', ko: '잉어' },
  accent: '#f07a4f',
  palette: { bg: '#03080b' },
  light: {
    dir: [-0.35, -0.55, 0.75],
    key: '#fff3e4', keyI: 1.35,
    amb: '#1b3340', ambI: 0.5,
    rim: '#7cd0e0', rimI: 0.35,
    haze: '#041016', hazeAmt: 0.6,
  },
  field: { type: 'caustics', color: '#5fb8cc', intensity: 0.055, scale: 0.011, speed: 0.07 },
  species: [
    {
      sprite: 'mote', behavior: 'drift',
      density: 16, max: 46, size: [3, 6], depth: [0.2, 1],
      params: { color: '#bfe6f0', alpha: 0.35, speed: [2, 6] },
    },
    {
      sprite: 'koi', behavior: 'swim',
      density: 9, min: 6, max: 20, size: [110, 160], depth: [0, 0.85],
      params: { speed: [34, 52], segments: 10 },
      variants: [
        { w: 3, base: '#f2ede6', patch: '#e2431f', coverage: 0.5, fin: '#f4efe8' },
        { w: 2, base: '#f07a24', patch: '#ffb347', coverage: 0.35, fin: '#f59a4a' },
        { w: 1, base: '#f5c542', patch: '#fff2c4', coverage: 0.3, fin: '#f7d77c' },
        { w: 1.3, base: '#f2ede6', patch: '#e2431f', patch2: '#1d1a1c', coverage: 0.45, fin: '#ece5dc' },
        { w: 0.6, base: '#f6f2ec', crown: '#e2361c', fin: '#f6f2ec' },
      ],
    },
  ],
});
