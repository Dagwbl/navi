const repository = 'Dagwbl/navi'
const api = `https://api.github.com/repos/${repository}`
const path = '/contents/data/settings.json'

export async function proposeSettings(token, json) {
  async function request(pathname, method = 'GET', body) {
    const response = await fetch(api + pathname, {
      method,
      headers: {
        'Accept': 'application/vnd.github+json',
        'Authorization': `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      redirect: 'error',
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    })
    if (response.status === 401) throw Object.assign(new Error('Your GitHub session expired. Sign in again.'), { status: 401 })
    if (response.status === 403 || response.status === 404) {
      throw new Error('GitHub denied access. Check that the Navi Settings app is installed on Dagwbl/navi and that your account can write to the repository.')
    }
    if (!response.ok) throw new Error(`GitHub returned an error (HTTP ${response.status}).`)
    return response.json()
  }

  const { object: { sha: base } } = await request('/git/ref/heads/main')
  const file = await request(`${path}?ref=${base}`)
  const current = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(file.content), (c) => c.charCodeAt(0))))
  const next = JSON.parse(json)
  // Keep existing published shortcuts when the user submits page settings alone.
  if (!Object.hasOwn(next, 'groups') && current.groups) next.groups = current.groups
  if (JSON.stringify(current) === JSON.stringify(next)) return null

  const branch = `navi-settings/${crypto.randomUUID()}`
  await request('/git/refs', 'POST', { ref: `refs/heads/${branch}`, sha: base })
  try {
    await request(path, 'PUT', {
      message: 'Update Navi defaults',
      content: Buffer.from(JSON.stringify(next, null, 2) + '\n').toString('base64'),
      sha: file.sha,
      branch,
    })
    const pull = await request('/pulls', 'POST', {
      title: 'Update Navi defaults',
      body: 'Proposed from Navi settings. Review the public defaults before merging.',
      head: branch,
      base: 'main',
      draft: true,
    })
    return `https://github.com/${repository}/pull/${pull.number}`
  } catch (error) {
    error.message += ` Check GitHub for branch ${branch} before retrying.`
    throw error
  }
}
