export const externalConverter = new URL('https://railab.cc/x2/')

export function embeddedConverterUrl() {
  const { hostname, origin, protocol } = location
  if (protocol === 'https:' && hostname.endsWith('.railab.cc') ||
      (protocol === 'http:' || protocol === 'https:') && ['localhost', '127.0.0.1'].includes(hostname)) {
    const url = new URL('?embed=editor', externalConverter)
    url.searchParams.set('editorOrigin', origin)
    return url
  }
}

export function convertedFile(data: unknown) {
  if (typeof data !== 'object' || data === null) return
  const { type, name, bytes } = data as Record<string, unknown>
  if (type !== 'x2railx:result:v1' || typeof name !== 'string' || !/^[^/\\\u0000-\u001f]{1,250}\.railx$/i.test(name)) return
  if (!(bytes instanceof ArrayBuffer) || bytes.byteLength < 8 || bytes.byteLength > 512 * 1024 * 1024) return
  const header = new Uint8Array(bytes, 0, 8)
  if ([82, 65, 73, 76, 88, 4, 0, 0].every((byte, i) => header[i] === byte)) return new File([bytes], name)
}

export async function isConvertibleMap(file: File) {
  if (/\.(?:cslmap(?:\.gz)?|gz)$/i.test(file.name)) return true
  if (/\.railx\.json$/i.test(file.name)) return false
  if (!/\.(?:json|txt)$/i.test(file.name)) return false
  const prefix = (await file.slice(0, 64 * 1024).text()).trimStart()
  if (prefix.startsWith('RAILX') || /"schema"\s*:\s*"railx\.project"/.test(prefix)) return false
  // JSON exported by AARC may itself be stored as a JSON string.
  const header = prefix.startsWith('"') ? prefix.replace(/\\"/g, '"') : prefix
  return /^\s*(?:<\?xml[^>]*>\s*)?<CSLExportXML[\s>]/i.test(header)
    || /\.(?:aarc|rmp)\.json$/i.test(file.name)
    || /"schema"\s*:\s*"aarc\.project"/.test(header)
    || /"graph"\s*:\s*\{/.test(header)
    || /"points"\s*:\s*\[\s*\{[^}]*"pos"\s*:/.test(header)
}
