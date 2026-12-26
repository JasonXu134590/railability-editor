import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import type { Plugin } from 'vite'

interface Component {
  name: string
  version?: string
  license?: string
  range?: [number, number]
}

export function licenses(root: string): Plugin {
  const require = createRequire(resolve(root, 'package.json'))
  const sdkPackagePath = require.resolve('@railability/editor-sdk/package.json')
  const sdk = dirname(sdkPackagePath)
  const text = (path: string) => readFile(resolve(root, path), 'utf8')
  async function load() {
    const [notices, sdkLicense, vueLicense, fontLicense, sdkPackage, vuePackage, valancePackage] = await Promise.all([
      text(resolve(sdk, 'THIRD-PARTY-LICENSES.txt')), text(resolve(sdk, 'LICENSE')),
      text('node_modules/vue/LICENSE'), text('vendor/pdf-font/LICENSE.txt'),
      text(sdkPackagePath), text('node_modules/vue/package.json'), text('node_modules/@mizauka/valance-ui-vue/package.json'),
    ])
    const version = (manifest: string) => String(JSON.parse(manifest).version)
    const sections: string[] = []
    const components: Component[] = []
    let length = 0
    function append(section: string): [number, number] {
      // Record UTF-16 offsets for slicing the decoded text in the browser.
      const start = length + (sections.length ? 2 : 0)
      sections.push(section)
      length = start + section.length
      return [start, length]
    }
    append('Railability Editor Next — Third-party licenses')
    const vueVersion = version(vuePackage)
    append('Vue ' + vueVersion)
    components.push({ name: 'Vue', version: vueVersion, license: 'MIT', range: append(vueLicense) })
    const valance = JSON.parse(valancePackage) as {version: string; license?: string}
    append('Valance UI ' + valance.version + ' — ' + (valance.license || 'License metadata pending'))
    const valanceRange = valance.license ? append(await text('node_modules/@mizauka/valance-ui-vue/LICENSE')) : undefined
    components.push({ name: 'Valance UI', version: valance.version, license: valance.license, range: valanceRange })
    const sdkVersion = version(sdkPackage)
    append('Railability Editor SDK ' + sdkVersion)
    components.push({ name: 'Railability Editor SDK', version: sdkVersion, license: 'MIT', range: append(sdkLicense) })
    append('Noto Sans CJK')
    components.push({ name: 'Noto Sans CJK', license: 'SIL OFL 1.1', range: append(fontLicense) })
    const [coreStart] = append(notices)
    const entries = [...notices.matchAll(/^={72}\r?\n(?:([\w-]+) (\S+)\r?\nLicense: ([^\r\n]+)|Rust Standard Library — ([^\r\n]+))/gm)]
    if (!entries.length) throw new Error('Invalid Railability Editor SDK license inventory')
    for (const [index, match] of entries.entries()) {
      const [, name, release, license, rust] = match
      const start = notices.indexOf('\n', match.index!) + 1
      const end = entries[index + 1]?.index ?? notices.length
      components.push({
        name: rust ? 'Rust Standard Library' : name,
        version: rust || release,
        license,
        range: [coreStart + start, coreStart + end],
      })
    }
    const archive = gzipSync(sections.join('\n\n'), { level: 9 })
    const hash = createHash('sha256').update(archive).digest('hex').slice(0, 16)
    const file = 'THIRD-PARTY-LICENSES.' + hash + '.txt.gz'
    return new Map<string, string | Buffer>([
      ['licenses/index.json', JSON.stringify({ archive: file, length, components })],
      ['licenses/' + file, archive],
    ])
  }
  return {
    name: 'railability-license-inventory',
    async generateBundle() {
      for (const [fileName, source] of await load()) this.emitFile({ type: 'asset', fileName, source })
    },
    configureServer(server) {
      let pending: ReturnType<typeof load> | undefined
      server.middlewares.use(async (request, response, next) => {
        const path = request.url?.split('?')[0]?.slice(1)
        if (!path?.startsWith('licenses/')) return next()
        try {
          const source = (await (pending ??= load())).get(path)
          if (source === undefined) return next()
          response.setHeader('Content-Type', path.endsWith('.json') ? 'application/json; charset=utf-8' : 'application/gzip')
          response.end(source)
        } catch (error) {
          pending = undefined
          next(error)
        }
      })
    },
  }
}
