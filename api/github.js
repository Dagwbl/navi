import { createHash, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { preferences, readGroups } from '../js/preferences.js'
import { proposeSettings } from '../server/github.js'

const origin = 'https://navi.jinpeng.cv'
const route = '/api/github'
const callback = origin + route
const flowCookie = '__Secure-navi-github-flow'
const sessionCookie = '__Secure-navi-github-session'
const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }
const random = () => randomBytes(32).toString('base64url')

function config() {
  try {
    const { clientId, clientSecret } = JSON.parse(process.env.GITHUB_OAUTH)
    if (clientId && clientSecret) {
      return { clientId, clientSecret, key: createHash('sha256').update(clientSecret).digest() }
    }
  } catch { /* This deployment has no GitHub App credentials. */ }
}

function cookie(name, value, age) {
  return `${name}=${value}; Path=${route}; Max-Age=${age}; Secure; HttpOnly; SameSite=Lax`
}

function json(body, status = 200, cookies = []) {
  const response = Response.json(body, { status, headers })
  for (const value of cookies) response.headers.append('Set-Cookie', value)
  return response
}

function redirect(location, cookies = []) {
  const response = new Response(null, { status: 303, headers: { ...headers, Location: location } })
  for (const value of cookies) response.headers.append('Set-Cookie', value)
  return response
}

function readCookie(request, name) {
  const prefix = name + '='
  return request.headers.get('cookie')?.split(/;\s*/).find((entry) => entry.startsWith(prefix))?.slice(prefix.length)
}

// Encrypt credentials in an HttpOnly cookie so neither browser scripts nor logins
// on another Navi deployment can reuse them.
function seal(key, token, age) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const data = Buffer.concat([cipher.update(JSON.stringify({ token, expires: Date.now() + age * 1000 })), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64url')
}

function session(request, key) {
  try {
    const data = Buffer.from(readCookie(request, sessionCookie), 'base64url')
    const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12))
    decipher.setAuthTag(data.subarray(12, 28))
    const { token, expires } = JSON.parse(Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]))
    if (expires > Date.now()) return token
  } catch { /* Missing, expired or invalid session. */ }
}

export async function GET(request) {
  const url = new URL(request.url)
  const app = url.origin === origin && config()
  const action = url.searchParams.get('action')
  if (action === 'sign-in') {
    if (!app) return redirect('/?github=unavailable')
    const state = random()
    const verifier = random()
    const authorize = new URL('https://github.com/login/oauth/authorize')
    authorize.search = new URLSearchParams({
      client_id: app.clientId, redirect_uri: callback, state,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
    })
    return redirect(authorize.href, [cookie(flowCookie, `${state}.${verifier}`, 600)])
  }

  if (url.searchParams.has('code') || url.searchParams.has('error')) {
    const code = url.searchParams.get('code')
    const [state, verifier] = readCookie(request, flowCookie)?.split('.') ?? []
    const clear = cookie(flowCookie, '', 0)
    if (!app || !code || !state || !verifier || state !== url.searchParams.get('state')) {
      return redirect('/?github=failed', [clear])
    }
    try {
      const response = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new URLSearchParams({
          client_id: app.clientId, client_secret: app.clientSecret, code,
          redirect_uri: callback, code_verifier: verifier,
        }),
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      })
      const { access_token: token, expires_in: expires } = await response.json()
      if (response.ok && typeof token === 'string') {
        const age = Math.min(expires || 900, 900)
        return redirect('/?github=connected', [clear, cookie(sessionCookie, seal(app.key, token, age), age)])
      }
    } catch { /* Offer a new sign-in attempt. */ }
    return redirect('/?github=failed', [clear])
  }

  return json({ available: Boolean(app), signedIn: Boolean(app && session(request, app.key)) })
}

export async function POST(request) {
  if (request.headers.get('origin') !== origin || new URL(request.url).origin !== origin) {
    return json({ error: 'Open Navi on its public domain to save settings.' }, 403)
  }
  const app = config()
  if (!app) return json({ error: 'GitHub sign-in is unavailable.' }, 503)
  const token = session(request, app.key)
  if (!token) return json({ error: 'Sign in with GitHub to create a draft PR.' }, 401)

  let next
  try {
    const text = await request.text()
    if (text.length > 250000) return json({ error: 'These settings are too large to publish.' }, 413)
    const input = JSON.parse(text)
    if (!input.preferences) throw new Error('Preferences are required')
    const valid = preferences(JSON.stringify(input.preferences))
    const { name, lat, lon, timeZone } = valid.place
    next = { preferences: { version: 2, ...valid, place: { name, lat, lon, timeZone } } }
    if (Object.hasOwn(input, 'groups')) next.groups = readGroups(input)
  } catch {
    return json({ error: 'Navi could not read these settings.' }, 400)
  }

  try {
    return json({ url: await proposeSettings(token, JSON.stringify(next)) })
  } catch (error) {
    const expired = error.status === 401
    return json({ error: error.message }, expired ? 401 : 502, expired ? [cookie(sessionCookie, '', 0)] : [])
  }
}
