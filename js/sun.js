// Solar position (low-precision almanac formulas, accurate to a few minutes).
const RAD = Math.PI / 180
const sin = (d) => Math.sin(d * RAD)
const cos = (d) => Math.cos(d * RAD)

export function altitude(ms, lat, lon) {
  const d = ms / 864e5 - 10957.5 // days since J2000
  const g = 357.529 + 0.98560028 * d
  const L = 280.459 + 0.98564736 * d + 1.915 * sin(g) + 0.02 * sin(2 * g)
  const tilt = 23.439
  const ra = Math.atan2(cos(tilt) * sin(L), cos(L)) / RAD
  const dec = Math.asin(sin(tilt) * sin(L)) / RAD
  const hourAngle = (18.697374558 + 24.06570982441908 * d) * 15 + lon - ra
  return Math.asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(hourAngle)) / RAD
}

export function sunTimes(startMs, endMs, lat, lon) {
  const HORIZON = -0.833 // refraction plus the sun's radius
  let rise = null
  let set = null
  let prev = altitude(startMs, lat, lon)
  for (let t = startMs + 6e4; t <= endMs; t += 6e4) {
    const now = altitude(t, lat, lon)
    if (prev < HORIZON && now >= HORIZON) rise ??= t
    if (prev >= HORIZON && now < HORIZON) set = t
    prev = now
  }
  return { rise, set }
}

// Resolve both midnights separately. The UTC offset can change during the day.
export function dayBounds(ms, timeZone) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: 'numeric', day: 'numeric',
    hourCycle: 'h23', hour: 'numeric', minute: 'numeric', second: 'numeric',
  })
  function wallTime(t) {
    const parts = Object.fromEntries(formatter.formatToParts(t).map(({ type, value }) => [type, Number(value)]))
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  }
  function midnight(date) {
    let t = date
    for (let i = 0; i < 2; i++) t += date - wallTime(t)
    return t
  }
  const day = Math.floor(wallTime(ms) / 864e5) * 864e5
  return [midnight(day), midnight(day + 864e5)]
}
