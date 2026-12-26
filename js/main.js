import { modes, composeQuery, buildUrl, parseRecents, addRecent, searchChoice, searchOptions, matchShortcuts } from './search.js'
import { prefs, store, readGroups } from './preferences.js'
import { $, el, iconFor, glyph } from './ui.js'
import { customize } from './customize.js'

/* Search */

const wide = matchMedia('(min-width: 700px)')
const finePointer = matchMedia('(pointer: fine)')
const input = $('searchInput')
const picker = $('engine')
const choices = Object.fromEntries(Object.keys(modes).map((key) => [key, store.get(`naviEngine:${key}`)]))
let mode = store.get('naviMode')
if (!Object.hasOwn(modes, mode ?? '')) mode = 'web'
let recents = prefs.history ? parseRecents(store.get('naviRecents')) : []

function visit(url) {
  if (prefs.newTab) window.open(url, '_blank', 'noopener')
  else window.location.assign(url)
}

const filters = () => ({ ...Object.fromEntries(new FormData($('filterPanel'))), text: input.value })

function search(choice = choices[mode]) {
  const { engine: engineKey, category } = searchChoice(mode, choice)
  const values = filters()
  const query = composeQuery(values, engineKey)
  if (!query) return input.focus()
  togglePanel()
  const typed = values.text.trim()
  if (typed && prefs.history) {
    recents = addRecent(recents, typed, Date.now())
    saveRecents()
  }
  visit(buildUrl(engineKey, values, category))
}

function saveRecents() {
  store.set('naviRecents', JSON.stringify(recents))
  renderRecents()
}

function renderRecents() {
  const panel = $('recentPanel')
  $('recentToggle').hidden = !prefs.history
  if (!prefs.history) {
    recents = []
    panel.replaceChildren()
    store.set('naviRecents', null)
    return
  }
  if (!recents.length) {
    panel.replaceChildren(el('p', { className: 'note', textContent: 'Searches you make here will be listed in this browser only.' }))
    return
  }
  const items = recents.map(({ query }) => {
    const button = el('button', { type: 'button', textContent: query })
    button.addEventListener('click', () => {
      togglePanel()
      input.value = query
      input.focus()
    })
    return el('li', {}, button)
  })
  const clear = el('button', { type: 'button', textContent: 'Clear recent searches' })
  clear.addEventListener('click', () => { recents = []; saveRecents(); $('recentToggle').focus() })
  panel.replaceChildren(el('ul', { className: 'recents' }, ...items), el('p', { className: 'note' }, clear))
}

function selectMode(key) {
  mode = key
  store.set('naviMode', key)
  showMode()
  if (finePointer.matches) input.focus()
}

const modeTrigger = $('mobileMode')
const modeMenu = $('modeMenu')

function closeModeMenu() {
  modeMenu.hidden = true
  modeTrigger.setAttribute('aria-expanded', 'false')
}

modeTrigger.onclick = () => {
  const isOpen = !modeMenu.hidden
  togglePanel()
  closeMenu()
  if (isOpen) return
  modeMenu.hidden = false
  modeTrigger.setAttribute('aria-expanded', 'true')
  modeMenu.querySelector('[aria-pressed="true"]').focus()
}

for (const type of ['pointerdown', 'focusin']) {
  document.addEventListener(type, ({ target }) => {
    if (!modeTrigger.parentElement.contains(target)) closeModeMenu()
  })
}
modeTrigger.parentElement.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !modeMenu.hidden) {
    event.preventDefault()
    event.stopPropagation()
    closeModeMenu()
    modeTrigger.focus()
  }
})

function renderModes() {
  for (const [key, { label }] of Object.entries(modes)) {
    const button = el('button', { type: 'button', onclick: () => selectMode(key) }, glyph(key), label)
    button.dataset.mode = key
    const number = $('modes').childElementCount + 1
    button.title = `${label} (Alt + ${number})`
    button.setAttribute('aria-keyshortcuts', `Alt+${number}`)
    $('modes').append(button)
    const option = el('button', { type: 'button', onclick() {
      selectMode(key)
      modeTrigger.focus()
    } }, glyph(key), label)
    option.dataset.mode = key
    modeMenu.append(option)
  }
}

