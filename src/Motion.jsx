import React, { useLayoutEffect, useRef, useState } from 'react'

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Keep the last visible frame around during exit, without retaining any hit targets.
export function Presence({ children }) {
  const last = useRef(null)
  const [expired, finish] = useState(false)
  const visible = !!children
  useLayoutEffect(() => {
    if (visible) last.current = children
  })
  useLayoutEffect(() => {
    if (visible) {
      finish(false)
      return
    }
    if (!last.current) return
    const done = () => {
      last.current = null
      finish(true)
    }
    if (reduced()) {
      done()
      return
    }
    const timer = setTimeout(done, 175)
    return () => clearTimeout(timer)
  }, [visible])
  const frame = children || (!expired && last.current)
  return frame
    ? React.cloneElement(frame, {
        'data-presence': visible ? 'open' : 'closing',
        inert: !visible,
        'aria-hidden': visible ? undefined : true,
      })
    : null
}

// Snapshot only visible text lines whose marks change. The document and caret
// update synchronously, including when formatting is applied via keyboard.
export function useMarkMotion(editor) {
  useLayoutEffect(() => {
    if (!editor) return
    const layers = new Set()
    function capture({ transaction: tr }) {
      if (
        !tr.docChanged ||
        reduced() ||
        !tr.steps.every((s) => ['addMark', 'removeMark'].includes(s.jsonID))
      )
        return
      const root = editor.view.dom,
        host = root.closest('.editor-wrap')
      if (!host) return
      const bounds = host.getBoundingClientRect()
      const seen = new Set()
      for (const step of tr.steps) {
        tr.before.nodesBetween(step.from, step.to, (node, pos) => {
          if (!node.isTextblock) return true
          if (seen.has(pos)) return false
          seen.add(pos)
          const el = editor.view.nodeDOM(pos)
          if (!el || el.querySelector('img,video,input')) return false
          const r = el.getBoundingClientRect()
          if (r.bottom < 0 || r.top > innerHeight) return false
          const layer = document.createElement('div')
          layer.className = 'tiptap mark-frame'
          layer.inert = true
          layer.setAttribute('aria-hidden', 'true')
          const copy = el.cloneNode(true)
          copy.style.margin = '0'
          layer.appendChild(copy)
          Object.assign(layer.style, {
            top: r.top - bounds.top + 'px',
            left: r.left - bounds.left + 'px',
            width: r.width + 'px',
            height: r.height + 'px',
          })
          host.appendChild(layer)
          layers.add(layer)
          const anim = layer.animate([{ opacity: 0.78 }, { opacity: 0 }], {
            duration: 150,
            easing: 'cubic-bezier(.22,.68,.32,1)',
          })
          anim.onfinish = anim.oncancel = () => {
            layer.remove()
            layers.delete(layer)
          }
          return false
        })
      }
    }
    editor.on('beforeTransaction', capture)
    return () => {
      editor.off('beforeTransaction', capture)
      layers.forEach((l) => l.remove())
    }
  }, [editor])
}

// Measure before and after a structural edit, never on ordinary typing.
export function moveBlocks(editor, change, deleted) {
  if (reduced()) return change()
  const root = editor.view.dom,
    host = root.closest('.editor-wrap')
  if (!host) return change()
  const measure = () => {
    const frame = host.getBoundingClientRect(),
      rows = []
    editor.state.doc.descendants((node, pos) => {
      if (['bulletList', 'orderedList', 'taskList'].includes(node.type.name)) return true
      const el = editor.view.nodeDOM(pos)
      if (!el) return false
      const box = el.getBoundingClientRect()
      if (box.bottom >= -100 && box.top <= innerHeight + 100)
        rows.push({
          node,
          el,
          top: box.top - frame.top,
          left: box.left - frame.left,
          width: box.width,
        })
      return false
    })
    return rows
  }
  const old = measure()
  if (deleted) {
    const row = old.find((r) => r.el === deleted)
    if (row) {
      const shadow = document.createElement('div')
      shadow.className = 'tiptap departing-block'
      shadow.inert = true
      shadow.setAttribute('aria-hidden', 'true')
      const copy = deleted.cloneNode(true)
      copy.classList.remove('block-target')
      copy.style.margin = '0'
      if (copy.tagName === 'LI') {
        const list = deleted.parentElement.cloneNode(false)
        list.style.cssText = 'padding:0;margin:0'
        list.append(copy)
        shadow.append(list)
      } else shadow.append(copy)
      Object.assign(shadow.style, {
        top: row.top + 'px',
        left: row.left + 'px',
        width: row.width + 'px',
      })
      host.append(shadow)
      const fade = shadow.animate([{ opacity: 0.9 }, { opacity: 0, translate: '0 -4px' }], {
        duration: 120,
        easing: 'ease-out',
      })
      fade.onfinish = fade.oncancel = () => shadow.remove()
    }
  }
  change()
  const before = new Map(old.map((r) => [r.node, r]))
  for (const row of measure()) {
    const previous = before.get(row.node)
    before.delete(row.node)
    const dy = previous ? previous.top - row.top : 5
    if (Math.abs(dy) < 0.5 || Math.abs(dy) > innerHeight) continue
    row.el.animate(
      [
        { translate: '0 ' + dy + 'px', opacity: previous ? 1 : 0 },
        { translate: '0 0', opacity: 1 },
      ],
      { duration: previous ? 235 : 175, easing: 'cubic-bezier(.22,.8,.25,1)' },
    )
  }
}
