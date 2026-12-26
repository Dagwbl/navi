import { sunTimes, dayBounds } from './sun.js'
import { spotlight } from './spotlight.js'
import { prefs } from './preferences.js'
import { $ } from './ui.js'

const sky = $('sky')

const timeText = (t, timeZone) => new Date(t).toLocaleTimeString('en-US', {
  hour: prefs.clock === '12' ? 'numeric' : '2-digit', minute: '2-digit',
  hourCycle: prefs.clock === '12' ? 'h12' : 'h23', timeZone,
})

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

function refresh() {
  const now = Date.now()
  const [time, period] = timeText(now, prefs.place.timeZone).split(/\s+/)
  $('clock').dateTime = new Date(now).toISOString()
  $('clock').textContent = time
  if (period) {
    const suffix = document.createElement('small')
    suffix.textContent = period
    $('clock').append(suffix)
  }
  const length = sky.clientWidth < 430 ? 'short' : 'long'
  $('date').textContent = new Date(now).toLocaleDateString('en-CA', { timeZone: prefs.place.timeZone, weekday: length, month: length, day: 'numeric' })
  if (!day || now < day.start || now >= day.end) updateDay(now)
  if (prefs.layout !== 'minimal') spotlight(day.start)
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