function showMode() {
  const { label } = modes[mode]
  closeModeMenu()
  modeTrigger.setAttribute('aria-label', `Search mode, currently ${label}`)
  $('modeName').replaceChildren(glyph(mode), label)
  for (const list of [$('modes'), modeMenu]) {
    for (const button of list.children) button.setAttribute('aria-pressed', button.dataset.mode === mode)
  }
  closeMenu()
  showEngine()
}

const menu = $('engineMenu')
const engineBox = picker.parentElement
let hoverTimer
let pinned = false

function closeMenu() {
  clearTimeout(hoverTimer)
  menu.hidden = true
  pinned = false
  picker.setAttribute('aria-expanded', 'false')
}

function openMenu() {
  clearTimeout(hoverTimer)
  if (!menu.hidden) return
  togglePanel()
  menu.hidden = false
  picker.setAttribute('aria-expanded', 'true')
  const checked = menu.querySelector('[aria-checked="true"]')
  menu.scrollTop = Math.max(0, checked.offsetTop - menu.clientHeight / 2)
}

function showEngine() {
  const options = searchOptions(mode)
  const selected = options.find((o) => o.value === choices[mode]) ?? options[0]
  const { label, icon, category } = selected
  picker.setAttribute('aria-label', `Choose an engine to search, currently ${label}`)
  $('engineIcon').replaceChildren(iconFor(label, icon))
  $('engineName').textContent = category && category !== 'Main' ? category : label
  input.placeholder = modes[mode].placeholder
  if (mode === 'web' && wide.matches) input.placeholder += ' or find a shortcut'
  if (category) input.placeholder = category === 'Main' ? 'Search UAlberta' : `Search ${category}`
  if (!wide.matches && !category) {
    input.placeholder = { academic: 'Search papers', campus: 'Search Queen’s', code: 'Search code' }[mode] ?? input.placeholder
  }
  menu.replaceChildren(...options.map((option) => {
    const item = el('button', {
      type: 'button', role: 'menuitemradio', tabIndex: -1, ariaChecked: String(option === selected),
      onclick() {
        choices[mode] = option.value
        store.set(`naviEngine:${mode}`, option.value)
        closeMenu()
        picker.focus({ preventScroll: true })
        showEngine()
        search(option.value)
      },
    }, iconFor(option.label, option.icon), option.label)
    return item
  }))
  renderQuickSearch(options.filter((o) => o !== selected))
  if (document.activeElement === input) suggest()
}

wide.addEventListener('change', () => {
  closeModeMenu()
  closeMenu()
  showEngine()
})
$('engineArrow').addEventListener('pointerenter', (event) => {
  clearTimeout(hoverTimer)
  if (event.pointerType === 'mouse' && menu.hidden) hoverTimer = setTimeout(openMenu, 120)
})
$('engineArrow').addEventListener('pointerleave', () => {
  if (menu.hidden) clearTimeout(hoverTimer)
})
engineBox.addEventListener('pointerenter', () => {
  if (!menu.hidden) clearTimeout(hoverTimer)
})
engineBox.addEventListener('pointerleave', () => {
  clearTimeout(hoverTimer)
  if (!pinned && !menu.hidden) hoverTimer = setTimeout(closeMenu, 180)
})
picker.onclick = (event) => {
  if (pinned) return closeMenu()
  openMenu()
  pinned = true
  if (!event.detail) menu.querySelector('[aria-checked="true"]').focus()
}
for (const type of ['pointerdown', 'focusin']) {
  document.addEventListener(type, (event) => {
    if (!engineBox.contains(event.target)) closeMenu()
  })
}
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !menu.hidden) {
    event.preventDefault()
    if (menu.contains(event.target)) picker.focus()
    closeMenu()
    return
  }
  if (!engineBox.contains(event.target)) {
    if (!menu.hidden) closeMenu()
    return
  }
  if (event.key === 'Tab') {
    if (menu.contains(event.target)) picker.focus()
    return closeMenu()
  }
  if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  openMenu()
  pinned = true
  const items = [...menu.children]
  const index = items.indexOf(event.target)
  const columns = items[0].offsetTop === items[1]?.offsetTop ? 2 : 1
  const step = { ArrowDown: columns, ArrowUp: -columns, ArrowLeft: -1, ArrowRight: 1 }
  let next = items.findIndex((b) => b.ariaChecked === 'true')
  if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = items.length - 1
  else if (index >= 0) next = (index + step[event.key] + items.length) % items.length
  items[next].focus()
})

