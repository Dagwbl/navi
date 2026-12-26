import { $, el } from './ui.js'

const repository = 'Dagwbl/navi'
const api = `https://api.github.com/repos/${repository}`
const path = '/contents/data/settings.json'

function base64(text) {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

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
    if (response.status === 401) throw new Error('GitHub rejected the token. Check that it is valid.')
    if (response.status === 403 || response.status === 404) {
      throw new Error('Check that your GitHub token has Contents and Pull requests write access to Dagwbl/navi.')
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
      content: base64(JSON.stringify(next, null, 2) + '\n'),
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
    throw new Error(`${error.message} Check GitHub for branch ${branch} before retrying.`)
  }
}

export function githubSettings(snapshot) {
  const dialog = $('githubSettings')
  const form = $('githubForm')
  const tokenField = $('githubToken')
  const includeLinks = $('githubIncludeLinks')
  const status = $('githubStatus')
  const preview = $('githubPreview')
  const submit = $('submitSettingsPR')
  let busy = false

  function refresh() {
    preview.textContent = JSON.stringify(snapshot(includeLinks.checked), null, 2)
  }

  $('openSettingsPR').onclick = () => {
    status.replaceChildren()
    tokenField.value = ''
    includeLinks.checked = false
    $('githubReview').open = false
    refresh()
    dialog.showModal()
  }
  includeLinks.onchange = refresh
  $('closeSettingsPR').onclick = () => dialog.close()
  dialog.addEventListener('cancel', (event) => { if (busy) event.preventDefault() })
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (busy) return
    const token = tokenField.value.trim()
    if (!token) return
    const json = preview.textContent
    busy = true
    submit.disabled = tokenField.disabled = includeLinks.disabled = $('closeSettingsPR').disabled = true
    tokenField.value = ''
    status.textContent = 'Opening a draft pull request…'
    try {
      const url = await proposeSettings(token, json)
      status.replaceChildren(url
        ? el('a', { href: url, target: '_blank', rel: 'noopener', textContent: 'Review draft pull request on GitHub ↗' })
        : 'These defaults already match GitHub.')
    } catch (error) {
      status.textContent = error.message
    } finally {
      busy = false
      submit.disabled = tokenField.disabled = includeLinks.disabled = $('closeSettingsPR').disabled = false
    }
  }
}
