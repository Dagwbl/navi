export const $ = (id) => document.getElementById(id)

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

export function iconFor(name, icon) {
  const letter = () => el('span', { className: 'icon icon-letter', ariaHidden: 'true', textContent: [...name][0] })
  if (!icon) return letter()
  if (!icon.endsWith('.png')) return el('span', { className: 'icon', ariaHidden: 'true', textContent: icon })
  const img = el('img', { className: 'icon', alt: '', width: 20, height: 20, src: new URL(`../assets/icons/${icon}`, import.meta.url).href })
  img.addEventListener('error', () => img.replaceWith(letter()), { once: true })
  return img
}

export function glyph(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('aria-hidden', 'true')
  const use = document.createElementNS(svg.namespaceURI, 'use')
  use.setAttribute('href', '#' + id)
  svg.append(use)
  return svg
}
