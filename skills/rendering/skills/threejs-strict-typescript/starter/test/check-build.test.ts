import assert from 'node:assert/strict'
import test from 'node:test'
import { buildProblems } from '../tools/check-build.ts'

const MB = 1024 * 1024

test('a build inside the budget passes', () => {
  assert.deepEqual(buildProblems(new Map([['a.js', MB]]), 1), [])
})

test('a build over the budget names its largest file first', () => {
  const problems = buildProblems(
    new Map([
      ['small.js', MB / 2],
      ['song.mp3', MB * 3],
    ]),
    2,
  )
  assert.match(problems[0], /3\.50 MB and may have 2 MB/)
  assert.match(problems[1], /song\.mp3/)
})

test('a missing build fails', () => {
  assert.equal(buildProblems(new Map(), 2).length, 1)
})
