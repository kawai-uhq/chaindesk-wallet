/* Applied before first paint so the chosen theme never flashes.
   Keep this list in sync with src/lib/themes.ts. */
(function () {
  var themes = ['neon', 'arctic', 'terminal', 'candy', 'christmas']
  var now = new Date()
  var fallback = now.getMonth() === 11 && now.getDate() <= 26 ? 'christmas' : 'neon'
  var saved = null
  try {
    saved = window.localStorage.getItem('chaindesk:theme')
  } catch (_) {
    saved = null
  }
  var theme = themes.indexOf(saved) === -1 ? fallback : saved
  document.documentElement.setAttribute('data-theme', theme)
  var colors = {
    neon: '#070b14',
    arctic: '#f4f7fb',
    terminal: '#050a06',
    candy: '#1d1130',
    christmas: '#07130f',
  }
  var meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', colors[theme] || colors.neon)
})()
