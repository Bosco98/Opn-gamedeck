import assert from 'node:assert/strict'
import test from 'node:test'
import { aliasProblems, countLines, cycleProblems, fileProblems, sizeProblems } from '../tools/check-sources.ts'

const lines = (count: number): string => 'a\n'.repeat(count)

test('a source file may have 1,000 lines and not one more', () => {
  assert.deepEqual(sizeProblems(new Map([['src/world.ts', lines(1000)]])), [])
  assert.match(sizeProblems(new Map([['src/world.ts', lines(1001)]]))[0], /src\/world\.ts has 1001 lines/)
  assert.equal(sizeProblems(new Map([['test/world.test.ts', lines(1001)]])).length, 1)
  assert.deepEqual(sizeProblems(new Map([['src/generated/hull.ts', lines(3000)]])), [])
})

test('plain JavaScript and tests that never run are named', () => {
  assert.match(fileProblems(['tools/bake.mjs'])[0], /plain JavaScript/)
  assert.match(fileProblems(['src/world.test.ts'])[0], /never runs/)
  assert.match(fileProblems(['test/world.spec.ts'])[0], /never runs/)
  assert.deepEqual(fileProblems(['src/world.ts', 'test/world.test.ts', 'test/sim/step.test.ts']), [])
})

test('files that import each other are named, types alone are not', () => {
  const pair = (word: string): Map<string, string> =>
    new Map([
      ['src/a.ts', `import { b } from './b.ts'`],
      ['src/b.ts', `${word} { a } from './a.ts'`],
    ])
  assert.match(cycleProblems(pair('import'))[0], /src\/a\.ts -> src\/b\.ts -> src\/a\.ts/)
  assert.match(cycleProblems(pair('export'))[0], /import each other/)
  assert.deepEqual(cycleProblems(pair('import type')), [])
})

test('a circle is found however the import is written', () => {
  for (const end of ['', '.js', '.ts']) {
    const sources = new Map([
      ['src/a.ts', `import './b${end}'`],
      ['src/b.ts', `import './a${end}'`],
    ])
    assert.match(cycleProblems(sources)[0], /import each other/, end)
  }
  const lazy = new Map([
    ['src/a.ts', `export const load = () => import('./b.ts')`],
    ['src/b.ts', `import { load } from './a.ts'`],
  ])
  assert.match(cycleProblems(lazy)[0], /import each other/)
  const folder = new Map([
    ['src/a.ts', `import './view'`],
    ['src/view/index.ts', `import '../a'`],
  ])
  assert.match(cycleProblems(folder)[0], /import each other/)
})

test('import aliases are refused, because circles could hide behind them', () => {
  assert.match(aliasProblems(`{ "compilerOptions": { "paths": { "@/*": ["./src/*"] } } }`)[0], /relative imports/)
  assert.deepEqual(aliasProblems(`{ "compilerOptions": { "strict": true } }`), [])
})

test('the last line break does not count as a line', () => {
  assert.equal(countLines(''), 0)
  assert.equal(countLines('a\nb\n'), 2)
  assert.equal(countLines('a\nb'), 2)
})
