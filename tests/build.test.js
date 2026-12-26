import test from 'node:test'
import assert from 'node:assert/strict'
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

test('production URLs change together when a nested module or stylesheet changes', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'navi-test-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  for (const file of ['index.html', 'css', 'js', 'assets', 'data']) {
    cpSync(new URL('../' + file, import.meta.url), join(cwd, file), { recursive: true })
  }
  function build() {
    execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/build.js', import.meta.url))], { cwd, env: { ...process.env, VERCEL: '1' } })
    const html = readFileSync(join(cwd, 'dist/index.html'), 'utf8')
    assert.ok(html.includes('name="spotlight-feed" content="/api/spotlight"'))
    const paths = [...html.matchAll(/(?:href|src)="([^"#]+)"/g)].map((m) => m[1]).filter((path) => !path.startsWith('https://'))
    const prefix = paths[0].match(/^static\/[a-f0-9]{16}\//)[0]
    assert.ok(paths.includes(prefix + 'js/main.js'))
    assert.ok(paths.includes(prefix + 'css/style.css'))
    assert.ok(paths.every((path) => path.startsWith(prefix)))
    for (const file of ['js/search.js', 'css/style.css', 'assets/icons/queens.png', 'data/navigation.json', 'data/settings.json']) {
      assert.deepEqual(readFileSync(join(cwd, 'dist', prefix, file)), readFileSync(join(cwd, file)))
    }
    return prefix
  }
  const first = build()
  assert.equal(build(), first)
  appendFileSync(join(cwd, 'js/search.js'), '\n// New release')
  const second = build()
  assert.notEqual(second, first)
  appendFileSync(join(cwd, 'css/style.css'), '\n/* Another release */')
  assert.notEqual(build(), second)
})