function markFilters() {
  const count = [...new FormData($('filterPanel')).values()].filter((v) => v.trim()).length
  $('filterCount').hidden = !count
  $('filterCount').textContent = count
  $('filterToggle').setAttribute('aria-label', count ? `Filters (${count})` : 'Filters')
}

function togglePanel(name) {
  closeModeMenu()
  hideMatches()
  for (const n of ['recent', 'filter']) {
    const open = n === name && $(`${n}Panel`).hidden
    $(`${n}Panel`).hidden = !open
    $(`${n}Toggle`).setAttribute('aria-expanded', open)
  }
}

for (const id of ['searchForm', 'filterPanel']) {
  $(id).addEventListener('submit', (event) => {
    event.preventDefault()
    search()
  })
}
$('filterPanel').addEventListener('input', markFilters)
$('filterPanel').addEventListener('reset', () => setTimeout(markFilters))
$('recentToggle').addEventListener('click', () => togglePanel('recent'))
$('filterToggle').addEventListener('click', () => togglePanel('filter'))

document.addEventListener('keydown', (event) => {
  if (document.querySelector('dialog[open]') || event.isComposing) return
  if (event.key === 'Escape' && suggestions.contains(event.target)) {
    input.focus()
    hideMatches()
    return
  }
  if (event.key === 'Escape' && (!$('recentPanel').hidden || !$('filterPanel').hidden)) {
    event.preventDefault()
    input.focus()
    togglePanel()
    return
  }
  if (event.target === input && event.code.startsWith('Digit') && event.altKey && !event.ctrlKey && !event.metaKey) {
    const key = Object.keys(modes)[Number(event.code.slice(5)) - 1]
    if (key) {
      event.preventDefault()
      selectMode(key)
    }
    return
  }
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return
  if (event.target.closest?.('input, select, textarea')) return
  event.preventDefault()
  input.focus()
  input.select()
})

/* Shortcuts */

const matches = $('matches')
let groups = []
let shortcuts = []
const suggestions = $('suggestions')
let active = -1

function hideMatches() {
  active = -1
  suggestions.hidden = true
  input.setAttribute('aria-expanded', 'false')
  input.removeAttribute('aria-activedescendant')
}

function renderQuickSearch(other) {
  $('quick').classList.toggle('campus', mode === 'campus')
  $('quick').replaceChildren(el('span', { textContent: 'Search once with' }), ...other.map(({ label, value, category, icon }) => {
    const button = el('button', { type: 'button', title: label, ariaLabel: `Search once with ${label}`, onclick: () => search(value) })
    const text = category && category !== 'Main' ? category : label
    button.append(iconFor(label, icon), el('span', { textContent: text }))
    return button
  }))
}

function suggest() {
  hideMatches()
  if (!$('filterPanel').hidden || !$('recentPanel').hidden) return
  if (!input.value.trim()) return
  const results = matchShortcuts(shortcuts, input.value)
  matches.replaceChildren(...results.map(({ name, icon, url }, index) => {
    const option = el('li', { id: `match-${index}`, role: 'option', ariaSelected: 'false' },
      iconFor(name, icon), name, el('span', { textContent: 'Open ↗' }))
    option.addEventListener('click', () => {
      hideMatches()
      visit(url)
    })
    return option
  }))
  suggestions.hidden = false
  input.setAttribute('aria-expanded', String(results.length > 0))
}

