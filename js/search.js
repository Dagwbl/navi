export const engines = {
  google: { label: 'Google', icon: 'google.png', url: 'https://www.google.com/search?q={query}' },
  bing: { label: 'Bing', icon: 'bing.png', url: 'https://www.bing.com/search?q={query}' },
  brave: { label: 'Brave', icon: 'brave.png', url: 'https://search.brave.com/search?q={query}' },
  duckduckgo: { label: 'DuckDuckGo', icon: 'duckduckgo.png', url: 'https://duckduckgo.com/?q={query}' },
  baidu: { label: 'Baidu', icon: 'baidu.png', url: 'https://www.baidu.com/s?wd={query}' },
  zhihu: { label: 'Zhihu', icon: 'zhihu.png', url: 'https://www.zhihu.com/search?type=content&q={query}' },
  weixin: { label: 'Weixin', icon: 'weixin.png', url: 'https://weixin.sogou.com/weixin?type=2&query={query}' },
  bilibili: { label: 'Bilibili', icon: 'bilibili.png', url: 'https://search.bilibili.com/all?keyword={query}' },
  rednote: { label: 'Rednote', icon: 'rednote.png', url: 'https://www.xiaohongshu.com/search_result/?type=51&keyword={query}' },
  youtube: { label: 'YouTube', icon: 'youtube.png', url: 'https://www.youtube.com/results?search_query={query}' },
  douban: { label: 'Douban', icon: 'douban.png', url: 'https://www.douban.com/search?q={query}' },
  scholar: { label: 'Google Scholar', icon: 'scholar.png', url: 'https://scholar.google.com/scholar?q={query}' },
  semantic: { label: 'Semantic Scholar', icon: 'semantic.png', url: 'https://www.semanticscholar.org/search?q={query}' },
  arxiv: { label: 'arXiv', icon: 'arxiv.png', url: 'https://arxiv.org/search/?query={query}&searchtype=all' },
  scite: { label: 'Scite', icon: 'scite.png', url: 'https://scite.ai/search?query={query}' },
  github: { label: 'GitHub', icon: 'github.png', url: 'https://github.com/search?q={query}' },
  stackoverflow: { label: 'Stack Overflow', icon: 'stackoverflow.png', url: 'https://stackoverflow.com/search?q={query}' },
  mdn: { label: 'MDN', icon: 'mdn.png', url: 'https://developer.mozilla.org/en-US/search?q={query}' },
  npm: { label: 'npm', icon: 'npm.png', url: 'https://www.npmjs.com/search?q={query}' },
  queens: { label: 'Queen’s University', icon: 'queens.png', url: 'https://www.queensu.ca/customsearch?term={query}' },
  uofa: { label: 'UAlberta', icon: 'uofa.png', url: 'https://www.ualberta.ca/en/search/index.html#q={query}&t={category}&sort=relevancy' },
  metaso: { label: 'Metaso', icon: 'metaso.png', url: 'https://metaso.cn/?q={query}' },
  perplexity: { label: 'Perplexity', icon: 'perplexity.png', url: 'https://www.perplexity.ai/search?q={query}' },
}

// Each mode defaults to its first engine until the user picks one.
export const modes = {
  web: {
    label: 'Web',
    placeholder: 'Search the web',
    engines: ['google', 'brave', 'bing', 'duckduckgo', 'baidu', 'zhihu', 'weixin', 'bilibili', 'youtube', 'rednote', 'douban'],
  },
  academic: {
    label: 'Academic',
    placeholder: 'Search papers, authors, methods',
    engines: ['scholar', 'semantic', 'arxiv', 'scite', 'google', 'bing', 'brave', 'duckduckgo'],
  },
  ai: {
    label: 'AI',
    placeholder: 'Ask a question',
    engines: ['perplexity', 'metaso', 'google', 'brave', 'bing', 'duckduckgo'],
  },
  code: {
    label: 'Code',
    placeholder: 'Search code, errors, packages',
    engines: ['github', 'stackoverflow', 'mdn', 'npm', 'google', 'bing', 'brave', 'duckduckgo'],
  },
  campus: {
    label: 'Campus',
    placeholder: 'Search pages and people',
    engines: ['queens', 'uofa'],
  },
}

const LANGUAGE_OPERATOR = { bing: 'language', brave: 'lang' }
const LANGUAGE_PARAM = ['google', 'scholar']

export function composeQuery(filters, engineKey) {
  const get = (key) => (filters[key] ?? '').trim()
  const words = (key) => get(key).split(/\s+/).filter(Boolean)
  const parts = []
  if (get('text')) parts.push(get('text'))
  if (get('exact')) parts.push(`"${get('exact')}"`)
  parts.push(...words('exclude').map((w) => `-${w}`))
  if (words('any').length) parts.push(`(${words('any').join(' OR ')})`)
  if (get('site')) parts.push(`site:${get('site')}`)
  if (get('filetype')) parts.push(`filetype:${get('filetype')}`)
  if (get('title')) parts.push(`intitle:"${get('title')}"`)
  if (get('author')) parts.push(`${engineKey === 'scholar' ? 'author:' : ''}"${get('author')}"`)
  if (get('after')) parts.push(`after:${get('after')}`)
  if (get('before')) parts.push(`before:${get('before')}`)
  if (get('lang') && parts.length && LANGUAGE_OPERATOR[engineKey]) {
    parts.push(`${LANGUAGE_OPERATOR[engineKey]}:${get('lang')}`)
  }
  return parts.join(' ')
}

export function buildUrl(engineKey, filters, category = 'Main') {
  const query = encodeURIComponent(composeQuery(filters, engineKey))
  let url = engines[engineKey].url
    .replace('{query}', () => query)
    .replace('{category}', () => encodeURIComponent(category))
  if (filters.lang && LANGUAGE_PARAM.includes(engineKey)) {
    const value = filters.lang === 'zh' ? 'lang_zh-CN|lang_zh-TW' : `lang_${filters.lang}`
    url += `&lr=${encodeURIComponent(value)}`
  }
  return url
}

export function parseRecents(raw) {
  try {
    const list = JSON.parse(raw)
    if (!Array.isArray(list)) return []
    return list
      .map((r) => (typeof r === 'string' ? { query: r, time: null } : { query: r?.query, time: r?.time ?? null }))
      .filter((r) => typeof r.query === 'string' && r.query)
  } catch {
    return []
  }
}

export function addRecent(list, query, time) {
  return [{ query, time }, ...list.filter((r) => r.query !== query)].slice(0, 10)
}

// Keep the original UAlberta values so saved campus searches still work.
const albertaCategories = ['Main', 'Programs', 'Courses', 'People', 'News', 'Services', 'Policies']

export function searchOptions(mode) {
  return modes[mode].engines.flatMap((engine) => {
    const { label, icon } = engines[engine]
    if (engine !== 'uofa') return [{ value: engine, engine, label, icon }]
    return albertaCategories.map((category) => ({
      value: category, engine, category, icon,
      label: category === 'Main' ? label : `${label} · ${category}`,
    }))
  })
}

export function searchChoice(mode, saved) {
  const options = searchOptions(mode)
  const { engine, category } = options.find((o) => o.value === saved) ?? options[0]
  return category ? { engine, category } : { engine }
}

export function matchShortcuts(items, text) {
  const term = text.trim().toLowerCase()
  if (term.length < 2) return []
  const rank = (item) => item.name.toLowerCase().indexOf(term)
  return items.filter((item) => rank(item) >= 0)
    .sort((a, b) => rank(a) - rank(b)).slice(0, 4)
}
