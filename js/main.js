import { engines, modes, composeQuery, buildUrl, parseRecents, addRecent, searchChoice, matchShortcuts } from './search.js'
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

function renderModes() {
  for (const [key, { label }] of Object.entries(modes)) {
    const button = el('button', { type: 'button', onclick: () => selectMode(key) }, glyph(key), label)
    button.dataset.mode = key
    const number = $('modes').childElementCount + 1
    button.title = `${label} (Alt + ${number})`
    button.setAttribute('aria-keyshortcuts', `Alt+${number}`)
    $('modes').append(button)
    $('mobileMode').append(new Option(label, key))
  }
  $('mobileMode').onchange = () => selectMode($('mobileMode').value)
}

function showMode() {
  const { engines: keys, categories, label } = modes[mode]
  $('mobileMode').value = mode
  $('modeName').replaceChildren(glyph(mode), label)
  for (const b of $('modes').children) b.setAttribute('aria-pressed', b.dataset.mode === mode)
  picker.replaceChildren(...(categories ?? keys).map((value) =>
    new Option(categories ? (value === 'Main' ? 'Everything' : value) : engines[value].label, value)))
  showEngine()
}

function showEngine() {
  const { engine, category } = searchChoice(mode, choices[mode])
  const { label, icon } = engines[engine]
  picker.value = category ?? engine
  picker.setAttribute('aria-label', category ? 'Campus search category' : 'Search with')
  const scoped = category && category !== 'Main'
  const scope = scoped ? `${label} · ${category}` : label
  picker.title = `Search with ${scope}`
  $('engineIcon').replaceChildren(iconFor(label, icon))
  $('engineName').textContent = category ? (scoped ? category : 'Everything') : label
  $('searchButton').setAttribute('aria-label', `Search ${scope}`)
  input.placeholder = scoped ? `Search ${category}` : modes[mode].placeholder
  if (mode === 'web' && wide.matches) input.placeholder += ' or find a shortcut'
  if (!wide.matches && mode !== 'web') {
    input.placeholder = scoped ? `Search ${category}` : { academic: 'Search papers', campus: 'Search UAlberta', code: 'Search code', ai: 'Ask a question' }[mode]
  }
  renderQuickSearch()
  if (document.activeElement === input) suggest()
}

wide.addEventListener('change', showEngine)
picker.addEventListener('change', () => {
  choices[mode] = picker.value
  store.set(`naviEngine:${mode}`, picker.value)
  showEngine()
  if (finePointer.matches && !picker.matches(':focus-visible')) input.focus()
})

function markFilters() {
  const count = [...new FormData($('filterPanel')).values()].filter((v) => v.trim()).length
  $('filterCount').hidden = !count
  $('filterCount').textContent = count
  $('filterToggle').setAttribute('aria-label', count ? `Filters (${count})` : 'Filters')
}

function togglePanel(name) {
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

function renderQuickSearch() {
  const { categories, engines: keys } = modes[mode]
  const other = (categories ?? keys).filter((key) => key !== picker.value)
  $('quick').replaceChildren(el('span', { textContent: 'Search once with' }), ...other.map((key) => {
    const label = categories ? (key === 'Main' ? 'Everything' : key) : engines[key].label
    const button = el('button', { type: 'button', title: label, ariaLabel: `Search once with ${label}`, onclick: () => search(key) })
    if (categories) button.append(label)
    else button.append(iconFor(label, engines[key].icon), el('span', { textContent: label }))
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
  if (event.target !== input && !suggestions.contains(event.target)) hideMatches()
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

async function loadShortcuts() {
  try {
    const response = await fetch(new URL('../data/navigation.json', import.meta.url))
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    settings.load(readGroups(await response.json()))
  } catch (error) {
    console.error(error)
    settings.load(null)
    if (!groups.length) $('shortcuts').replaceChildren(el('p', { className: 'note', textContent: 'Shortcuts didn’t load. Reload the page to try again.' }))
  }
}

renderModes()
showMode()
renderRecents()
markFilters()
loadShortcuts()
if (finePointer.matches) input.focus({ preventScroll: true })
