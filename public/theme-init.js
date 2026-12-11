/* Applied before first paint so the chosen theme never flashes.
   Keep this list in sync with src/lib/themes.ts. */
(function () {
  var themes = ['neon', 'arctic', 'terminal', 'candy', 'christmas']
  var saved = null
  try {
    saved = window.localStorage.getItem('chaindesk:theme')
  } catch (_) {
    saved = null
  }
  var theme = themes.indexOf(saved) === -1 ? 'neon' : saved
  document.documentElement.setAttribute('data-theme', theme)
  var colors = {
    neon: '#0e100f',
    arctic: '#f2efe7',
    terminal: '#0a0d0a',
    candy: '#17131a',
    christmas: '#0d1411',
  }
  var meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', colors[theme] || colors.neon)
})()
