import test from 'node:test'
import assert from 'node:assert/strict'
import { GET, POST } from '../api/github.js'

const endpoint = 'https://navi.jinpeng.cv/api/github'
const settings = JSON.stringify({ preferences: { theme: 'dark' } })

test('GitHub callback binds sign-in to the originating browser', async (t) => {
  const existing = process.env.GITHUB_OAUTH
  process.env.GITHUB_OAUTH = JSON.stringify({ clientId: 'test-app', clientSecret: 'test-secret' })
  t.after(() => {
    if (existing === undefined) delete process.env.GITHUB_OAUTH
    else process.env.GITHUB_OAUTH = existing
  })
  const fetch = t.mock.method(globalThis, 'fetch', async (_, init) => {
    assert.equal(init.body.get('redirect_uri'), endpoint)
    assert.ok(init.body.get('code_verifier'))
    return Response.json({ access_token: 'github-user-token', expires_in: 3600 })
  })
  const start = await GET(new Request(endpoint + '?action=sign-in'))
  const authURL = new URL(start.headers.get('location'))
  assert.equal(authURL.origin, 'https://github.com')
  assert.equal(authURL.searchParams.get('code_challenge_method'), 'S256')
  const state = authURL.searchParams.get('state')
  const flowCookie = start.headers.get('set-cookie').split(';')[0]
  const rejected = await GET(new Request(endpoint + '?code=example&state=wrong', { headers: { Cookie: flowCookie } }))
  assert.equal(rejected.headers.get('location'), '/?github=failed')
  assert.equal(fetch.mock.callCount(), 0)
  const accepted = await GET(new Request(endpoint + '?code=example&state=' + state, { headers: { Cookie: flowCookie } }))
  assert.equal(accepted.headers.get('location'), '/?github=connected')
  assert.equal(fetch.mock.callCount(), 1)
  const cookie = accepted.headers.getSetCookie()[1]
  assert.match(cookie, /Secure; HttpOnly; SameSite=Lax/)
  assert.ok(!cookie.includes('github-user-token'))
  const signedIn = await GET(new Request(endpoint, { headers: { Cookie: cookie.split(';')[0] } }))
  assert.deepEqual(await signedIn.json(), { available: true, signedIn: true })
})

test('PR requests from another origin cannot trigger GitHub writes', async () => {
  const response = await POST(new Request(endpoint, {
    method: 'POST', body: settings, headers: { Origin: 'https://example.org' },
  }))
  assert.equal(response.status, 403)
})
