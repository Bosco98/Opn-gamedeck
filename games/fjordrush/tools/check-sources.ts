import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, posix, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const MAX_LINES = 1000
const SCRIPT = /\.(?:[cm]?[jt]s|[jt]sx)$/
const PLAIN = /\.(?:[cm]?js|jsx)$/
const ELSEWHERE = /(?:^|\/)(?:dist|node_modules|public|vendor)\//
const GENERATED = /(?:^|\/)generated\//

export type Sources = ReadonlyMap<string, string>

export function countLines(text: string): number {
  const breaks = text.match(/\n/g)?.length ?? 0
  return text === '' || text.endsWith('\n') ? breaks : breaks + 1
}

export function sizeProblems(sources: Sources): string[] {
  const problems: string[] = []
  for (const [file, text] of sources) {
    const lines = countLines(text)
    if (!GENERATED.test(file) && lines > MAX_LINES)
      problems.push(`${file} has ${lines} lines and may have ${MAX_LINES}. Split it by what its parts do.`)
  }
  return problems
}

export function fileProblems(files: Iterable<string>): string[] {
  const problems: string[] = []
  for (const file of files) {
    if (PLAIN.test(file)) problems.push(`${file} is plain JavaScript. Write it in TypeScript.`)
    const isTest = /\.(?:test|spec)\.[a-z]+$/.test(file)
    if (isTest && !/^test\/.*\.test\.ts$/.test(file))
      problems.push(`${file} never runs. Tests are test/<name>.test.ts.`)
  }
  return problems
}

export function aliasProblems(config: string): string[] {
  const read = ts.parseConfigFileTextToJson('tsconfig.json', config).config as {
    compilerOptions?: { paths?: object; baseUrl?: string }
  }
  const { paths, baseUrl } = read.compilerOptions ?? {}
  return paths || baseUrl
    ? [
        'tsconfig.json has import aliases. Write relative imports: Node.js runs the tests and tools without the aliases.',
      ]
    : []
}

function specifierOf(node: ts.Node): ts.Node | undefined {
  if (ts.isImportDeclaration(node))
    return node.importClause?.phaseModifier === ts.SyntaxKind.TypeKeyword ? undefined : node.moduleSpecifier
  if (ts.isExportDeclaration(node)) return node.isTypeOnly ? undefined : node.moduleSpecifier
  const isLazy = ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword
  return isLazy ? node.arguments[0] : undefined
}

function importsOf(file: string, text: string): string[] {
  const found: string[] = []
  const visit = (node: ts.Node): void => {
    const from = specifierOf(node)
    if (from && ts.isStringLiteralLike(from) && from.text.startsWith('.'))
      found.push(posix.normalize(posix.join(posix.dirname(file), from.text)))
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile(file, text, ts.ScriptTarget.Latest))
  return found
}

function locate(path: string, sources: Sources): string[] {
  const bare = path.replace(/\.[cm]?jsx?$/, '')
  const names = [path, ...['.ts', '.tsx', '.mts', '.cts', '/index.ts', '/index.tsx'].map((end) => bare + end)]
  return names.filter((name) => sources.has(name)).slice(0, 1)
}

export function cycleProblems(sources: Sources): string[] {
  const graph = new Map(
    [...sources].map(([file, text]) => [file, importsOf(file, text).flatMap((path) => locate(path, sources))]),
  )
  const done = new Set<string>()
  const problems: string[] = []
  const visit = (file: string, path: string[]): void => {
    const start = path.indexOf(file)
    if (start >= 0) problems.push(`Files import each other: ${[...path.slice(start), file].join(' -> ')}`)
    if (start >= 0 || done.has(file)) return
    for (const next of graph.get(file) ?? []) visit(next, [...path, file])
    done.add(file)
  }
  for (const file of graph.keys()) visit(file, [])
  return problems
}

function readSources(root: string): Sources {
  const list = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    cwd: root,
    encoding: 'utf8',
  })
  const files = list
    .split('\0')
    .filter((file) => SCRIPT.test(file) && !ELSEWHERE.test(file) && existsSync(join(root, file)))
  return new Map(files.map((file) => [file, readFileSync(join(root, file), 'utf8')]))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(import.meta.dirname, '..')
  const sources = readSources(root)
  const problems = [
    ...fileProblems(sources.keys()),
    ...sizeProblems(sources),
    ...aliasProblems(readFileSync(join(root, 'tsconfig.json'), 'utf8')),
    ...cycleProblems(sources),
  ]
  for (const problem of problems) console.error(problem)
  if (problems.length) process.exitCode = 1
  else console.log(`${sources.size} source files checked.`)
}
