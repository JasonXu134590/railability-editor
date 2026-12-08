import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import type { Plugin } from 'vite'

export function pdfFonts(root: string): Plugin {
  const manifest = JSON.parse(readFileSync(resolve(root, 'vendor/pdf-font/manifest.json'), 'utf8')) as {
    sha256: string; blocks: string[]
  }
  const directory = 'pdf-font/' + manifest.sha256.slice(0, 16)
  const names = new Set([...manifest.blocks, 'LICENSE.txt'])

  async function load() {
    const temporary = await mkdtemp(join(tmpdir(), 'railability-pdf-font-'))
    const fonts = join(temporary, 'font')
    try {
      const python = process.platform === 'win32' ? 'python' : 'python3'
      await promisify(execFile)(python, [resolve(root, 'scripts/pdf-font.py'), 'extract', fonts])
      const assets = await Promise.all([...names].map(async name => [name, await readFile(join(fonts, name))] as const))
      return new Map(assets)
    } finally {
      await rm(temporary, { recursive: true, force: true })
    }
  }

  return {
    name: 'railability-pdf-fonts',
    config: () => ({ define: { __RAILABILITY_PDF_FONT_DIR__: JSON.stringify(directory + '/') } }),
    async generateBundle() {
      for (const [name, source] of await load()) {
        this.emitFile({ type: 'asset', fileName: directory + '/' + name, source })
      }
    },
    configureServer(server) {
      let assets: ReturnType<typeof load> | undefined
      server.middlewares.use('/' + directory, async (request, response, next) => {
        const name = request.url?.slice(1).split('?')[0]
        if (!name || !names.has(name)) { next(); return }
        try {
          assets ??= load()
          const source = (await assets).get(name)
          response.setHeader('Content-Type', name === 'LICENSE.txt' ? 'text/plain; charset=utf-8' : 'application/gzip')
          response.end(source)
        } catch (reason) {
          assets = undefined
          next(reason)
        }
      })
    },
  }
}
