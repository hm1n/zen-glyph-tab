NT.themes.register({
  id: 'butterfly',
  label: { en: 'Butterfly', ko: '나비' },
  accent: '#5b9bff',
  palette: { bg: '#04060c' },
  light: {
    dir: [-0.5, -0.55, 0.65],
    key: '#fff6ea', keyI: 0.95,
    amb: '#18203a', ambI: 0.5,
    rim: '#a6c8ff', rimI: 0.5,
    haze: '#05070e', hazeAmt: 0.6,
  },
  field: { type: 'bokeh', colors: ['#1d3a7c', '#2b4f9e', '#3a3480'], count: 7, intensity: 0.03 },
  species: [
    {
      sprite: 'mote', behavior: 'drift',
      density: 14, max: 36, size: [3, 5], depth: [0.3, 1],
      params: { color: '#cfe0ff', alpha: 0.3, speed: [3, 8] },
    },
    {
      sprite: 'butterfly', behavior: 'flutter',
      density: 8, min: 5, max: 16, size: [100, 140], depth: [0, 0.85],
      params: { speed: [38, 60], flapRate: [1.7, 2.4], sparkRate: 0.5 },
      variants: [
        { w: 3, edge: '#0a1a3c', main: '#2a6ff0', light: '#9cd0ff', spot: '#e4ecff', spark: '#9cc8ff' },
        { w: 2, edge: '#0c2450', main: '#3aa0f2', light: '#c9f0ff', spot: '#ffffff', spark: '#c3e5ff' },
        { w: 1, edge: '#1a1840', main: '#5f6ff0', light: '#c8c8ff', spot: '#f0eaff', spark: '#d6d0ff' },
      ],
    },
  ],
});
