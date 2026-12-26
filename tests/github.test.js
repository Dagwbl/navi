import test from 'node:test'
import assert from 'node:assert/strict'
import { proposeSettings } from '../server/github.js'

test('settings are committed to their own branch and proposed as a draft PR', async (t) => {
  const calls = []
  const groups = [{ name: 'Travail', items: [{ name: 'École', url: 'https://example.com/' }] }]
  const replies = [
    { object: { sha: 'base' } },
    { sha: 'file', content: Buffer.from(JSON.stringify({ groups })).toString('base64') },
    {},
    {},
    { number: 123 },
  ]
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(new URL(url).origin, 'https://api.github.com')
    assert.equal(init.headers.Authorization, 'Bearer example')
    calls.push({ url, method: init.method, body: init.body && JSON.parse(init.body) })
    return Response.json(replies.shift())
  })
  const preferences = { theme: 'dark' }
  assert.equal(await proposeSettings('example', JSON.stringify({ preferences })), 'https://github.com/Dagwbl/navi/pull/123')
  assert.deepEqual(calls.map(({ method }) => method), ['GET', 'GET', 'POST', 'PUT', 'POST'])
  const branch = calls[3].body.branch
  assert.match(branch, /^navi-settings\//)
  assert.equal(calls[2].body.ref, `refs/heads/${branch}`)
  assert.equal(calls[3].body.sha, 'file')
  assert.deepEqual(JSON.parse(Buffer.from(calls[3].body.content, 'base64')), { preferences, groups })
  assert.equal(calls[4].body.head, branch)
  assert.equal(calls[4].body.base, 'main')
  assert.equal(calls[4].body.draft, true)
})

test('an unchanged proposal creates no branch', async (t) => {
  const json = '{"preferences":{"theme":"dark"}}'
  const fetch = t.mock.method(globalThis, 'fetch', async (url) => Response.json(url.includes('/git/ref/')
    ? { object: { sha: 'base' } }
    : { sha: 'file', content: Buffer.from(json).toString('base64') }))
  assert.equal(await proposeSettings('example', json), null)
  assert.equal(fetch.mock.callCount(), 2)
})
