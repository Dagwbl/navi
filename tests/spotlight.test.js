import test from 'node:test'
import assert from 'node:assert/strict'
import { GET } from '../api/spotlight.js'

test('Spotlight returns only credited Microsoft images, with no tracking fields', async (t) => {
  const src = 'https://res.public.onecdn.static.microsoft/creativeservice/photo.jpg'
  const item = (asset) => ({ item: JSON.stringify({ ad: {
    landscapeImage: { asset }, iconHoverText: 'Lake Garda\r\nRight-click', copyright: '© Photographer',
    ctaUri: 'microsoft-edge:ignored',
  } }) })
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    batchrsp: { items: [{ item: 'invalid' }, item(src.replace('https', 'http')), item(src.replace('microsoft/', 'microsoft.example/')), item(src)] },
  }))
  const response = await GET()
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), [{ src, title: 'Lake Garda', credit: '© Photographer' }])
})

test('an upstream outage does not cache an empty feed', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('Offline') })
  const response = await GET()
  assert.equal(response.status, 503)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.deepEqual(await response.json(), [])
})
