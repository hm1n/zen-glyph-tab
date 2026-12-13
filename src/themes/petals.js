/* This theme uses plain SVG images through the generic `image` sprite: an
 * example of adding visuals without writing drawing code. Swap the `src`
 * values for any PNG/WebP/SVG path to restyle it. */
(function (NT) {
  const svg = NT.assets.svg;
  const petal = (a, b) =>
    svg(`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="48" viewBox="0 0 40 48"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><path d="M20 46C6 36 2 20 8 8c4-6 9-4 12 2 3-6 8-8 12-2 6 12 2 28-12 38z" fill="url(#g)"/></svg>`);
  const blossom = svg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="-24 -24 48 48">` +
      [0, 72, 144, 216, 288]
        .map((r) => `<ellipse cx="0" cy="-11" rx="8" ry="11" fill="#f8bcd2" transform="rotate(${r})"/>`)
        .join('') +
      `<circle r="5" fill="#ffd98a"/></svg>`
  );

  NT.themes.register({
    id: 'petals',
    label: { en: 'Petals', ko: '꽃잎' },
    accent: '#f5a8c4',
    palette: { bg: '#090507' },
    light: {
      dir: [-0.5, -0.6, 0.6],
      key: '#fff0f0', keyI: 1.0,
      amb: '#2a1822', ambI: 0.5,
      rim: '#ffb8d2', rimI: 0.5,
      haze: '#080406', hazeAmt: 0.6,
    },
    field: { type: 'bokeh', colors: ['#5a2440', '#6e3050', '#3e2a50'], count: 8, intensity: 0.03 },
    species: [
      {
        sprite: 'image', behavior: 'fall',
        density: 22, min: 12, max: 50, size: [34, 54], depth: [0, 1],
        params: { fall: [16, 30], sway: [10, 26], wind: 30, material: { gain: 0.72 } },
        variants: [
          { w: 3, src: petal('#ffe2ec', '#f08fb2') },
          { w: 2, src: petal('#fff3f7', '#f5b2ca') },
          { w: 1, src: petal('#ffc9dc', '#dc6c98') },
        ],
      },
      {
        sprite: 'image', behavior: 'fall',
        density: 4, min: 2, max: 10, size: [48, 66], depth: [0, 0.6],
        params: { fall: [12, 20], sway: [8, 16], wind: 30, spin: 0.5, src: blossom, material: { gain: 0.72 } },
      },
    ],
  });
})(window.NT);
