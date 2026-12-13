/* Feathers drifting down through the dark, each one holding its own light. */
NT.themes.register({
  id: 'feather',
  label: { en: 'Feather', ko: '깃털' },
  accent: '#c4ccff',
  palette: { bg: '#020207' },
  light: {
    dir: [-0.35, -0.7, 0.62],
    key: '#eef0ff', keyI: 0.85,
    amb: '#1a1c3a', ambI: 0.45,
    rim: '#9eacff', rimI: 0.7,
    haze: '#030309', hazeAmt: 0.72,
  },
  glow: { spill: 0.12, haloMin: 0.04 },
  ripples: false, // a click is a breath of air, not a ring
  field: { type: 'bokeh', colors: ['#161a3c', '#1c1838', '#121a34'], count: 5, intensity: 0.012 },
  species: [
    {
      sprite: 'feather', behavior: 'waft',
      density: 5, min: 4, max: 8, size: [220, 380], depth: [0.15, 1], depthScale: 0.5,
      params: { fall: [9, 17], swing: [18, 44], wind: 14 },
      variants: [
        { w: 4, type: 'plume', color: '#e9edff', trans: '#8c98ff' },
        { w: 2, type: 'quill', color: '#e2e6ff', trans: '#7f8cf4' },
        { w: 2, type: 'plume', color: '#d6d4ff', trans: '#9a88ff' },
      ],
    },
    {
      // One large feather close by, slow and in focus.
      sprite: 'feather', behavior: 'waft',
      density: 0, min: 1, max: 1, size: [400, 500], depth: [0, 0.08],
      params: { fall: [7, 10], swing: [24, 40], wind: 10, rate: 0.8 },
      variants: [{ type: 'plume', color: '#eef1ff', trans: '#8c98ff' }],
    },
    {
      sprite: 'feather', behavior: 'waft',
      density: 6, min: 4, max: 10, size: [70, 120], depth: [0, 1], depthScale: 0.5,
      params: { fall: [6, 11], swing: [10, 26], wind: 18, rate: 1.3, roll: 2.2 },
      variants: [
        { w: 2, type: 'down', color: '#eef0ff', trans: '#8c98ff' },
        { w: 1, type: 'plume', color: '#e4e6ff', trans: '#8c98ff' },
      ],
    },
    {
      // Fine dust far off: tiny, dim, many.
      sprite: 'speck', behavior: 'float',
      density: 230, min: 90, max: 420, size: [2, 3], depth: [0.45, 1],
      params: { kind: 'speck', bright: [0.8, 2.2], color: '#c8d0ff', follow: [3, 5] },
    },
    {
      // Nearer dust, brighter and fewer: these catch the light.
      sprite: 'speck', behavior: 'float',
      density: 45, min: 20, max: 90, size: [3, 4], depth: [0, 0.45],
      params: { kind: 'speck', bright: [1.5, 4], color: '#eef1ff', follow: [2.5, 4] },
    },
    {
      // Out of focus: soft discs of light, large near, small far.
      sprite: 'speck', behavior: 'float',
      density: 9, min: 4, max: 18, size: [26, 72], depth: [0, 1], depthScale: 0.6,
      params: { kind: 'bokeh', bright: [0.1, 0.24], color: '#b4bcff', follow: [1.5, 3], sink: [1, 3] },
      variants: [{ w: 3, color: '#b4bcff' }, { w: 2, color: '#d2d6ff' }, { w: 1, color: '#c8b8ff' }],
    },
  ],
});
