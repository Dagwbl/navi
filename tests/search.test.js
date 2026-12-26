import test from 'node:test'
import assert from 'node:assert/strict'
import { engines, modes, composeQuery, buildUrl, parseRecents, addRecent, searchChoice, matchShortcuts } from '../js/search.js'

test('awkward characters survive encoding', () => {
  for (const q of ['a&b #c', "$& $' 100%", '垂暮的乡村', '"x" + y']) {
    assert.equal(new URL(buildUrl('google', { text: q })).searchParams.get('q'), q)
  }
})
test('filters combine', () => {
  assert.equal(
    composeQuery({ text: 'llm', exact: 'open weights', exclude: 'review  tutorial', any: 'a b', site: 'arxiv.org', filetype: 'pdf', title: 'bench', after: '2026-01-01', before: '2026-02-01' }, 'google'),
    'llm "open weights" -review -tutorial (a OR b) site:arxiv.org filetype:pdf intitle:"bench" after:2026-01-01 before:2026-02-01')
})
test('filters work with an empty main box, blank is empty', () => {
  assert.equal(composeQuery({ text: ' ', site: 'arxiv.org' }, 'google'), 'site:arxiv.org')
  assert.equal(composeQuery({ text: '  ' }, 'google'), '')
})
test('author uses each engine syntax', () => {
  assert.equal(composeQuery({ text: 'x', author: 'lecun' }, 'scholar'), 'x author:"lecun"')
  assert.equal(composeQuery({ text: 'x', author: 'lecun' }, 'google'), 'x "lecun"')
})
test('language uses each engine syntax', () => {
  const f = { text: 'x', lang: 'zh' }
  assert.equal(new URL(buildUrl('google', f)).searchParams.get('lr'), 'lang_zh-CN|lang_zh-TW')
  assert.equal(new URL(buildUrl('scholar', { text: 'x', lang: 'fr' })).searchParams.get('lr'), 'lang_fr')
  assert.equal(composeQuery(f, 'bing'), 'x language:zh')
  assert.equal(composeQuery(f, 'brave'), 'x lang:zh')
  assert.equal(composeQuery(f, 'arxiv'), 'x')
})
test('campus search keeps its category', () => {
  assert.match(buildUrl('uofa', { text: 'a b' }, 'Courses'), /#q=a%20b&t=Courses&/)
})
test('every mode lists real engines and every engine builds a URL', () => {
  for (const m of Object.values(modes)) for (const e of m.engines) assert.ok(engines[e], e)
  for (const e of Object.keys(engines)) assert.equal(new URL(buildUrl(e, { text: 'x' })).protocol, 'https:')
})
test('recents tolerate corrupt data', () => {
  for (const raw of [null, '{', '{}', '[null,3,{"query":""}]']) assert.deepEqual(parseRecents(raw), [])
  assert.deepEqual(parseRecents('["old"]'), [{ query: 'old', time: null }])
})
test('recents dedupe and cap at 10', () => {
  let l = []
  for (let i = 0; i < 12; i++) l = addRecent(l, `q${i}`, i)
  l = addRecent(l, 'q5', 99)
  assert.equal(l.length, 10); assert.deepEqual(l[0], { query: 'q5', time: 99 })
  assert.equal(l.filter(r => r.query === 'q5').length, 1)
})

test('the selected engine must belong to the current mode', () => {
  assert.deepEqual(searchChoice('web', 'brave'), { engine: 'brave' })
  assert.deepEqual(searchChoice('web', 'invalid'), { engine: 'google' })
  assert.deepEqual(searchChoice('code', 'scholar'), { engine: 'github' })
  assert.deepEqual(searchChoice('academic', null), { engine: 'scholar' })
})

test('campus remembers UAlberta categories and defaults to Queen’s', () => {
  assert.deepEqual(searchChoice('campus', 'Courses'), { engine: 'uofa', category: 'Courses' })
  assert.deepEqual(searchChoice('campus', 'Main'), { engine: 'uofa', category: 'Main' })
  assert.deepEqual(searchChoice('campus', 'old'), { engine: 'queens' })
  assert.deepEqual(searchChoice('campus', null), { engine: 'queens' })
  assert.equal(buildUrl('queens', { text: 'fees & dates' }), 'https://www.queensu.ca/customsearch?term=fees%20%26%20dates')
})

test('shortcut matches prefer prefixes, preserve ties and leave original links in order', () => {
  const names = ['Google Scholar', 'Scholar Mirror', 'Semantic Scholar', 'WordSearch']
  const items = names.map((name) => ({ name }))
  assert.deepEqual(matchShortcuts(items, ' SchO '), [items[1], items[0], items[2]])
  assert.deepEqual(matchShortcuts(items, 's'), [])
  assert.deepEqual(matchShortcuts(items, '  '), [])
  assert.deepEqual(items.map((i) => i.name), names)
  assert.equal(matchShortcuts([...items, ...items], 'sch').length, 4)
})
