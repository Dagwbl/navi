import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Give the entire tree a versioned URL so imports, CSS URLs and data all
// resolve under the same release, even behind a caching proxy.
const folders = ['assets', 'css', 'data', 'js']
const hash = createHash('sha256')
for (const folder of folders) {
  const files = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
  for (const file of files.sort()) hash.update(file).update('\\0').update(readFileSync(file))
}
const prefix = 'static/' + hash.digest('hex').slice(0, 16)
const dir = join('dist', prefix)
mkdirSync(dir, { recursive: true })
for (const folder of folders) cpSync(folder, join(dir, folder), { recursive: true })

let page = readFileSync('index.html', 'utf8')
if (process.env.VERCEL) page = page.replace('<head>', '<head>\n  <meta name="spotlight-feed" content="/api/spotlight">')
writeFileSync('dist/index.html', page.replace(/(href|src)="(?=(assets|css|js)\/)/g, `$1="${prefix}/`))
console.log(`Built dist/index.html with ${prefix}/`)
