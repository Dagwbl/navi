import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { engines } from '../js/search.js'

const root = new URL('../', import.meta.url)
const { groups } = JSON.parse(readFileSync(new URL('data/navigation.json', root)))

function checkIcon({ icon }) {
  assert.match(icon, /^[a-z0-9_-]+\.png$/)
  const png = readFileSync(new URL(`assets/icons/${icon}`, root))
  assert.equal(png.toString('ascii', 1, 4), 'PNG', icon)
  assert.ok(png.readUInt32BE(16) >= 32 && png.readUInt32BE(20) >= 32, icon)
}

test('every shortcut has a name, an https link and a usable icon', () => {
  assert.equal(groups.length, 6)
  for (const g of groups) for (const i of g.items) {
    assert.ok(i.name)
    assert.equal(new URL(i.url).protocol, 'https:')
    checkIcon(i)
  }
})
test('all engines have bundled product icons', () => {
  for (const e of Object.values(engines)) checkIcon(e)
})
