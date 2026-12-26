export const home = { name: 'Kingston', lat: 44.2312, lon: -76.486, timeZone: 'America/Toronto' }
const oldHome = { name: 'Edmonton', lat: 53.546, lon: -113.494, timeZone: 'America/Edmonton' }

export const store = {
  get(key) { try { return window.localStorage.getItem(key) } catch { return null } },
  set(key, value) {
    try {
      if (value == null) window.localStorage.removeItem(key)
      else window.localStorage.setItem(key, value)
      return true
    } catch { return false }
  },
}

export function validPlace(place) {
  if (!place || typeof place.name !== 'string' || !place.name.trim() || place.name.length > 40 ||
      !Number.isFinite(place.lat) || Math.abs(place.lat) > 90 ||
      !Number.isFinite(place.lon) || Math.abs(place.lon) > 180 ||
      typeof place.timeZone !== 'string') return false
  try {
    new Intl.DateTimeFormat('en', { timeZone: place.timeZone })
    return true
  } catch { return false }
}

export function preferences(raw) {
  let saved
  try { saved = JSON.parse(raw) } catch { /* use defaults */ }
  const oldDefault = !saved?.version && Object.keys(oldHome).every((key) => saved?.place?.[key] === oldHome[key])
  return {
    theme: ['light', 'dark'].includes(saved?.theme) ? saved.theme : 'system',
    layout: ['compact', 'minimal'].includes(saved?.layout) ? saved.layout : 'scenic',
    clock: saved?.clock === '12' ? '12' : '24',
    newTab: saved?.newTab !== false,
    history: saved?.history !== false,
    place: !oldDefault && validPlace(saved?.place) ? saved.place : home,
  }
}

export const prefs = preferences(store.get('naviPreferences'))

export function linkUrl(value) {
  if (typeof value !== 'string') throw new Error('Enter a website address.')
  const text = value.trim()
  if (!text || /^[/?#]/.test(text)) throw new Error('Enter a website address.')
  const address = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : 'https://' + text
  let url
  try { url = new URL(address) } catch { throw new Error('Check the website address.') }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Use an HTTP or HTTPS address without login details.')
  }
  return url.href
}

function nameOf(name) {
  if (typeof name !== 'string' || !name.trim() || name.length > 64) throw new Error('Use a name of 1–64 characters.')
  return name.trim()
}

const characters = new Intl.Segmenter()
function iconOf(icon) {
  if (icon == null || icon === '') return undefined
  if (typeof icon === 'string') {
    if (/^[a-zA-Z0-9_-]+\.png$/.test(icon)) return icon
    if (icon.trim() && icon.length <= 16 && [...characters.segment(icon)].length === 1) return icon
  }
  throw new Error('Choose one emoji or letter for the icon.')
}

// Local backups use the same format as the bundled navigation file.
export function readGroups(data) {
  if (!Array.isArray(data?.groups) || !data.groups.length) throw new Error('Expected at least one group.')
  return data.groups.map((group) => ({
    name: nameOf(group.name),
    items: group.items.map(({ name, url, icon }) => ({
      name: nameOf(name), url: linkUrl(url), icon: iconOf(icon),
    })),
  }))
}

export function move(list, from, to) {
  const [entry] = list.splice(from, 1)
  list.splice(to, 0, entry)
}
