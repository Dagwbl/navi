import { altitude, sunTimes, dayBounds, skyColors, mix } from './sun.js'
import { engines, modes, composeQuery, buildUrl, parseRecents, addRecent } from './search.js'

// The sky is drawn for this place.
const PLACE = { name: 'Edmonton', lat: 53.546, lon: -113.494, timeZone: 'America/Edmonton' }

const $ = (id) => document.getElementById(id)

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

// Storage can be blocked or full; the page must work without it.
const store = {
  get(key) { try { return localStorage.getItem(key) } catch { return null } },
  set(key, value) { try { localStorage.setItem(key, value) } catch { /* not saved */ } },
}

function iconFor(name, icon) {
  const letter = () => el('span', { className: 'icon icon-letter', ariaHidden: 'true', textContent: [...name][0] })
  if (!icon) return letter()
  if (!icon.endsWith('.png')) return el('span', { className: 'icon', ariaHidden: 'true', textContent: icon })
  const img = el('img', { className: 'icon', alt: '', width: 20, height: 20, src: `assets/icons/${icon}` })
  img.addEventListener('error', () => img.replaceWith(letter()), { once: true })
  return img
}

/* Sky */

const stars = Array.from({ length: 70 }, (_, i) => {
  const r = (n) => { const x = Math.sin((i + 1) * n) * 43758.5453; return x - Math.floor(x) }
  return [r(12.9898), r(78.233), 0.5 + r(37.719) * 0.9]
})

function drawSky(at) {
  const [start, end] = dayBounds(at, PLACE.timeZone)
  const width = $('sky').clientWidth
  const height = $('sky').clientHeight
  const horizon = Math.round(height * 0.66)
  const up = (horizon - 28) / 62
  const depth = height - horizon - 44 // stay clear of the search bar
  const x = (t) => ((t - start) / (end - start)) * width
  // Same slope through the horizon, easing off below it
  const y = (alt) => alt > 0 ? horizon - alt * up : horizon + depth * Math.tanh((-alt * up) / depth)
  const alt = altitude(at, PLACE.lat, PLACE.lon)

  let path = ''
  for (let i = 0; i <= 144; i++) {
    const t = start + ((end - start) * i) / 144
    path += `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(altitude(t, PLACE.lat, PLACE.lon)).toFixed(1)}`
  }

  const [top, low] = skyColors(alt)
  $('sky').style.setProperty('--sky-top', top)
  $('sky').style.setProperty('--sky-low', low)
  $('sky').style.setProperty('--under', mix(top, '#0c183e', 0.6))
  $('sky').style.setProperty('--horizon', `${horizon}px`)

  const starlight = Math.min(1, Math.max(0, (-alt - 5) / 9))
  const skyBox = $('sky').getBoundingClientRect()
  const text = starlight
    ? [$('clock').parentElement, $('daylight')].map((n) => {
        const b = n.getBoundingClientRect()
        return { left: b.left - skyBox.left, right: b.right - skyBox.left, bottom: b.bottom - skyBox.top }
      })
    : []
  const dots = starlight
    ? stars
      .map(([sx, sy, r]) => [sx * width, sy * horizon * 0.94, r])
      .filter(([sx, sy]) => !text.some((b) => sx > b.left - 12 && sx < b.right + 12 && sy < b.bottom + 8))
      .map(([sx, sy, r]) => `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${r.toFixed(2)}"/>`).join('')
    : ''
  const cx = x(at).toFixed(1)
  const cy = y(alt).toFixed(1)
  const sun = alt > -0.833
    ? `<circle class="sun-glow" cx="${cx}" cy="${cy}" r="30"/><circle class="sun" cx="${cx}" cy="${cy}" r="11"/>`
    : `<circle class="sun-down" cx="${cx}" cy="${cy}" r="8"/>`

  const chart = $('skyChart')
  chart.setAttribute('viewBox', `0 0 ${width} ${height}`)
  chart.innerHTML = `
    <clipPath id="above"><rect width="${width}" height="${horizon}"/></clipPath>
    <clipPath id="below"><rect y="${horizon}" width="${width}" height="${height - horizon}"/></clipPath>
    <g class="stars" opacity="${starlight}">${dots}</g>
    <path class="path-up" clip-path="url(#above)" d="${path}"/>
    <path class="path-down" clip-path="url(#below)" d="${path}"/>
    ${sun}`
}

const timeText = (t, timeZone) => new Date(t).toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone })

function drawText(now) {
  const [start, end] = dayBounds(now, PLACE.timeZone)
  $('clock').textContent = timeText(now)
  $('clock').dateTime = timeText(now)
  $('date').textContent = new Date(now).toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' })
  const { rise, set } = sunTimes(start, end, PLACE.lat, PLACE.lon)
  if (rise && set > rise) {
    const away = timeText(now) !== timeText(now, PLACE.timeZone)
    const minutes = Math.round((set - rise) / 6e4)
    $('daylight').replaceChildren(
      el('span', { textContent: `${Math.floor(minutes / 60)} h ${minutes % 60} min of daylight in ${PLACE.name}` }),
      el('span', { textContent: `Sunrise ${timeText(rise, PLACE.timeZone)}, sunset ${timeText(set, PLACE.timeZone)}${away ? ' local time' : ''}` }),
    )
  } else {
    $('daylight').replaceChildren()
  }
}

let arriving = false

function tick() {
  const now = Date.now()
  drawText(now)
  if (!arriving) drawSky(now)
  setTimeout(tick, 60000 - (now % 60000) + 20)
}

