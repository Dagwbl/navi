import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { engines } from '../js/search.js'

const root = new URL('../', import.meta.url)
const { groups } = JSON.parse(readFileSync(new URL('data/navigation.json', root)))

test('every shortcut has a name, an https link and a usable icon', () => {
  assert.equal(groups.length, 7)
  for (const g of groups) for (const i of g.items) {
    assert.ok(i.name)
    assert.equal(new URL(i.url).protocol, 'https:')
    if (i.icon?.endsWith('.png')) assert.ok(existsSync(new URL(`assets/icons/${i.icon}`, root)), i.icon)
  }
})
test('engine icons exist when named', () => {
  for (const e of Object.values(engines)) if (e.icon) assert.ok(existsSync(new URL(`assets/icons/${e.icon}`, root)), e.icon)
})
