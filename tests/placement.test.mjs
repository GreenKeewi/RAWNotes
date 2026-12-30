import test from 'node:test'
import assert from 'node:assert/strict'
import { placement } from '../src/placement.mjs'
const bounds = { left: 0, top: 0, right: 640, bottom: 480 }
const size = { width: 220, height: 48 }
const line = (left, top, width = 100) => ({
  left,
  right: left + width,
  top,
  bottom: top + 20,
  width,
  height: 20,
})
const at = (...lines) => placement(lines, size, bounds)
test('centres above the first selected line', () =>
  assert.deepEqual(at(line(200, 150), line(100, 170)), { left: 140, top: 93, side: 'above' }))
test('flips under the final line near the top', () =>
  assert.equal(at(line(200, 12), line(100, 32)).top, 61))
test('leaves a gutter at both edges', () => {
  assert.equal(at(line(1, 250)).left, 8)
  assert.equal(at(line(530, 250)).left, 412)
})
test('hides when scrolled away', () => assert.equal(at(line(300, -80)), null))
test('uses the visible viewport after zooming', () =>
  assert.deepEqual(
    placement([line(110, 120)], size, { left: 100, top: 100, right: 440, bottom: 380 }),
    { left: 108, top: 149, side: 'below' },
  ))
