import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const STARTER = resolve(import.meta.dirname, '../starter')
const CHECKS = [
  'tsconfig.json',
  'eslint.config.ts',
  '.prettierrc.json',
  '.jscpd.json',
  '.github/workflows/check.yml',
  'tools/check-sources.ts',
  'tools/check-build.ts',
  'test/check-sources.test.ts',
  'test/check-build.test.ts',
]

export function newGame(folder: string): void {
  if (existsSync(folder) && readdirSync(folder).some((name) => name !== '.git'))
    throw Error(`${folder} is not empty. Use --checks to give an existing game the same checks.`)
  mkdirSync(folder, { recursive: true })
  cpSync(STARTER, folder, { recursive: true, filter: (path) => !/[\\/](?:node_modules|dist)$/.test(path) })
  renameSync(join(folder, 'gitignore'), join(folder, '.gitignore'))
  const name = basename(folder)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
  const manifest = join(folder, 'package.json')
  writeFileSync(manifest, readFileSync(manifest, 'utf8').replace('"my-game"', JSON.stringify(name)))
}

export function copyChecks(folder: string, replace = false): string[] {
  if (!existsSync(join(folder, 'package.json'))) throw Error(`${folder} has no package.json`)
  const other = CHECKS.filter((file) => {
    const own = join(folder, file)
    return existsSync(own) && readFileSync(own, 'utf8') !== readFileSync(join(STARTER, file), 'utf8')
  })
  if (other.length && !replace)
    throw Error(`The game has its own ${other.join(', ')}. Move what it still needs, then run again with --replace.`)
  for (const file of CHECKS) cpSync(join(STARTER, file), join(folder, file))
  const budget = 'tools/build-budget.json'
  if (!existsSync(join(folder, budget))) cpSync(join(STARTER, budget), join(folder, budget))
  return CHECKS
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const words = process.argv.slice(2)
  const target = words.find((word) => !word.startsWith('--'))
  if (!target) throw Error('Say where: node new-game.ts my-game')
  const folder = resolve(target)
  if (words.includes('--checks')) {
    console.log(`Copied ${copyChecks(folder, words.includes('--replace')).join(', ')}. Take over the scripts and devDependencies of the starter too.`)
  } else {
    newGame(folder)
    console.log(`Made ${folder}. Next: cd ${target} && git init && npm install && npm run check`)
  }
}
