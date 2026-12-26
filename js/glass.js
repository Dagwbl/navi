import { createRefractionMap } from './vendor/liquid-glass/refractionMap.js'
import { $ } from './ui.js'

// Only the backdrop bends. The input, menu and focus targets stay in place.
const bar = $('searchForm')
const opaque = matchMedia('(prefers-reduced-transparency: reduce)')
const lens = 'url("#liquidGlass") blur(1.5px) saturate(145%)'
let lastSize

function updateLens() {
  if (opaque.matches || document.documentElement.dataset.layout !== 'scenic') return
  const width = bar.offsetWidth
  const height = bar.offsetHeight
  const size = width + 'x' + height
  if (!width || !height || size === lastSize) return

  const map = createRefractionMap('rounded', width, height, height / 2, .36, {
    width: height * 2, height,
  })
  if (!map) return
  // Percentage filter bounds stretch the edge map beyond the pill in Chrome.
  for (const node of [$('liquidGlass'), $('lensMap')]) {
    node.setAttribute('width', width)
    node.setAttribute('height', height)
  }
  $('lensMap').setAttribute('href', map.href)
  $('lensWarp').setAttribute('scale', map.scale)
  bar.style.setProperty('--lens', lens)
  lastSize = size
}

if (CSS.supports('backdrop-filter', lens)) {
  new ResizeObserver(updateLens).observe(bar)
  document.addEventListener('navi:preferences', updateLens)
  opaque.addEventListener('change', updateLens)
}
