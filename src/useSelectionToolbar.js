import { useLayoutEffect, useRef } from 'react'
import { placement } from './placement.mjs'

export function useSelectionToolbar(editor, visible) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const toolbar = ref.current
    if (!visible || !toolbar) return
    const viewport = window.visualViewport
    let frame
    function place() {
      if (editor.isDestroyed) return
      const { from, to, empty } = editor.state.selection
      if (empty) return
      const start = editor.view.domAtPos(from, 1)
      const end = editor.view.domAtPos(to, -1)
      const range = document.createRange()
      range.setStart(start.node, start.offset)
      range.setEnd(end.node, end.offset)
      const lines = Array.from(range.getClientRects())
      const left = viewport?.offsetLeft ?? 0,
        top = viewport?.offsetTop ?? 0
      const bounds = {
        left,
        top,
        right: left + (viewport?.width ?? innerWidth),
        bottom: top + (viewport?.height ?? innerHeight),
      }
      const result = placement(
        lines,
        { width: toolbar.offsetWidth, height: toolbar.offsetHeight },
        bounds,
      )
      toolbar.dataset.offscreen = String(!result)
      if (!result) return
      toolbar.style.left = Math.round(result.left) + 'px'
      toolbar.style.top = Math.round(result.top) + 'px'
      toolbar.dataset.side = result.side
    }
    function schedule() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(place)
    }
    place()
    const observer = new ResizeObserver(schedule)
    observer.observe(toolbar)
    observer.observe(editor.view.dom)
    editor.on('transaction', schedule)
    document.addEventListener('selectionchange', schedule)
    window.addEventListener('scroll', schedule, true)
    window.addEventListener('resize', schedule)
    viewport?.addEventListener('resize', schedule)
    viewport?.addEventListener('scroll', schedule)
    return () => {
      observer.disconnect()
      editor.off('transaction', schedule)
      document.removeEventListener('selectionchange', schedule)
      window.removeEventListener('scroll', schedule, true)
      window.removeEventListener('resize', schedule)
      viewport?.removeEventListener('resize', schedule)
      viewport?.removeEventListener('scroll', schedule)
      cancelAnimationFrame(frame)
    }
  }, [editor, visible])
  return ref
}
