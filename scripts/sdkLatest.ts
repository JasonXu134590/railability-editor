import { existsSync } from 'node:fs'
import { readdir, readFile, stat } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, extname, join, relative, resolve, sep } from 'node:path'
import type { Plugin } from 'vite'

const TOOLING = new Set([
  'src', 'package.json', '_headers',
  'copy-assets.mjs', 'copy-assets.d.mts', 'vite.mjs', 'vite.d.mts',
])
const EXCLUDED_EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.cts'])
const REQUIRED_FILES = [
  'index.js', 'routes.js', 'prepare-worker.js', 'route-worker.js',
  'examples/playground.html', 'examples/sample.json',
]
const MIME: Record<string, string> = {
  '.wasm': 'application/wasm',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.html': 'text/html; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}

function resolveSdkSource(root: string): string {
  if (process.env.RAILABILITY_SDK_DIR) {
    return resolve(root, process.env.RAILABILITY_SDK_DIR)
  }
  const require = createRequire(resolve(root, 'package.json'))
  try {
    return dirname(require.resolve('@railability/sdk/package.json'))
  } catch { /* optional standalone @railability/sdk package */ }
  const coreSdk = resolve(root, '../Railability-Core/target/sdk')
  if (existsSync(join(coreSdk, 'asset-manifest.json'))) {
    return coreSdk
  }
  return dirname(require.resolve('@railability/editor-sdk/package.json'))
}

async function collectFiles(source: string): Promise<Map<string, Buffer>> {
  const manifestPath = join(source, 'asset-manifest.json')
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as Record<string, unknown>
  for (const name of REQUIRED_FILES) {
    const info = await stat(join(source, name)).catch(() => null)
    if (!info?.isFile()) throw new Error(`Missing SDK resource: ${name}`)
  }
  for (const value of Object.values(manifest)) {
    if (typeof value !== 'string') throw new Error(`Invalid SDK asset manifest entry: ${String(value)}`)
    const resolved = resolve(source, value)
    const rel = relative(source, resolved)
    if (rel.startsWith('..') || rel.includes(`..${sep}`)) throw new Error(`Invalid SDK asset: ${value}`)
    const info = await stat(resolved).catch(() => null)
    if (!info?.isFile()) throw new Error(`Missing SDK asset: ${value}`)
  }
  const entries = new Map<string, Buffer>()
  async function walk(directory: string) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const full = join(directory, entry.name)
      const rel = relative(source, full).split(sep).join('/')
      const top = rel.split('/')[0]
      if (TOOLING.has(top)) continue
      if (entry.isDirectory()) {
        await walk(full)
      } else if (entry.isFile() && !EXCLUDED_EXTENSIONS.has(extname(entry.name))) {
        entries.set(rel, await readFile(full))
      }
    }
  }
  await walk(source)
  return entries
}

export function sdkLatest(root: string): Plugin {
  const source = resolveSdkSource(root)
  let pending: Promise<Map<string, Buffer>> | undefined
  const load = () => (pending ??= collectFiles(source))

  return {
    name: 'railability-sdk-latest',
    async generateBundle() {
      for (const [name, content] of await load()) {
        this.emitFile({ type: 'asset', fileName: `sdk/latest/${name}`, source: content })
      }
    },
    configureServer(server) {
      server.middlewares.use('/sdk/latest', async (request, response, next) => {
        const name = (request.url ?? '').split('?')[0].replace(/^\/+/, '')
        if (!name) return next()
        try {
          const content = (await load()).get(name)
          if (!content) return next()
          response.setHeader('Content-Type', MIME[extname(name)] ?? 'application/octet-stream')
          response.setHeader('Access-Control-Allow-Origin', '*')
          response.setHeader('Cache-Control', name.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache')
          response.end(content)
        } catch (error) {
          pending = undefined
          next(error)
        }
      })
    },
  }
}
