import { createRefractionMap } from './vendor/liquid-glass/refractionMap.js'

const filters = document.querySelector('.symbols')
const opaque = matchMedia('(prefers-reduced-transparency: reduce)')
const filterValue = (id) => `url("#${id}") blur(3px) saturate(140%)`
const ns = filters.namespaceURI

if (CSS.supports('backdrop-filter', filterValue('navi-glass'))) {
  const observer = new ResizeObserver((entries) => {
    for (const { target, borderBoxSize } of entries) {
      if (opaque.matches) continue
      const box = borderBoxSize[0]
      const width = Math.round(box.inlineSize)
      const height = Math.round(box.blockSize)
      if (!width || !height) continue
      const radius = parseFloat(getComputedStyle(target).borderTopLeftRadius)
      const bar = target.id === 'searchForm'
      const depth = bar ? height : Math.min(56, width, height)
      const map = createRefractionMap('rounded', width, height, radius, bar ? .36 : .19, {
        width: depth * 2, height: depth,
      })
      if (!map) continue

      const id = `navi-lens-${target.id}`
      let filter = document.getElementById(id)
      if (!filter) {
        filter = document.createElementNS(ns, 'filter')
        filter.id = id
        filter.setAttribute('filterUnits', 'userSpaceOnUse')
        filter.setAttribute('color-interpolation-filters', 'sRGB')
        filter.setAttribute('x', '0')
        filter.setAttribute('y', '0')
        const image = document.createElementNS(ns, 'feImage')
        image.setAttribute('preserveAspectRatio', 'none')
        image.setAttribute('result', 'offsets')
        const warp = document.createElementNS(ns, 'feDisplacementMap')
        warp.setAttribute('in', 'SourceGraphic')
        warp.setAttribute('in2', 'offsets')
        warp.setAttribute('xChannelSelector', 'R')
        warp.setAttribute('yChannelSelector', 'G')
        filter.append(image, warp)
        filters.append(filter)
      }

      const [image, warp] = filter.children
      for (const node of [filter, image]) {
        node.setAttribute('width', width)
        node.setAttribute('height', height)
      }
      image.setAttribute('href', map.href)
      warp.setAttribute('scale', map.scale)
      target.style.setProperty('--lens', filterValue(id))
    }
  })

  const surfaces = document.querySelectorAll('[data-glass]')
  for (const surface of surfaces) observer.observe(surface, { box: 'border-box' })
  opaque.addEventListener('change', () => {
    if (opaque.matches) return
    for (const surface of surfaces) {
      observer.unobserve(surface)
      observer.observe(surface, { box: 'border-box' })
    }
  })
}
