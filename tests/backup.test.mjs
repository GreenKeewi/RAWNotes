import assert from 'node:assert/strict'
import test from 'node:test'
import { backupJSON, readBackup, mergeNotebook } from '../src/backup.mjs'
const note = {
  id: '1',
  date: 1000,
  title: '日本 🌿',
  tag: 'Travel',
  icon: 1,
  star: true,
  html: '<h2>Title</h2><p><strong>bold</strong> <em>italic</em> <mark>bright</mark></p><img src="data:image/png;base64,iVBORw0KGgo=">',
}
const deleted = { ...note, id: '2', trash: true }
const original = { notes: [note, deleted], id: note.id, dark: true }
const backup = readBackup(backupJSON(original.notes, original.id, true))
test('preserves rich text, inline images, Unicode, flags and Trash', () => {
  const empty = {
    notes: [{ ...note, title: '', id: 'empty', tag: '', star: false, html: '' }],
    id: 'empty',
    dark: false,
  }
  assert.deepEqual(mergeNotebook(empty, backup).notebook, original)
})
test('imports do not overwrite edits and remain idempotent', () => {
  const local = { ...original, notes: [{ ...note, html: '<p>Edited locally</p>' }] }
  const first = mergeNotebook(local, backup)
  assert.equal(first.copies, 1)
  assert.equal(first.notebook.notes[0].html, '<p>Edited locally</p>')
  assert.notEqual(first.notebook.notes[1].id, note.id)
  assert.equal(first.notebook.notes[1].html, note.html)
  const repeat = mergeNotebook(first.notebook, backup)
  assert.equal(repeat.added, 0)
  assert.equal(repeat.skipped, 2)
})
test('rejects truncated, malformed, newer and duplicate-ID backups', () => {
  for (const value of [
    '{',
    'null',
    '{}',
    JSON.stringify({ ...backup, version: 2 }),
    JSON.stringify({ ...backup, notes: [note, note] }),
    JSON.stringify({ ...backup, notes: [{ ...note, html: 4 }] }),
  ])
    assert.throws(() => readBackup(value))
})
test('an embedded copy of a legacy hosted image matches only its unchanged original', () => {
  const local = { ...note, html: '<img src="/kyoto.webp">' }
  const matches = new Map([[note.id, { original: local.html, portable: note.html }]])
  const src = { ...original, notes: [local, deleted] }
  assert.equal(mergeNotebook(src, backup, matches).added, 0)
  local.html += '<p>New text</p>'
  assert.equal(mergeNotebook(src, backup, matches).copies, 1)
})
