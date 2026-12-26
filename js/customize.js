import { $, el, glyph, iconFor } from './ui.js'
import { githubSettings } from './github.js'
import { prefs, preferences, store, readGroups, move, validPlace, home } from './preferences.js'

const settings = $('settings')
const editor = $('editor')
const form = $('editForm')
const fields = form.elements

function saved(ok) {
  $('saveStatus').textContent = ok ? 'Saved in this browser' : 'Storage unavailable. Changes last until you reload.'
}

function showTab(links) {
  $('pageTab').setAttribute('aria-pressed', !links)
  $('linksTab').setAttribute('aria-pressed', links)
  $('pageOptions').hidden = links
  $('linkOptions').hidden = !links
  settings.querySelector('.settings-body').scrollTop = 0
}

// One native modal for forms and destructive confirmations. No changes until submit.
function edit(title, type, apply, remove) {
  form.reset()
  $('editorTitle').textContent = title
  $('editNote').textContent = ''
  $('save').textContent = type === 'confirm' ? title : 'Save'
  $('remove').hidden = !remove
  $('remove').onclick = () => {
    if (remove) confirmChange('Delete', remove.message, remove.apply)
  }
  fields.name.disabled = $('editName').hidden = type === 'confirm'
  fields.name.maxLength = type === 'place' ? 40 : 64
  fields.position.disabled = $('position').hidden = type !== 'group'
  for (const key of ['link', 'place']) {
    $(key + 'Fields').disabled = $(key + 'Fields').hidden = type !== key
  }
  form.onsubmit = (event) => {
    event.preventDefault()
    try {
      apply(Object.fromEntries(new FormData(form)))
      editor.close()
    } catch (error) {
      $('editNote').textContent = error.message
    }
  }
  if (!editor.open) editor.showModal()
  if (type === 'confirm') $('cancelEdit').focus()
  else fields.name.focus()
}

function confirmChange(action, message, apply) {
  edit(action, 'confirm', apply)
  $('editNote').textContent = message
}

function editPlace(save) {
  edit('Location', 'place', ({ name, lat, lon, timeZone }) => {
    const place = { name: name.trim(), lat: Number(lat), lon: Number(lon), timeZone: timeZone.trim() }
    if (!validPlace(place)) throw new Error('Choose a valid time zone, such as America/Toronto.')
    prefs.place = place
    save()
  })
  function fillPlace(place) {
    for (const key of ['name', 'lat', 'lon', 'timeZone']) fields[key].value = place[key]
    $('editNote').textContent = ''
  }
  fillPlace(prefs.place)
  $('defaultPlace').onclick = () => fillPlace(home)
  if (!$('zones').children.length && Intl.supportedValuesOf) {
    $('zones').replaceChildren(...Intl.supportedValuesOf('timeZone').map((z) => new Option(z, z)))
  }
  $('defaultPlace').disabled = false
  $('locate').disabled = !navigator.geolocation
  $('locate').onclick = () => {
    $('defaultPlace').disabled = $('locate').disabled = true
    $('editNote').textContent = 'Locating…'
    const current = $('locate').onclick
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (!editor.open || $('placeFields').disabled || current !== $('locate').onclick) return
      fields.name.value = 'My location'
      fields.lat.value = coords.latitude.toFixed(2)
      fields.lon.value = coords.longitude.toFixed(2)
      fields.timeZone.value = Intl.DateTimeFormat().resolvedOptions().timeZone
      $('editNote').textContent = 'Coordinates rounded for privacy. You can rename this place.'
      $('defaultPlace').disabled = $('locate').disabled = false
    }, () => {
      if (!editor.open || $('placeFields').disabled || current !== $('locate').onclick) return
      $('editNote').textContent = 'Location unavailable. Enter coordinates manually.'
      $('defaultPlace').disabled = $('locate').disabled = false
    }, { timeout: 10000 })
  }
}

function groupOptions(groups, selected) {
  return groups.map(({ name }, i) => new Option(name, i, false, i === selected))
}

