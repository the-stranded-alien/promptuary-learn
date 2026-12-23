#!/usr/bin/env node
// Shows the page at http://localhost:8700 and builds it again when a file in content/ changes.
import { createServer } from 'node:http'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, statSync, watch } from 'node:fs'
import { dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), SITE = join(ROOT, 'site'), PORT = +process.argv[2] || 8700
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json' }
const build = () => spawnSync('node', [join(ROOT, 'tools/build.mjs')], { stdio: 'inherit' })
build()
let soon; watch(join(ROOT, 'content'), () => { clearTimeout(soon); soon = setTimeout(build, 200) })
createServer((req, res) => {
  const file = join(SITE, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/\/$/, '/index.html'))
  if (!existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404); return res.end() }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain', 'cache-control': 'no-store' }); res.end(readFileSync(file))
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}`))
