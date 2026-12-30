const embedded = /^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/]+=*$/i

function fragment(html) {
  const template = document.createElement('template')
  template.innerHTML = html
  return template
}

export function validateMarkup(html) {
  const template = fragment(html)
  const allowed = new Set(
    'P BR STRONG B EM I U S STRIKE DEL MARK A CODE PRE BLOCKQUOTE H1 H2 H3 H4 H5 H6 OL UL LI INPUT LABEL SPAN DIV HR IMG'.split(
      ' ',
    ),
  )
  for (const el of template.content.querySelectorAll('*')) {
    if (!allowed.has(el.tagName))
      throw new Error('Unexpected content in backup. Nothing was imported.')
    for (const attr of el.attributes) {
      if (
        !/^(class|data-type|data-checked|type|checked|disabled|start|target|rel|href|title|alt|src|width|height|dir|reversed|value|aria-label)$/i.test(
          attr.name,
        )
      )
        throw new Error('Unsupported formatting in backup. Nothing was imported.')
    }
    if (el.tagName === 'IMG' && !embedded.test(el.getAttribute('src') || ''))
      throw new Error('An image is missing from the backup. Export it again from the original app.')
    if (el.tagName === 'A' && /^(javascript|data|vbscript):/i.test(el.protocol))
      throw new Error('Unsupported link in backup.')
  }
}

async function encodeImage(src) {
  const url = new URL(src, document.baseURI)
  if (!['http:', 'https:', 'blob:'].includes(url.protocol))
    throw new Error('Unsupported image source.')
  const res = await fetch(url, { credentials: 'same-origin', signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error('Image unavailable.')
  const blob = await res.blob()
  if (!blob.type.startsWith('image/') || !blob.size) throw new Error('Image unavailable.')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export async function portableNotes(notes) {
  const result = [],
    cache = new Map()
  for (const note of notes) {
    let html = note.html
    if (/<img\b/i.test(html)) {
      const template = fragment(html)
      let changed = false
      for (const image of template.content.querySelectorAll('img')) {
        const src = image.getAttribute('src')
        if (embedded.test(src)) continue
        try {
          if (!src) throw Error()
          if (!cache.has(src)) cache.set(src, await encodeImage(src))
          image.setAttribute('src', cache.get(src))
          changed = true
        } catch {
          throw new Error(
            'Could not embed an image in “' +
              (note.title || 'Untitled') +
              '”. Replace it with an uploaded image and retry. No partial backup was saved.',
          )
        }
      }
      if (changed) html = template.innerHTML
    }
    validateMarkup(html)
    result.push({ ...note, html })
  }
  return result
}
