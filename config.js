/* Defaults. Everything here can also be changed from the settings panel
 * (bottom right), which stores overrides in localStorage. */
window.NT_CONFIG = {
  name: '',
  defaultTheme: 'koi',
  themeOnOpen: 'last', // 'last' | 'random' | 'cycle'
  style: 'ascii', // 'ascii' | 'pixel'
  searchEngine: 'google',
  engines: {
    google: { label: 'Google', url: 'https://www.google.com/search?q=%s' },
    duckduckgo: { label: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=%s' },
    naver: { label: 'Naver', url: 'https://search.naver.com/search.naver?query=%s' },
    bing: { label: 'Bing', url: 'https://www.bing.com/search?q=%s' },
    kagi: { label: 'Kagi', url: 'https://kagi.com/search?q=%s' },
  },
  // Rendering
  rowHeight: 9, // max CSS px per text row in the ascii style
  pixelSize: 7, // CSS px per block in the pixel style
  maxFps: 60,
  idleFps: 30, // while the window is visible but not focused
};
