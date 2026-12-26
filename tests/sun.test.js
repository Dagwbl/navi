import test from 'node:test'
import assert from 'node:assert/strict'
import { altitude, sunTimes, dayBounds } from '../js/sun.js'

const LAT = 53.546, LON = -113.494
const near = (ms, iso, min = 4) =>
  assert.ok(Math.abs(ms - Date.parse(iso)) <= min * 60000, `${new Date(ms).toISOString()} vs ${iso}`)

test('winter solstice sunrise and sunset in Edmonton', () => {
  const s = Date.parse('2026-12-21T00:00-07:00')
  const t = sunTimes(s, s + 864e5, LAT, LON)
  near(t.rise, '2026-12-21T08:48-07:00'); near(t.set, '2026-12-21T16:17-07:00')
})
test('summer solstice sunrise and sunset in Edmonton', () => {
  const s = Date.parse('2026-06-21T00:00-06:00')
  const t = sunTimes(s, s + 864e5, LAT, LON)
  near(t.rise, '2026-06-21T05:05-06:00'); near(t.set, '2026-06-21T22:07-06:00')
})
test('noon altitude follows the season', () => {
  assert.ok(Math.abs(altitude(Date.parse('2026-06-21T13:36-06:00'), LAT, LON) - 59.9) < 0.5)
  assert.ok(Math.abs(altitude(Date.parse('2026-12-21T12:32-07:00'), LAT, LON) - 13) < 0.5)
})
test('no sunrise near the pole in winter', () => {
  const s = Date.parse('2026-12-21T00:00Z')
  assert.deepEqual(sunTimes(s, s + 864e5, 85, 0), { rise: null, set: null })
})
test('Kingston winter daylight uses Eastern time', () => {
  const bounds = dayBounds(Date.parse('2026-12-21T16:00Z'), 'America/Toronto')
  const t = sunTimes(...bounds, 44.2312, -76.486)
  near(t.rise, '2026-12-21T07:39-05:00')
  near(t.set, '2026-12-21T16:28-05:00')
})
test('the day runs midnight to midnight where the sky is, not on this device', () => {
  const [start, end] = dayBounds(Date.parse('2026-07-02T01:30-04:00'), 'America/Edmonton')
  assert.equal(start, Date.parse('2026-07-01T00:00-06:00'))
  assert.equal(end, Date.parse('2026-07-02T00:00-06:00'))
})

test('both sides of a clock change share the same local day', () => {
  for (const [date, hours] of [['2025-03-09', 23], ['2025-11-02', 25]]) {
    const bounds = dayBounds(Date.parse(date + 'T05:30Z'), 'America/Toronto')
    assert.deepEqual(bounds, dayBounds(Date.parse(date + 'T18:00Z'), 'America/Toronto'))
    assert.equal(bounds[1] - bounds[0], hours * 36e5)
  }
})
