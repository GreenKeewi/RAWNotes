// CSS pixels, in layout viewport coordinates. The visible viewport can be
// smaller when zoomed or when a phone's keyboard is open.
export function placement(lines, size, bounds) {
  const gap = 9,
    margin = 8
  const first = lines.find(
    (r) =>
      r.width > 0 &&
      r.height > 0 &&
      r.bottom > bounds.top &&
      r.top < bounds.bottom &&
      r.right > bounds.left &&
      r.left < bounds.right,
  )
  if (!first) return null
  const last = lines.findLast((r) => r.width > 0 && r.top < bounds.bottom && r.bottom > bounds.top)
  const above = first.top - gap - size.height
  const below = last.bottom + gap
  const fitsAbove = above >= bounds.top + margin
  const fitsBelow = below + size.height <= bounds.bottom - margin
  const anchor = fitsAbove ? first : last
  const x = (anchor.left + anchor.right - size.width) / 2
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
  return {
    left: clamp(x, bounds.left + margin, bounds.right - size.width - margin),
    top: fitsAbove
      ? above
      : fitsBelow
        ? below
        : clamp(first.bottom + gap, bounds.top + margin, bounds.bottom - size.height - margin),
    side: fitsAbove ? 'above' : 'below',
  }
}
