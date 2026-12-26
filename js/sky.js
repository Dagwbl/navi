import { altitude, sunTimes, dayBounds, skyColors } from './sun.js'
import { prefs } from './preferences.js'
import { $ } from './ui.js'

const sky = $('sky')
const chart = $('skyChart')
const timeText = (t, timeZone) => new Date(t).toLocaleTimeString('en-US', {
  hour: prefs.clock === '12' ? 'numeric' : '2-digit', minute: '2-digit',
  hourCycle: prefs.clock === '12' ? 'h12' : 'h23', timeZone,
})
const heightAt = (t) => altitude(t, prefs.place.lat, prefs.place.lon)
const clamp = (n) => Math.min(1, Math.max(0, n))

const stars = Array.from({ length: 85 }, () => [Math.random(), Math.random(), .4 + Math.random()])

function starField(opacity) {
  if (!opacity) return ''
  const blocks = [$('clock').parentElement, $('daylight')].map((node) => node.getBoundingClientRect())
  const top = sky.getBoundingClientRect().top
  const dots = stars.map(([x, y, r]) => [x * sky.clientWidth, y * sky.clientHeight * .52, r])
    .filter(([x, y]) => !blocks.some((b) => x > b.left - 10 && x < b.right + 10 && y < b.bottom - top + 10))
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')
  return `<g fill="white" opacity="${opacity}">${dots}</g>`
}

let day
function updateDay(now) {
  const [start, end] = dayBounds(now, prefs.place.timeZone)
  const { rise, set } = sunTimes(start, end, prefs.place.lat, prefs.place.lon)
  day = { start, end, rise, set }
  $('place').textContent = $('place').title = prefs.place.name
  $('sunTimes').hidden = !(rise && set > rise)
  $('duration').textContent = ''
  if ($('sunTimes').hidden) return
  for (const [id, label, t] of [['rise', 'Sunrise', rise], ['set', 'Sunset', set]]) {
    const time = timeText(t, prefs.place.timeZone)
    $(id).textContent = time
    $(id).title = `${label} in ${prefs.place.name} at ${time}`
  }
  const minutes = Math.round((set - rise) / 6e4)
  $('duration').textContent = `${Math.floor(minutes / 60)}h ${minutes % 60}m of daylight`
}

// Fit the day's altitude curve between the clock and daylight readout.
function solarArc(now) {
  const { rise, set } = day
  if (!rise || set <= rise) return ''
  const width = sky.clientWidth
  const height = sky.clientHeight
  const compact = width < 700
  const span = compact ? width * .42 : Math.min(580, width * .39)
  const base = height * (compact ? .61 : .47)
  const peak = height * (compact ? .4 : .17)
  const scale = (base - peak) / (heightAt((rise + set) / 2) + .833)
  const x = (t) => width / 2 + span * ((t - rise) / (set - rise) - .5)
  const y = (t) => base - (heightAt(t) + .833) * scale
  const point = (t) => `${x(t).toFixed(1)} ${y(t).toFixed(1)}`
  const path = Array.from({ length: 73 }, (_, i) => point(rise + (set - rise) * i / 72)).join(' L')
  const up = now >= rise && now <= set
  const r = compact ? 10 : Math.min(19, height * .052)
  return `
    <g class="orbit">
      <path d="M${path}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 6" stroke-linecap="round"/>
      <circle cx="${x(rise)}" cy="${y(rise)}" r="3.5"/>
      <circle cx="${x(set)}" cy="${y(set)}" r="3.5"/>
    </g>
    ${up ? `<g class="sun" transform="translate(${point(now)})">
      <circle r="${r * 2.1}" opacity=".14"/>
      <circle r="${r * 1.48}" opacity=".28"/>
      <circle r="${r}"/>
    </g>` : ''}`
}

function drawSky(now) {
  if (!day || now < day.start || now >= day.end) updateDay(now)
  if (prefs.layout === 'minimal') return
  const alt = heightAt(now)
  const [top, low] = skyColors(alt)
  sky.style.setProperty('--sky-top', top)
  sky.style.setProperty('--sky-low', low)
  sky.style.setProperty('--night', clamp((5 - alt) / 19))
  sky.style.setProperty('--dusk', clamp(1 - Math.abs(alt) / 10))
  const starlight = clamp((-alt - 4) / 9)
  chart.innerHTML = starField(starlight) + solarArc(now)
}

function refresh() {
  const now = Date.now()
  const [time, period] = timeText(now).split(/\s+/)
  $('clock').dateTime = new Date(now).toISOString()
  $('clock').textContent = time
  if (period) {
    const suffix = document.createElement('small')
    suffix.textContent = period
    $('clock').append(suffix)
  }
  const length = sky.clientWidth < 430 ? 'short' : 'long'
  $('date').textContent = new Date(now).toLocaleDateString('en-CA', { weekday: length, month: length, day: 'numeric' })
  drawSky(now)
}

function tick() {
  refresh()
  setTimeout(tick, 60000 - (Date.now() % 60000) + 20)
}

tick()
new ResizeObserver(refresh).observe(sky)
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh() })
document.addEventListener('navi:preferences', () => {
  day = null
  refresh()
})
