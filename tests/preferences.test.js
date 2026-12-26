import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { preferences, home, validPlace, linkUrl, readGroups, move } from '../js/preferences.js'

test('corrupt preferences use the original start page defaults', () => {
  const expected = { theme: 'system', layout: 'scenic', clock: '24', newTab: true, history: true, place: home }
  for (const raw of [null, '[]', '{', '{"layout":"bogus","place":{"name":"x"}}']) {
    assert.deepEqual(preferences(raw), expected)
  }
})

test('individual preferences and custom daylight location survive reload', () => {
  const place = { name: 'London', lat: 51.5, lon: -0.13, timeZone: 'Europe/London' }
  const custom = { theme: 'dark', layout: 'compact', clock: '12', newTab: false, history: false, place }
  assert.deepEqual(preferences(JSON.stringify(custom)), custom)
  for (const change of [{ name: ' ' }, { lat: 91 }, { lon: -181 }, { lat: '0' }, { timeZone: 'Invalid' }]) {
    assert.equal(validPlace({ ...place, ...change }), false)
  }
})

test('addresses default to HTTPS and preserve the path, query and fragment', () => {
  assert.equal(linkUrl(' example.org/docs?q=a b#notes '), 'https://example.org/docs?q=a%20b#notes')
  assert.equal(linkUrl('http://localhost:8000/'), 'http://localhost:8000/')
  for (const value of [null, ' ', '/local', 'data:text/plain,x', 'javascript:alert(1)', 'https://user:pass@example.org', 'not valid']) {
    assert.throws(() => linkUrl(value))
  }
})

test('all bundled shortcuts survive an export and import', () => {
  const data = JSON.parse(readFileSync(new URL('../data/navigation.json', import.meta.url)))
  const groups = readGroups(data)
  assert.deepEqual(groups, data.groups)
  assert.deepEqual(readGroups(JSON.parse(JSON.stringify({ groups }))), groups)
})

test('a malformed entry rejects the backup before it replaces the current list', () => {
  const item = { name: 'Site', url: 'example.org', icon: '👩🏽‍💻' }
  const data = { groups: [{ name: 'Favorites', items: [item] }] }
  const saved = readGroups(data)
  for (const invalid of [{ name: ' ' }, { url: 'file:///local' }, { icon: '../file.png' }, { icon: ['x.png'] }]) {
    assert.throws(() => readGroups({ groups: [{ name: 'New', items: [item, { ...item, ...invalid }] }] }))
  }
  assert.deepEqual(readGroups(data), saved)
})

test('reordering places a link or group at its final position', () => {
  const order = ['one', 'two', 'three']
  move(order, 0, 2)
  assert.deepEqual(order, ['two', 'three', 'one'])
  move(order, 2, 0)
  assert.deepEqual(order, ['one', 'two', 'three'])
})

test('only the legacy Edmonton default moves to Kingston', () => {
  const place = { name: 'Edmonton', lat: 53.546, lon: -113.494, timeZone: 'America/Edmonton' }
  assert.equal(home.name, 'Kingston')
  assert.equal(home.timeZone, 'America/Toronto')
  assert.deepEqual(preferences(JSON.stringify({ place })).place, home)
  assert.deepEqual(preferences(JSON.stringify({ version: 2, place })).place, place)
  const custom = { ...place, name: 'Office' }
  assert.deepEqual(preferences(JSON.stringify({ place: custom })).place, custom)
})