// On load the sun travels from midnight to its place now.
function arrive() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) return
  const now = Date.now()
  const [start] = dayBounds(now, PLACE.timeZone)
  const began = performance.now()
  arriving = true
  const step = (frame) => {
    const p = Math.min(1, Math.max(0, (frame - began) / 1300))
    drawSky(start + (now - start) * (1 - (1 - p) ** 3))
    if (p < 1) requestAnimationFrame(step)
    else arriving = false
  }
  requestAnimationFrame(step)
}

/* Search */

let mode = store.get('naviMode')
if (!Object.hasOwn(modes, mode ?? '')) mode = 'web'
let recents = parseRecents(store.get('naviRecents'))

const filters = () => ({ ...Object.fromEntries(new FormData($('filterPanel'))), text: $('searchInput').value })

function search(engineKey, category) {
  const values = filters()
  const query = composeQuery(values, engineKey)
  if (!query) return $('searchInput').focus()
  window.open(buildUrl(engineKey, values, category), '_blank', 'noopener')
  const typed = values.text.trim()
  if (typed) {
    recents = addRecent(recents, typed, Date.now())
    saveRecents()
  }
}

function saveRecents() {
  store.set('naviRecents', JSON.stringify(recents))
  renderRecents()
}

function renderRecents() {
  const panel = $('recentPanel')
  if (!recents.length) {
    panel.replaceChildren(el('p', { className: 'note', textContent: 'Searches you make here will be listed in this browser only.' }))
    return
  }
  const items = recents.map(({ query }) => {
    const button = el('button', { type: 'button', textContent: query })
    button.addEventListener('click', () => {
      $('searchInput').value = query
      $('searchInput').focus()
    })
    return el('li', {}, button)
  })
  const clear = el('button', { type: 'button', textContent: 'Clear recent searches' })
  clear.addEventListener('click', () => { recents = []; saveRecents(); $('recentToggle').focus() })
  panel.replaceChildren(el('ul', { className: 'recents' }, ...items), el('p', { className: 'note' }, clear))
}

function renderModes() {
  $('modes').replaceChildren(...Object.entries(modes).map(([key, { label }]) => {
    const button = el('button', { type: 'button', textContent: label })
    button.dataset.mode = key
    button.addEventListener('click', () => {
      mode = key
      store.set('naviMode', key)
      showMode()
      if (matchMedia('(pointer: fine)').matches) $('searchInput').focus()
    })
    return button
  }))
}

function showMode() {
  const { placeholder, engines: keys, categories } = modes[mode]
  for (const b of $('modes').children) b.setAttribute('aria-pressed', b.dataset.mode === mode)
  $('searchInput').placeholder = placeholder
  $('searchButton').textContent = `Search ${engines[keys[0]].label}`
  const choices = categories
    ? categories.map((c) => [keys[0], c === 'Main' ? 'Everything' : c, c])
    : keys.map((k) => [k, engines[k].label])
  $('engines').replaceChildren(...choices.map(([key, label, category]) => {
    const button = el('button', { type: 'button' }, ...(categories ? [] : [iconFor(label, engines[key].icon)]), label)
    button.addEventListener('click', () => search(key, category))
    return button
  }))
}

function markFilters() {
  const count = [...new FormData($('filterPanel')).values()].filter((v) => v.trim()).length
  $('filterToggle').textContent = count ? `Filters (${count})` : 'Filters'
}

function togglePanel(name) {
  for (const n of ['recent', 'filter']) {
    const open = n === name && $(`${n}Panel`).hidden
    $(`${n}Panel`).hidden = !open
    $(`${n}Toggle`).setAttribute('aria-expanded', open)
  }
}

for (const id of ['searchForm', 'filterPanel']) {
  $(id).addEventListener('submit', (event) => {
    event.preventDefault()
    search(modes[mode].engines[0])
  })
}
$('filterPanel').addEventListener('input', markFilters)
$('filterPanel').addEventListener('reset', () => setTimeout(markFilters))
$('recentToggle').addEventListener('click', () => togglePanel('recent'))
$('filterToggle').addEventListener('click', () => togglePanel('filter'))

document.addEventListener('keydown', (event) => {
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return
  if (event.target.closest?.('input, select, textarea')) return
  event.preventDefault()
  $('searchInput').focus()
  $('searchInput').select()
})

/* Shortcuts */

async function loadShortcuts() {
  try {
    const response = await fetch('data/navigation.json')
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const { groups } = await response.json()
    $('shortcuts').replaceChildren(...groups.map(({ name, items }) =>
      el('section', {},
        el('h2', { textContent: name }),
        el('ul', {}, ...items.map((item) =>
          el('li', {}, el('a', { href: item.url, target: '_blank', rel: 'noopener' }, iconFor(item.name, item.icon), item.name)))))))
  } catch (error) {
    console.error(error)
    $('shortcuts').replaceChildren(el('p', { className: 'note', textContent: 'Shortcuts didn’t load. Reload the page to try again.' }))
  }
}

renderModes()
showMode()
renderRecents()
markFilters()
loadShortcuts()
tick()
arrive()
new ResizeObserver(() => { if (!arriving) drawSky(Date.now()) }).observe($('sky'))
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { drawText(Date.now()); if (!arriving) drawSky(Date.now()) }
})
if (matchMedia('(pointer: fine)').matches) $('searchInput').focus({ preventScroll: true })
