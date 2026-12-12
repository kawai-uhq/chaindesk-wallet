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
    neon: '#f6f4ee',
    arctic: '#f3f5f8',
    terminal: '#0c1117',
    candy: '#f6f2f8',
    christmas: '#0e1512',
  }
  var meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', colors[theme] || colors.neon)
})()

/* Layout style, also applied before first paint. Keep in sync with src/lib/layouts.ts. */
;(function () {
  var layout = null
  try {
    layout = window.localStorage.getItem('chaindesk:layout')
  } catch (_) {
    layout = null
  }
  if (layout !== 'aurora' && layout !== 'pocket') layout = 'classic'
  document.documentElement.setAttribute('data-layout', layout)
})()
