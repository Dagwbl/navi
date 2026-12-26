import { $, el } from './ui.js'

const endpoint = '/api/github'
const includeKey = 'naviGitHubIncludeLinks'

export function githubSettings(snapshot) {
  const dialog = $('githubSettings')
  const form = $('githubForm')
  const includeLinks = $('githubIncludeLinks')
  const status = $('githubStatus')
  const preview = $('githubPreview')
  const submit = $('submitSettingsPR')
  const close = $('closeSettingsPR')
  let busy = false
  let signedIn = false

  function refresh() {
    preview.textContent = JSON.stringify(snapshot(includeLinks.checked), null, 2)
  }

  async function open(returned) {
    if (dialog.open) return
    status.textContent = 'Checking GitHub sign-in…'
    submit.disabled = true
    includeLinks.checked = returned && sessionStorage.getItem(includeKey) === 'true'
    sessionStorage.removeItem(includeKey)
    $('githubReview').open = Boolean(returned)
    refresh()
    dialog.showModal()
    try {
      const response = await fetch(endpoint, { cache: 'no-store' })
      const session = response.ok ? await response.json() : null
      if (!session?.available) {
        status.textContent = 'GitHub sign-in is unavailable on this deployment.'
        return
      }
      signedIn = session.signedIn
      submit.textContent = signedIn ? 'Create draft PR' : 'Sign in with GitHub'
      status.textContent = returned === 'failed' ? 'GitHub sign-in could not be completed. Try again.' : ''
      submit.disabled = false
    } catch {
      status.textContent = 'GitHub sign-in is unavailable right now.'
    }
  }

  $('openSettingsPR').onclick = () => open(null)
  includeLinks.onchange = refresh
  close.onclick = () => dialog.close()
  dialog.addEventListener('cancel', (event) => { if (busy) event.preventDefault() })
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (busy || submit.disabled) return
    if (!signedIn) {
      sessionStorage.setItem(includeKey, String(includeLinks.checked))
      location.assign(endpoint + '?action=sign-in')
      return
    }

    busy = true
    submit.disabled = includeLinks.disabled = close.disabled = true
    status.textContent = 'Opening a draft pull request…'
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: preview.textContent,
      })
      const { url, error } = await response.json()
      if (response.status === 401) {
        signedIn = false
        submit.textContent = 'Sign in with GitHub'
      }
      if (!response.ok) throw new Error(error || 'GitHub could not create the draft PR.')
      status.replaceChildren(url
        ? el('a', { href: url, target: '_blank', rel: 'noopener', textContent: 'Review draft pull request on GitHub ↗' })
        : 'These defaults already match GitHub.')
      if (url) status.firstChild.focus()
    } catch (error) {
      status.textContent = error.message
    } finally {
      busy = false
      submit.disabled = includeLinks.disabled = close.disabled = false
    }
  }

  return () => {
    const url = new URL(location.href)
    const returned = url.searchParams.get('github')
    if (!returned) return
    url.searchParams.delete('github')
    history.replaceState(history.state, '', url)
    open(returned)
  }
}
