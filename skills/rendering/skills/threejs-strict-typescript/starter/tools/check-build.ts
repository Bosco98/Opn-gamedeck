import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const MEGABYTE = 1024 * 1024

export function buildProblems(sizes: ReadonlyMap<string, number>, megabytes: number): string[] {
  const total = [...sizes.values()].reduce((sum, size) => sum + size, 0)
  if (!sizes.size) return ['There is no build. Run npm run build first.']
  if (total <= megabytes * MEGABYTE) return []
  const largest = [...sizes].sort((a, b) => b[1] - a[1]).slice(0, 5)
  return [
    `The build has ${(total / MEGABYTE).toFixed(2)} MB and may have ${megabytes} MB. The largest files:`,
    ...largest.map(([file, size]) => `  ${(size / MEGABYTE).toFixed(2)} MB  ${file}`),
  ]
}

function readBudget(path: string): number {
  const value: unknown = JSON.parse(readFileSync(path, 'utf8'))
  if (typeof value === 'object' && value !== null && 'megabytes' in value && typeof value.megabytes === 'number')
    return value.megabytes
  throw Error(`${path} must say how many megabytes the build may have`)
}

function readSizes(folder: string): Map<string, number> {
  if (!existsSync(folder)) return new Map()
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' })
  return new Map(
    files
      .map((file) => [file, statSync(join(folder, file))] as const)
      .flatMap(([file, stat]) => (stat.isFile() ? [[file, stat.size] as const] : [])),
  )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(import.meta.dirname, '..')
  const problems = buildProblems(readSizes(join(root, 'dist')), readBudget(join(root, 'tools/build-budget.json')))
  for (const problem of problems) console.error(problem)
  if (problems.length) process.exitCode = 1
}
