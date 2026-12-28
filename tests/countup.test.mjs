// Run: node --experimental-strip-types --test tests/countup.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { countUpValue } from '../utils/countUp.ts'

test('starts at the old number and ends at the new one', () => {
  assert.equal(countUpValue(2, 9, 0, 700), 2)
  assert.equal(countUpValue(2, 9, 700, 700), 9)
  assert.equal(countUpValue(2, 9, 5000, 700), 9)
})

test('never leaves the range between them, even for a frame stamped before the start', () => {
  for (const [from, to] of [[0, 45], [45, 0], [1, 0]]) {
    for (let ms = -100; ms <= 800; ms += 7) {
      const v = countUpValue(from, to, ms, 700)
      assert.ok(v >= Math.min(from, to) && v <= Math.max(from, to), `${from} to ${to} at ${ms}ms showed ${v}`)
    }
  }
})