export function customize(onPreferences, onGroups) {
  let defaults
  let groups = []
  let selected = 0
  let custom = false
  let preferencesEdited = false
  let defaultsLoaded = false
  const resumeGitHub = githubSettings((includeLinks) => ({
    preferences: { version: 2, ...prefs },
    ...(includeLinks && groups.length ? { groups } : {}),
  }))

  function showPreferences() {
    for (const group of settings.querySelectorAll('[data-pref]')) {
      for (const button of group.children) button.setAttribute('aria-pressed', prefs[group.dataset.pref] === button.value)
    }
    $('clockFormat').value = prefs.clock
    $('newTab').checked = prefs.newTab
    $('historyEnabled').checked = prefs.history
    $('editPlace').firstElementChild.textContent = prefs.place.name
    document.documentElement.style.colorScheme = prefs.theme === 'system' ? 'light dark' : prefs.theme
    document.documentElement.dataset.layout = prefs.layout
  }

  function savePreferences() {
    preferencesEdited = true
    saved(store.set('naviPreferences', JSON.stringify({ version: 2, ...prefs })))
    showPreferences()
    onPreferences()
    document.dispatchEvent(new Event('navi:preferences'))
  }

  for (const group of settings.querySelectorAll('[data-pref]')) {
    for (const button of group.children) button.onclick = () => {
      prefs[group.dataset.pref] = button.value
      savePreferences()
    }
  }
  for (const [id, key] of [['clockFormat', 'clock'], ['newTab', 'newTab'], ['historyEnabled', 'history']]) {
    $(id).onchange = () => {
      prefs[key] = key === 'clock' ? $(id).value : $(id).checked
      savePreferences()
    }
  }

  function commit(next, index, isCustom = true) {
    groups = readGroups({ groups: next })
    selected = Math.min(index, groups.length - 1)
    custom = isCustom
    saved(store.set('naviShortcuts', custom ? JSON.stringify({ groups }) : null))
    renderList()
    onGroups(groups)
  }

  function editGroup(add) {
    const index = add ? groups.length : selected
    const group = groups[index]
    edit(add ? 'New group' : 'Edit group', 'group', ({ name, position }) => {
      const next = structuredClone(groups)
      if (add) next.push({ name, items: [] })
      else next[index].name = name
      move(next, index, Number(position))
      commit(next, Number(position))
    }, !add && groups.length > 1 ? {
      message: `Delete “${group.name}” and all its shortcuts (${group.items.length})?`,
      apply: () => commit(groups.filter((_, i) => i !== index), index),
    } : null)
    fields.name.value = add ? '' : groups[index].name
    fields.position.replaceChildren(...Array.from({ length: groups.length + Number(add) },
      (_, i) => new Option(i + 1, i, false, i === index)))
  }

  function editLink(index) {
    const item = groups[selected].items[index]
    const image = item?.icon?.endsWith('.png')
    edit(item ? 'Edit shortcut' : 'Add shortcut', 'link', ({ name, group, url, icon }) => {
      const target = Number(group)
      const next = structuredClone(groups)
      const items = next[target].items
      const entry = { name, url, icon: icon.trim() || (image ? item.icon : undefined) }
      if (item && target === selected) items[index] = entry
      else {
        if (item) next[selected].items.splice(index, 1)
        items.push(entry)
      }
      commit(next, target)
    }, item ? {
      message: `Delete “${item.name}”?`,
      apply: () => {
        const next = structuredClone(groups)
        next[selected].items.splice(index, 1)
        commit(next, selected)
      },
    } : null)
    fields.name.value = item?.name ?? ''
    fields.url.value = item?.url ?? ''
    fields.icon.value = image ? '' : item?.icon ?? ''
    fields.icon.placeholder = image ? 'Keep site icon' : 'Emoji or letter'
    fields.group.replaceChildren(...groupOptions(groups, selected))
  }

  function renderList() {
    const items = groups[selected]?.items ?? []
    $('group').replaceChildren(...groupOptions(groups, selected))
    for (const id of ['group', 'editGroup', 'addLink', 'exportLinks']) $(id).disabled = !groups.length
    $('openSettingsPR').disabled = !defaultsLoaded
    $('restoreLinks').disabled = !custom || !defaults
    $('editorList').replaceChildren(...items.map(({ name, icon }, i) => {
      const button = el('button', { className: 'item', onclick: () => editLink(i) },
        iconFor(name, icon), el('span', { textContent: name }), glyph('pencil'))
      const arrows = [-1, 1].map((direction) => {
        const to = i + direction
        const label = `Move ${name} ${direction < 0 ? 'up' : 'down'}`
        const arrow = el('button', { ariaLabel: label, title: label, disabled: !items[to] }, glyph('down'))
        arrow.onclick = () => {
          const next = structuredClone(groups)
          move(next[selected].items, i, to)
          commit(next, selected)
          const row = $('editorList').children[to]
          const target = row.children[direction < 0 ? 1 : 2]
          if (target.disabled) row.firstChild.focus()
          else target.focus()
        }
        return arrow
      })
      return el('li', { className: 'row' }, button, ...arrows)
    }))
  }

  $('group').onchange = () => { selected = Number($('group').value); renderList() }
  $('editGroup').onclick = () => editGroup(false)
  $('addGroup').onclick = () => editGroup(true)
  $('addLink').onclick = () => editLink()
  $('editPlace').onclick = () => editPlace(savePreferences)
  $('restoreLinks').onclick = () => confirmChange('Restore defaults', 'Replace your shortcuts with the original groups and links?', () => commit(defaults, 0, false))
  $('exportLinks').onclick = () => {
    const file = new Blob([JSON.stringify({ groups }, null, 2)], { type: 'application/json' })
    const href = URL.createObjectURL(file)
    el('a', { href, download: 'navi-shortcuts.json' }).click()
    setTimeout(() => URL.revokeObjectURL(href), 1000)
  }
  $('importLinks').onclick = () => $('upload').click()
  $('upload').onchange = async () => {
    const [file] = $('upload').files
    if (!file) return
    $('upload').value = ''
    $('backupNote').textContent = ''
    try {
      if (file.size > 1e6) throw new Error()
      const next = readGroups(JSON.parse(await file.text()))
      if (settings.open) confirmChange('Import', `Replace your shortcuts with ${next.length} groups from ${file.name}?`, () => commit(next, 0))
    } catch {
      $('backupNote').textContent = 'Choose a valid Navi shortcuts JSON file under 1 MB.'
    }
  }

  $('customize').onclick = () => { showTab(false); settings.showModal() }
  $('closeSettings').onclick = () => settings.close()
  $('cancelEdit').onclick = () => editor.close()
  $('pageTab').onclick = () => showTab(false)
  $('linksTab').onclick = () => showTab(true)
  settings.addEventListener('click', (event) => {
    const bounds = settings.getBoundingClientRect()
    if (event.target === settings && (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom)) settings.close()
  })
  showPreferences()
  renderList()

  return {
    load(original, published) {
      defaults = original
      defaultsLoaded = true
      if (published && !preferencesEdited && !store.get('naviPreferences')) {
        Object.assign(prefs, preferences(JSON.stringify(published)))
        showPreferences()
        onPreferences()
        document.dispatchEvent(new Event('navi:preferences'))
      }
      const raw = store.get('naviShortcuts')
      if (raw) {
        try {
          groups = readGroups(JSON.parse(raw))
          // Upgrade bundled emoji only when the original link and icon still match.
          const legacy = { 'One Diary': '📅', Pomodoro: '🍅', 'Bear Tracks': '🐻', DeepSeek: '🐳',
            'Scholar Mirror': '🧭', MineSweeper: '💣', Bookmarks: '🔖', 'Friend Links': '🏂' }
          const originals = defaults?.flatMap((group) => group.items) ?? []
          for (const { items } of groups) for (const item of items) {
            if (!item.icon || item.icon !== legacy[item.name]) continue
            const original = originals.find((o) => o.url === item.url && o.name === item.name)
            if (original) item.icon = original.icon
          }
          custom = true
        } catch { $('backupNote').textContent = 'Saved shortcuts could not be read.' }
      }
      if (!custom && defaults) groups = defaults
      renderList()
      if (groups.length) onGroups(groups)
      resumeGitHub()
    },
    openGroup(index) {
      selected = index
      renderList()
      showTab(true)
      settings.showModal()
    },
  }
}
