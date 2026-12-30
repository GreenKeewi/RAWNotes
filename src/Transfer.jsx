import React, { useRef, useState } from 'react'
import { Download, Upload, ChevronLeft, FileText } from 'lucide-react'
import { backupJSON, readBackup } from './backup.mjs'
import { portableNotes, validateMarkup } from './portableImages'

export default function Transfer({ notes, id, dark, back, markdown, restore, lock }) {
  const file = useRef(null)
  const [pending, preview] = useState(null)
  const [message, report] = useState('')
  const [busy, setBusy] = useState(false)
  async function perform(label, work) {
    if (busy) return
    lock(true)
    setBusy(true)
    report(label)
    try {
      await work()
    } catch (e) {
      report(
        e.name === 'QuotaExceededError'
          ? 'Not enough browser storage. No notes were added.'
          : e.message || 'Transfer failed. Please try again.',
      )
    } finally {
      lock(false)
      setBusy(false)
    }
  }
  function download() {
    perform('Packing notes and images…', async () => {
      const portable = await portableNotes(notes)
      const blob = new Blob([backupJSON(portable, id, dark)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'RAWNotes-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 60000)
      report('Backup prepared · ' + notes.length + ' notes including Trash. Keep the file private.')
    })
  }
  function choose(event) {
    const picked = event.target.files[0]
    event.target.value = ''
    if (!picked) return
    perform('Checking backup…', async () => {
      const data = readBackup(await picked.text())
      for (const n of data.notes) validateMarkup(n.html)
      preview(data)
      report('')
    })
  }
  function confirm() {
    perform('Saving notes…', async () => {
      const { added, skipped, copies } = await restore(pending)
      preview(null)
      report(
        added +
          ' added · ' +
          skipped +
          ' already here' +
          (copies ? ' · ' + copies + ' saved as separate copies' : ''),
      )
    })
  }
  return (
    <div className="pane transfer">
      <button disabled={busy} onClick={back}>
        <ChevronLeft />
        Notes
      </button>
      {pending ? (
        <>
          <p>
            {pending.notes.length} notes in this backup, including{' '}
            {pending.notes.filter((n) => n.trash).length} in Trash. Existing notes stay. Exact
            duplicates are skipped and changed versions are kept separately.
          </p>
          <button disabled={busy} onClick={confirm}>
            <Upload />
            Merge notes
          </button>
          <button
            disabled={busy}
            onClick={() => {
              preview(null)
              report('')
            }}
          >
            Cancel
          </button>
        </>
      ) : (
        <>
          <button disabled={busy} onClick={download}>
            <Download />
            Export all notes
          </button>
          <button disabled={busy} onClick={() => file.current.click()}>
            <Upload />
            Import all notes
          </button>
          <input hidden type="file" accept=".json,application/json" ref={file} onChange={choose} />
          <p>
            JSON backups include formatting, images, favorites, and Trash. Only import files you
            trust.
          </p>
          <button disabled={busy} onClick={markdown}>
            <FileText />
            Export current note as Markdown
          </button>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  )
}
