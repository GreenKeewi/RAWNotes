// The notebook stores Tiptap HTML. Keep that representation intact rather
// than converting to Markdown, which cannot express every mark or block.
const format = 'rawnotes-notebook'
const version = 1

export function backupJSON(notes, id, dark) {
  return JSON.stringify({ format, version, exportedAt: new Date().toISOString(), notes, id, dark })
}

export function readBackup(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Choose a RAWNotes backup (.json).')
  }
  if (
    data?.format !== format ||
    data.version !== version ||
    !Array.isArray(data.notes) ||
    !data.notes.length ||
    typeof data.dark !== 'boolean'
  )
    throw new Error('Unsupported backup. Choose a RAWNotes v1 JSON file.')
  const ids = new Set()
  for (const a of data.notes) {
    if (
      !a ||
      typeof a.id !== 'string' ||
      !a.id ||
      ids.has(a.id) ||
      typeof a.title !== 'string' ||
      typeof a.html !== 'string' ||
      !Number.isFinite(a.date) ||
      typeof a.tag !== 'string' ||
      typeof a.star !== 'boolean' ||
      (a.trash !== undefined && typeof a.trash !== 'boolean') ||
      (a.originalId !== undefined && typeof a.originalId !== 'string')
    )
      throw new Error('The backup has an invalid note. Nothing was imported.')
    ids.add(a.id)
  }
  if (!data.notes.some((a) => a.id === data.id && !a.trash))
    throw new Error('The backup is missing its active note.')
  return data
}

function identical(a, b, equivalents) {
  const match = equivalents.get(a.id)
  return (
    a.title === b.title &&
    (a.html === b.html || (match?.original === a.html && match.portable === b.html)) &&
    a.date === b.date &&
    a.star === b.star &&
    a.tag === b.tag &&
    !!a.trash === !!b.trash &&
    a.icon === b.icon
  )
}

export function mergeNotebook(existing, backup, equivalents = new Map()) {
  const notes = [...existing.notes]
  const fresh =
    notes.length === 1 &&
    notes[0].title === '' &&
    ['', '<p></p>'].includes(notes[0].html) &&
    !notes[0].star &&
    !notes[0].tag &&
    !notes[0].trash &&
    !backup.notes.some((n) => n.id === notes[0].id)
  if (fresh) notes.length = 0
  let added = 0,
    skipped = 0,
    copies = 0,
    id = existing.id
  const occupied = new Set(notes.map((n) => n.id))
  for (const incoming of backup.notes) {
    const origin = incoming.originalId || incoming.id
    const same = notes.find(
      (n) => (n.originalId || n.id) === origin && identical(n, incoming, equivalents),
    )
    if (same) {
      skipped++
      continue
    }
    let item = incoming
    if (occupied.has(item.id)) {
      item = { ...incoming, id: crypto.randomUUID(), originalId: origin }
      copies++
    }
    occupied.add(item.id)
    notes.push(item)
    if (incoming.id === backup.id) id = item.id
    added++
  }
  return {
    notebook: { notes, id, dark: fresh ? backup.dark : existing.dark },
    added,
    skipped,
    copies,
  }
}
