import { store } from './preferences.js'
import { $ } from './ui.js'

// Direct Microsoft CDN references for static previews and feed outages.
const fallback = [
  {
    "src": "https://res.public.onecdn.static.microsoft/creativeservice/19b01517-c2d2-81ae-6f9d-8add3ab4c446_desktop-b018_ds_lakegardaparaglider_gettyimages-2171168134_3840x2160.jpg",
    "title": "Lake Garda, Italy",
    "credit": "© Viaframe / Corbis / Getty Images"
  },
  {
    "src": "https://res.public.onecdn.static.microsoft/creativeservice/cfff545f-3bd4-87df-46d5-f1e92827554e_desktop-b017_ds_footpathpicodoareeiro_gettyimages-1588292075_3840x2160.jpg",
    "title": "Pico do Areeiro, Madeira, Portugal",
    "credit": "© Warren Ishii / 500px / Getty Images"
  },
  {
    "src": "https://res.public.onecdn.static.microsoft/creativeservice/73ca879f-de3a-3289-69f0-9753e4c48e78_desktop-b024_ds_cannonbeachor_superstock_7008-69764746_3840x2160.jpg",
    "title": "Cannon Beach, USA",
    "credit": "© Darrell Gulin / SuperStock"
  },
  {
    "src": "https://res.public.onecdn.static.microsoft/creativeservice/687986f8-f9f2-2181-5c46-07f7af28e2cc_desktop-b022_ds_ibexfrance_gettyimages-145680106_3840x2160.jpg",
    "title": "Alpine ibex",
    "credit": "© Samuel Gachet / Moment / Getty Images"
  }
]

const photo = $('spotlightPhoto')
const next = $('nextPhoto')
let currentDay
let photos = []
let index = -1

async function dailyPhotos(day) {
  try {
    const cached = JSON.parse(store.get('naviSpotlight'))
    if (cached?.day === day && Array.isArray(cached.photos) && cached.photos.length &&
        cached.photos.every((p) => p.src.startsWith('https://res.public.onecdn.static.microsoft/creativeservice/'))) {
      return cached.photos
    }
  } catch { /* Ignore malformed browser storage. */ }
  const feed = document.querySelector('meta[name="spotlight-feed"]')
  if (feed) {
    try {
      const response = await fetch(feed.content, { signal: AbortSignal.timeout(4500) })
      if (response.ok) {
        const list = await response.json()
        if (Array.isArray(list) && list.length) {
          store.set('naviSpotlight', JSON.stringify({ day, photos: list }))
          return list
        }
      }
    } catch { /* Fall back to the bundled set. */ }
  }
  return fallback
}

function display() {
  photo.src = photos[index].src
}

photo.onload = () => {
  const { src, title, credit } = photos[index]
  photo.hidden = false
  $('photoTitle').textContent = title
  $('photoCredit').textContent = credit
  $('photoTools').hidden = false
  next.hidden = photos.length < 2
  document.documentElement.style.setProperty('--spotlight', `url("${src}")`)
  store.set('naviPhoto', JSON.stringify({ day: currentDay, src }))
}

photo.onerror = () => {
  photos.splice(index, 1)
  if (!photos.length) {
    photo.hidden = $('photoTools').hidden = true
    return
  }
  index %= photos.length
  display()
}

next.onclick = () => {
  index = (index + 1) % photos.length
  display()
}

export async function spotlight(day) {
  if (day === currentDay) return
  currentDay = day
  const daily = await dailyPhotos(day)
  if (day !== currentDay) return
  photos = [...daily]
  let saved
  try { saved = JSON.parse(store.get('naviPhoto')) } catch { /* No selection. */ }
  index = photos.findIndex((item) => saved?.day === day && item.src === saved.src)
  if (index < 0) {
    index = Math.floor(day / 864e5) % photos.length
    if (photos[index].src === saved?.src) index = (index + 1) % photos.length
  }
  display()
}
