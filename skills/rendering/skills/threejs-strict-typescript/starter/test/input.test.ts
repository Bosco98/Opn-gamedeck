import assert from 'node:assert/strict'
import test from 'node:test'
import { createKeys } from '../src/input.ts'

test('opposite keys cancel and both layouts work', () => {
  const keys = createKeys()
  keys.press('KeyD')
  keys.press('ArrowUp')
  assert.deepEqual(keys.controls(), { right: 1, forward: 1 })
  keys.press('KeyA')
  assert.deepEqual(keys.controls(), { right: 0, forward: 1 })
})

test('losing focus lets go of every key', () => {
  const keys = createKeys()
  keys.press('KeyW')
  keys.clear()
  assert.deepEqual(keys.controls(), { right: 0, forward: 0 })
})

test('other keys stay with the browser', () => {
  assert.equal(createKeys().press('F5'), false)
})