input.addEventListener('input', suggest)
input.addEventListener('focus', suggest)
// Leave room for matches above a phone's on-screen keyboard.
window.visualViewport?.addEventListener('resize', () => {
  if (!finePointer.matches && document.activeElement === input && window.visualViewport.height < innerHeight * .8) {
    $('searchForm').scrollIntoView({ block: 'start' })
  }
})
input.addEventListener('click', () => { if (suggestions.hidden) suggest() })
suggestions.addEventListener('mousedown', (event) => event.preventDefault())
document.addEventListener('focusin', (event) => {
  if (!$('searchForm').contains(event.target)) hideMatches()
})
document.addEventListener('pointerdown', (event) => {
  if (event.target !== input && !suggestions.contains(event.target)) hideMatches()
})
input.addEventListener('keydown', (event) => {
  if (event.isComposing) return
  if (event.key === 'ArrowDown' && suggestions.hidden) suggest()
  if (suggestions.hidden) return
  if (event.key === 'Escape') {
    event.preventDefault()
    hideMatches()
  } else if (event.key === 'Enter' && active >= 0) {
    event.preventDefault()
    matches.children[active].click()
  } else if (matches.children.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
    event.preventDefault()
    const options = matches.children
    if (active >= 0) options[active].ariaSelected = 'false'
    const direction = event.key === 'ArrowDown' ? 1 : -1
    if (active === -1 && direction === -1) active = 0
    active = (active + direction + options.length) % options.length
    options[active].ariaSelected = 'true'
    options[active].scrollIntoView({ block: 'nearest' })
    input.setAttribute('aria-activedescendant', options[active].id)
  }
})

// When groups wrap, fill the first available space below a shorter group.
// The grid uses 2px tracks so wrapped labels and font changes still fit.
const sizes = new ResizeObserver((entries) => {
  for (const { target, contentRect } of entries) {
    target.style.gridRowEnd = `span ${Math.ceil(contentRect.height / 2) + 11}`
  }
})

function renderShortcuts(data) {
  sizes.disconnect()
  groups = data
  const sections = groups.map(({ name, items }, index) => {
    const links = items.map((item) => {
      const props = { title: item.name, href: item.url, target: prefs.newTab ? '_blank' : '_self', rel: 'noopener' }
      return el('li', {}, el('a', props, iconFor(item.name, item.icon), el('span', { className: 'link-label' }, item.name)))
    })
    const edit = el('button', { title: `Edit ${name}`, ariaLabel: `Edit ${name}`, onclick: () => settings.openGroup(index) },
      el('span', { textContent: name }), glyph(items.length ? 'pencil' : 'plus'))
    return el('section', {}, el('h2', {}, edit), el('ul', {}, ...links))
  })
  $('shortcuts').replaceChildren(...sections)
  for (const section of sections) sizes.observe(section)
  shortcuts = groups.flatMap((group) => group.items)
  if (document.activeElement === input) suggest()
}

const settings = customize(() => {
  togglePanel()
  renderRecents()
  if (groups.length) renderShortcuts(groups)
}, renderShortcuts)

async function loadPublishedSettings() {
  try {
    const response = await fetch(new URL('../data/settings.json', import.meta.url))
    if (response.ok) return await response.json()
  } catch { /* Built-in defaults remain available. */ }
}

async function loadShortcuts() {
  const published = loadPublishedSettings()
  try {
    const response = await fetch(new URL('../data/navigation.json', import.meta.url))
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const builtIn = readGroups(await response.json())
    const site = await published
    let original = builtIn
    if (site?.groups) {
      try { original = readGroups(site) } catch { console.error('Invalid published shortcuts') }
    }
    settings.load(original, site?.preferences)
  } catch (error) {
    console.error(error)
    settings.load(null, (await published)?.preferences)
    if (!groups.length) $('shortcuts').replaceChildren(el('p', { className: 'note', textContent: 'Shortcuts didn’t load. Reload the page to try again.' }))
  }
}

renderModes()
showMode()
renderRecents()
markFilters()
loadShortcuts()
if (finePointer.matches) input.focus({ preventScroll: true })
