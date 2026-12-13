NT.themes.register({
  id: 'snow',
  label: { en: 'Snow', ko: '눈' },
  accent: '#bcd7ff',
  palette: { bg: '#03050b' },
  light: {
    dir: [-0.4, -0.6, 0.7],
    key: '#eaf2ff', keyI: 1.2,
    amb: '#1a2440', ambI: 0.55,
    rim: '#a8c8ff', rimI: 0.6,
    haze: '#04060c', hazeAmt: 0.65,
  },
  field: { type: 'bokeh', colors: ['#1c2c50', '#24385e', '#2c2c58'], count: 6, intensity: 0.025 },
  species: [
    {
      sprite: 'mote', behavior: 'fall',
      density: 95, min: 40, max: 200, size: [4, 9], depth: [0, 1],
      params: { color: '#eef4ff', alpha: 0.9, fall: [18, 38], sway: [6, 18], wind: 20 },
    },
    {
      sprite: 'crystal', behavior: 'fall',
      density: 4, min: 3, max: 10, size: [60, 96], depth: [0, 0.6],
      params: { color: '#e6efff', fall: [12, 20], sway: [6, 12], wind: 20, spin: 0.35 },
    },
  ],
});
