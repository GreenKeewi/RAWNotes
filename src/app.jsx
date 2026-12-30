import { useSelectionToolbar } from './useSelectionToolbar'
import { Presence, useMarkMotion, moveBlocks } from './Motion'
import { ArrowUp, ArrowDown } from 'lucide-react'
import { closeHistory } from '@tiptap/pm/history'
import { Selection } from '@tiptap/pm/state'
import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import Transfer from './Transfer'
import { portableNotes } from './portableImages'
import { mergeNotebook } from './backup.mjs'
import { get, set, update } from 'idb-keyval'
import { GlassCard } from './components/liquid-glass/glass-card'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import Highlight from '@tiptap/extension-highlight'
import Image from '@tiptap/extension-image'
import Placeholder from '@tiptap/extension-placeholder'
import { Markdown } from '@tiptap/markdown'
import { DragHandle } from '@tiptap/extension-drag-handle-react'
import {
  Search,
  Sun,
  Moon,
  Trash2,
  Star,
  Download,
  Copy,
  RotateCcw,
  Plus,
  Bold,
  Italic,
  Underline,
  Highlighter,
  Link,
  List,
  ListOrdered,
  ListTodo,
  Quote,
  Code,
  Image as Picture,
  Heading1,
  Heading2,
  Heading3,
  Minus,
  Type,
  GripVertical,
  Layers,
} from 'lucide-react'
const uid = () => crypto.randomUUID()
const note = (title = '', html = '', tag = '', star = false, icon = 0) => ({
  title,
  html,
  tag,
  star,
  icon,
  id: uid(),
  date: Date.now(),
})
import {
  GlassPopover,
  GlassPopoverTrigger,
  GlassPopoverContent,
} from './components/liquid-glass/glass-popover'
import {
  GlassButtonGroup,
  GlassButtonGroupItem,
} from './components/liquid-glass/glass-button-group'
// Keep the original key so existing notebooks survive the rename.
const storageKey = 'folio-v1'
const seed = [note()]
function Button({ i: I, t, fn, on, children, cl = '' }) {
  return (
    <button type="button" title={t} aria-label={t} className={cl + (on ? ' on' : '')} onClick={fn}>
      {I && <I />}
      {children}
    </button>
  )
}
function App({ initial }) {
  const [notes, setNotes] = useState(initial.notes),
    [id, setCurrentId] = useState(initial.id),
    [dark, setDark] = useState(initial.dark),
    [menu, setMenu] = useState(''),
    [q, setQuery] = useState(''),
    [error, setError] = useState(false),
    [slash, setSlash] = useState(null),
    [highlighted, setHighlighted] = useState(0),
    [, refreshEditorState] = useState(0)
  const [transferring, lockTransfer] = useState(false)
  async function restore(backup) {
    if (error) throw new Error('Save failed. Export your current notebook before importing.')
    // Older notes may reference an image on the original host. Compare its
    // portable form without changing the locally stored HTML.
    const equivalents = new Map()
    const incomingIds = new Set(backup.notes.map((n) => n.originalId || n.id))
    for (const local of notes) {
      if (
        !incomingIds.has(local.originalId || local.id) ||
        !/<img[^>]* src="(?!data:)/i.test(local.html)
      )
        continue
      try {
        const [portable] = await portableNotes([local])
        equivalents.set(local.id, { original: local.html, portable: portable.html })
      } catch {
        // If the old host cannot serve the image, keep both versions.
      }
    }
    let merged
    await update(storageKey, (stored) => {
      merged = mergeNotebook(stored || { notes, id, dark }, backup, equivalents)
      return merged.notebook
    })
    const notebook = merged.notebook
    setNotes(notebook.notes)
    setDark(notebook.dark)
    if (notebook.id !== id) main.current.scrollTop = 0
    setCurrentId(notebook.id)
    return merged
  }
  const currentNote = notes.find((a) => a.id === id),
    main = useRef(),
    file = useRef(),
    title = useRef(),
    rev = useRef(0)
  function patch(data, key = id) {
    setNotes((ns) => ns.map((a) => (a.id === key ? { ...a, ...data } : a)))
  }
  function openNote(a, f = false) {
    if (a.id !== id && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const article = main.current.querySelector('article')
      const prev = article.cloneNode(true)
      prev.inert = true
      prev.setAttribute('aria-hidden', 'true')
      prev.classList.add('previous-note')
      prev.querySelectorAll('.drag-handle,.mark-frame').forEach((el) => el.remove())
      prev.style.top = -main.current.scrollTop + 'px'
      main.current.parentElement.appendChild(prev)
      const anim = prev.animate([{ opacity: 1 }, { opacity: 0, translate: '0 -5px' }], {
        duration: 155,
        easing: 'ease-out',
      })
      anim.onfinish = anim.oncancel = () => prev.remove()
      article.animate(
        [
          { opacity: 0.2, translate: '0 6px' },
          { opacity: 1, translate: '0 0' },
        ],
        { duration: 230, easing: 'cubic-bezier(.2,.8,.25,1)' },
      )
    }
    setCurrentId(a.id)
    setMenu('')
    setSlash(null)
    main.current.scrollTop = 0
    if (f) requestAnimationFrame(() => title.current.focus())
  }
  function createNote(a = note()) {
    setNotes((ns) => [a, ...ns])
    openNote(a, true)
  }
  function toggle(k) {
    setQuery('')
    setSlash(null)
    setMenu(menu === k ? '' : k)
  }
  const editor = useEditor(
    {
      onFocus: () => refreshEditorState((x) => x + 1),
      onBlur: () => refreshEditorState((x) => x + 1),
      extensions: [
        StarterKit.configure({ link: { openOnClick: false, defaultProtocol: 'https' } }),
        TaskList,
        TaskItem.configure({ nested: true }),
        Highlight,
        Markdown,
        Image.configure({ allowBase64: true }),
        Placeholder.configure({ placeholder: "Type '/' for commands" }),
      ],
      content: currentNote.html,
      onCreate: ({ editor: e }) => {
        if (e.state.doc.firstChild?.type.name === 'image' && e.state.doc.childCount > 1)
          e.commands.setTextSelection(2)
      },
      onUpdate: ({ editor: e }) => {
        patch({ html: e.getHTML() }, currentNote.id)
        detect(e)
      },
      onSelectionUpdate: ({ editor: e }) => {
        refreshEditorState((x) => x + 1)
        detect(e)
      },
      editorProps: { attributes: { 'aria-label': 'Note body' } },
    },
    [id],
  )
  useMarkMotion(editor)
  function detect(e) {
    const { empty, $from, from } = e.state.selection,
      m = empty && $from.parent.textBetween(0, $from.parentOffset).match(/(?:^|\s)\/([a-z]*)$/i)
    if (!m) return setSlash(null)
    const p = e.view.coordsAtPos(from)
    setHighlighted(0)
    setMenu('')
    setSlash({
      text: m[1],
      from: from - m[1].length - 1,
      to: from,
      x: Math.max(8, Math.min(innerWidth - 254, p.left)),
      y: p.bottom + 310 > innerHeight ? Math.max(6, p.top - 308) : p.bottom + 5,
    })
  }
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.title = (currentNote.title || 'Untitled') + ' — RAWNotes'
    const r = ++rev.current
    set(storageKey, { notes, id, dark })
      .then(() => {
        if (rev.current === r) {
          setError(false)
        }
      })
      .catch(() => setError(true))
  }, [notes, id, dark])
  useEffect(() => {
    title.current.style.height = 'auto'
    title.current.style.height = title.current.scrollHeight + 'px'
  }, [id, currentNote.title])
  const blocks = [
    [Type, 'Text', 'setParagraph'],
    [Heading1, 'Heading 1', 'toggleHeading', { level: 1 }],
    [Heading2, 'Heading 2', 'toggleHeading', { level: 2 }],
    [Heading3, 'Heading 3', 'toggleHeading', { level: 3 }],
    [ListTodo, 'Checklist', 'toggleTaskList'],
    [List, 'Bullet list', 'toggleBulletList'],
    [ListOrdered, 'Numbered list', 'toggleOrderedList'],
    [Quote, 'Quote', 'toggleBlockquote'],
    [Code, 'Code block', 'toggleCodeBlock'],
    [Minus, 'Divider', 'setHorizontalRule'],
    [Picture, 'Image', 'image'],
  ]
  const filtered = blocks.filter(
    (b) =>
      !slash ||
      (b[1] + (b[2] === 'toggleTaskList' ? ' todo task' : ''))
        .toLowerCase()
        .includes(slash.text.toLowerCase()),
  )
  function run(command, arg) {
    let c = editor.chain().focus()
    if (slash) c = c.deleteRange(slash)
    if (command === 'image') {
      c.run()
      file.current.click()
    } else if (slash) moveBlocks(editor, () => c[command](arg).run())
    else c[command](arg).run()
    setSlash(null)
    setMenu('')
    refreshEditorState((x) => x + 1)
  }
  function trashNote() {
    let other = notes.find((a) => !a.trash && a !== currentNote)
    patch({ trash: true })
    other ? openNote(other) : createNote()
  }
  function exportMarkdown() {
    let a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob(
        [
          '# ' +
            currentNote.title +
            '\n\n' +
            editor
              .getMarkdown()
              .replaceAll('(/kyoto.webp)', '(' + location.origin + '/kyoto.webp)'),
        ],
        { type: 'text/markdown' },
      ),
    )
    a.download = (currentNote.title || 'Untitled') + '.md'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    setMenu('')
  }
  useEffect(() => {
    function key(e) {
      if (transferring) {
        e.preventDefault()
        return
      }
      const k = e.key.toLowerCase()
      if (k === 'escape') {
        setMenu('')
        setSlash(null)
        return
      }
      if (e.altKey && e.code === 'KeyN') {
        e.preventDefault()
        createNote()
        return
      }
      if ((e.metaKey || e.ctrlKey) && k === 'k') {
        e.preventDefault()
        toggle('Search')
        return
      }
      if (menu === 'Search' && k === 'enter' && results.length && e.target.tagName === 'INPUT') {
        e.preventDefault()
        openNote(results[0])
        return
      }
      if (!slash || !filtered.length) return
      if (['ArrowUp', 'ArrowDown', 'Enter'].includes(e.key)) {
        e.preventDefault()
        e.stopPropagation()
        if (k === 'enter') run(...filtered[highlighted].slice(2))
        else
          setHighlighted(
            (highlighted + (k === 'arrowup' ? -1 : 1) + filtered.length) % filtered.length,
          )
      }
    }
    document.addEventListener('keydown', key, true)
    return () => document.removeEventListener('keydown', key, true)
  })
  useEffect(() => {
    document.querySelector('.slash .on')?.scrollIntoView({ block: 'nearest' })
  }, [highlighted])
  const results = notes
    .slice()
    .sort((a, b) => Number(b.star) - Number(a.star))
    .filter(
      (a) =>
        !a.trash &&
        (!q ||
          (a.title + ' ' + a.tag + ' ' + a.html.replace(/<[^>]*>/g, ' '))
            .toLowerCase()
            .includes(q.toLowerCase())),
    )
  const blockMenu = (
    <>
      {filtered.map(([I, t, c, arg], i) => (
        <Button key={t} i={I} t={t} on={!!slash && highlighted === i} fn={() => run(c, arg)}>
          {t}
        </Button>
      ))}
      {!filtered.length && <small>No matching blocks</small>}
    </>
  )
  const grip = useRef(null),
    [target, setTarget] = useState(null),
    popup = useRef(null)
  const active = menu === 'block' && target?.editor === editor
  function showBlock(event, element) {
    if (!element || !editor.view.dom.contains(element) || element === editor.view.dom) return
    const root = editor.view.dom
    let block = element.closest('li') || element
    while (block.tagName !== 'LI' && block.parentElement !== root) block = block.parentElement
    const parent = block.parentElement
    const pos = editor.view.posAtDOM(parent, Array.prototype.indexOf.call(parent.childNodes, block))
    const $p = editor.state.doc.resolve(pos),
      node = $p.nodeAfter
    if (!node || node.isText) return
    event.preventDefault()
    const rect = block.getBoundingClientRect()
    setTarget({
      pos,
      node,
      editor: editor,
      block,
      prev: $p.nodeBefore,
      next: $p.parent.maybeChild($p.index() + 1),
      x: event.clientX || rect.left,
      y: event.clientY || rect.top,
    })
    setSlash(null)
    setMenu('block')
  }
  React.useLayoutEffect(() => {
    if (!active) return
    const el = popup.current,
      box = el.getBoundingClientRect()
    el.style.left = Math.max(8, Math.min(target.x, innerWidth - box.width - 10)) + 'px'
    el.style.top = Math.max(8, Math.min(target.y, innerHeight - box.height - 10)) + 'px'
    const block = target.block
    block.classList.add('block-target')
    el.focus({ preventScroll: true })
    const dismiss = () => setMenu('')
    window.addEventListener('resize', dismiss)
    return () => {
      block.classList.remove('block-target')
      window.removeEventListener('resize', dismiss)
    }
  }, [active, target])
  function act(action) {
    const { pos, node, prev, next } = target,
      { state, view } = editor
    setMenu('')
    setTarget(null)
    if (state.doc.nodeAt(pos) !== node) return
    const end = pos + node.nodeSize,
      $p = state.doc.resolve(pos)
    const tr = closeHistory(state.tr)
    let caret = pos
    if (action === 'delete') {
      if (
        $p.parent.childCount === 1 &&
        $p.depth &&
        ['bulletList', 'orderedList', 'taskList'].includes($p.parent.type.name)
      ) {
        caret = $p.before()
        tr.delete(caret, $p.after())
      } else tr.delete(pos, end)
    } else if (action === 'up' && prev) {
      caret = pos - prev.nodeSize
      tr.replaceWith(caret, end, [node, prev])
    } else if (action === 'down' && next) {
      caret = pos + next.nodeSize
      tr.replaceWith(pos, end + next.nodeSize, [next, node])
    } else if (action === 'duplicate' || action === 'insert') {
      caret = end
      const fresh = ['listItem', 'taskItem'].includes(node.type.name)
        ? node.type.createAndFill()
        : state.schema.nodes.paragraph.create()
      tr.insert(end, action === 'duplicate' ? node : fresh)
    } else return
    tr.setSelection(Selection.near(tr.doc.resolve(Math.min(caret, tr.doc.content.size))))
    moveBlocks(
      editor,
      () => view.dispatch(tr.scrollIntoView()),
      action === 'delete' ? target.block : null,
    )
    view.dispatch(closeHistory(editor.state.tr))
    view.focus()
  }
  function menuKeys(e) {
    if (e.key === 'Escape') {
      e.preventDefault()
      editor.view.focus()
      return
    }
    const items = [...e.currentTarget.querySelectorAll('button:not(:disabled)')]
    let i = items.indexOf(document.activeElement)
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault()
      items[
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? items.length - 1
            : e.key === 'ArrowDown'
              ? (i + 1) % items.length
              : i <= 0
                ? items.length - 1
                : i - 1
      ].focus()
    }
  }
  const selection =
    editor.isFocused && !editor.state.selection.empty && !editor.state.selection.node
  const toolbarVisible = Boolean(selection && !menu && !slash)
  const toolbarRef = useSelectionToolbar(editor, toolbarVisible)
  const close = () => {
    setMenu('')
    setSlash(null)
  }
  const showing = ['Search', 'Trash', 'Transfer'].includes(menu)
  return (
    <div
      className="app"
      onPointerDown={(e) => {
        if (
          !e.target.closest('.block-popup,.glass,[data-glass-popup],[data-glass-host]') &&
          !showing
        )
          close()
      }}
    >
      <header>
        <Presence>{error && <small role="alert">Save failed</small>}</Presence>
        <GlassPopover
          surface="liquid"
          from="top"
          open={showing}
          onOpenChange={(v) => {
            if (transferring) return
            if (v) {
              setQuery('')
              setMenu('Search')
              setSlash(null)
            } else if (showing) close()
          }}
        >
          <GlassPopoverTrigger className="launch" aria-label="Notes" title="Notes (⌘ K)">
            <Layers />
          </GlassPopoverTrigger>
          <GlassPopoverContent
            className="palette"
            over="edge"
            align="end"
            aria-label="Notes"
            finalFocus={false}
          >
            {menu === 'Transfer' ? (
              <Transfer
                notes={notes}
                id={id}
                dark={dark}
                back={() => toggle('Search')}
                markdown={exportMarkdown}
                restore={restore}
                lock={lockTransfer}
              />
            ) : menu === 'Trash' ? (
              <div key="trash" className="pane">
                <Button t="Back to notes" fn={() => toggle('Search')}>
                  ‹　Notes
                </Button>
                <div className="list">
                  {!notes.some((a) => a.trash) && <small>Trash is empty</small>}
                  {notes
                    .filter((a) => a.trash)
                    .map((a) => (
                      <Button
                        key={a.id}
                        i={RotateCcw}
                        t="Restore"
                        fn={() => {
                          patch({ trash: false }, a.id)
                          openNote(a)
                        }}
                      >
                        <span>{a.title || 'Untitled'}</span>Restore
                      </Button>
                    ))}
                </div>
              </div>
            ) : (
              <div key="notes" className="pane">
                <div className="field">
                  <Search />
                  <input
                    placeholder="Search notes"
                    aria-label="Search notes"
                    value={q}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <Button i={Plus} t="New note" fn={() => createNote()} />
                </div>
                <div className="list">
                  {results.map((a) => (
                    <Button
                      key={a.id}
                      t={a.title || 'Untitled'}
                      on={a === currentNote}
                      fn={() => openNote(a)}
                    >
                      <span>{a.title || 'Untitled'}</span>
                      {a.star && <Star className="star" />}
                    </Button>
                  ))}
                  {!results.length && <small>No notes found</small>}
                </div>
                <div className="actions">
                  <Button
                    i={Star}
                    t={currentNote.star ? 'Unfavorite' : 'Favorite'}
                    on={currentNote.star}
                    fn={() => patch({ star: !currentNote.star })}
                  />
                  <Button i={Download} t="Import / export notes" fn={() => setMenu('Transfer')} />
                  <Button
                    i={dark ? Sun : Moon}
                    t={dark ? 'Light mode' : 'Dark mode'}
                    fn={() => setDark(!dark)}
                  />
                  <Button i={RotateCcw} t="Restore notes" fn={() => setMenu('Trash')} />
                  <Button i={Trash2} t="Move to trash" fn={trashNote} />
                </div>
              </div>
            )}
          </GlassPopoverContent>
        </GlassPopover>
      </header>
      <main
        inert={transferring}
        ref={main}
        onScroll={(e) => {
          setSlash(null)
          if (active) setMenu('')
          e.currentTarget.classList.add('scrolling')
        }}
        onPointerMoveCapture={(e) => {
          if (e.movementX || e.movementY) e.currentTarget.classList.remove('scrolling')
        }}
      >
        <article>
          <textarea
            ref={title}
            rows="1"
            aria-label="Note title"
            placeholder="Untitled"
            value={currentNote.title}
            onChange={(e) => patch({ title: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                editor.commands.focus('start')
              }
            }}
          />
          <div
            className="editor-wrap"
            onContextMenu={(e) => {
              const gripEl = e.target.closest('.drag-handle')
              showBlock(e, gripEl ? grip.current : e.target.closest('.tiptap li,.tiptap > *'))
            }}
          >
            <DragHandle
              editor={editor}
              onNodeChange={({ pos, node, editor }) => {
                grip.current = node && pos >= 0 ? editor.view.nodeDOM(pos) : null
              }}
            >
              <button
                type="button"
                className="grip"
                aria-label="Block actions"
                title="Drag to move · Click for options"
                onMouseDown={(e) => {
                  if (e.button === 0) e.stopPropagation()
                }}
                onClick={(e) => showBlock(e, grip.current)}
              >
                <GripVertical />
              </button>
            </DragHandle>
            <EditorContent editor={editor} />
          </div>
        </article>
      </main>
      <Presence>
        {active && (
          <div
            ref={popup}
            tabIndex={-1}
            className="block-popup glass-host"
            onKeyDown={menuKeys}
            onContextMenu={(e) => e.preventDefault()}
            onBlur={(e) => {
              if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setMenu('')
            }}
          >
            <Glass cl="block-actions" role="menu" aria-label="Block actions">
              {[
                [Plus, 'Insert below', 'insert'],
                [Copy, 'Duplicate', 'duplicate'],
                [ArrowUp, 'Move up', 'up', !target.prev],
                [ArrowDown, 'Move down', 'down', !target.next],
                [Trash2, 'Delete block', 'delete'],
              ].map(([Icon, label, key, disabled]) => (
                <button
                  type="button"
                  key={key}
                  role="menuitem"
                  disabled={disabled}
                  onClick={() => act(key)}
                >
                  <Icon />
                  {label}
                </button>
              ))}
            </Glass>
          </div>
        )}
      </Presence>

      <input
        hidden
        type="file"
        accept="image/*"
        ref={file}
        onChange={(e) => {
          let f = e.target.files[0]
          if (!f) return
          let reader = new FileReader()
          reader.onload = () => run('setImage', { src: reader.result, alt: f.name })
          reader.readAsDataURL(f)
          e.target.value = ''
        }}
      />
      <Presence>
        {slash && (
          <Glass
            cl="popup slash"
            style={{ left: slash.x, top: slash.y }}
            onMouseDown={(e) => e.preventDefault()}
          >
            {blockMenu}
          </Glass>
        )}
      </Presence>
      <Presence>
        {toolbarVisible && (
          <div
            ref={toolbarRef}
            className="selection"
            onPointerDown={(e) => e.preventDefault()}
            onMouseDown={(e) => e.preventDefault()}
          >
            <GlassButtonGroup surface="liquid" aria-label="Format selection" className="formatbar">
              {[
                [Bold, 'Bold'],
                [Italic, 'Italic'],
                [Underline, 'Underline'],
                [Highlighter, 'Highlight'],
                [Link, 'Link'],
              ].map(([I, t]) => (
                <GlassButtonGroupItem
                  key={t}
                  title={t}
                  aria-label={t}
                  aria-pressed={editor.isActive(t.toLowerCase())}
                  onClick={() => {
                    if (t === 'Link') {
                      setQuery(editor.getAttributes('link').href || '')
                      setMenu('Link')
                    } else run('toggle' + t)
                  }}
                >
                  <I />
                </GlassButtonGroupItem>
              ))}
            </GlassButtonGroup>
          </div>
        )}
      </Presence>
      <Presence>
        {menu === 'Link' && (
          <Glass cl="popup more">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                {
                  let c = editor.chain().focus().extendMarkRange('link')
                  q.trim()
                    ? c
                        .setLink({
                          href: /^(https?:\/\/|mailto:)/i.test(q)
                            ? q.trim()
                            : 'https://' + q.trim(),
                        })
                        .run()
                    : c.unsetLink().run()
                }
                close()
              }}
            >
              <div className="field">
                <Link />
                <input
                  autoFocus
                  value={q}
                  placeholder="https://"
                  onChange={(e) => setQuery(e.target.value)}
                />
                <button>{q ? 'Apply' : 'Remove'}</button>
              </div>
            </form>
          </Glass>
        )}
      </Presence>
    </div>
  )
}
function Glass({ cl, children, ...props }) {
  return (
    <GlassCard
      surface="liquid"
      tint={0.7}
      blur={16}
      className={'glass rounded-full ' + cl}
      {...props}
    >
      {children}
    </GlassCard>
  )
}
get(storageKey)
  .then((data) =>
    createRoot(document.querySelector('#root')).render(
      <App initial={data || { notes: seed, id: seed[0].id, dark: false }} />,
    ),
  )
  .catch(() => (document.body.textContent = 'Enable browser storage to open RAWNotes.'))
