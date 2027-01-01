---
name: threejs-strict-typescript
description: Start every Three.js game from the one starter here, in strict TypeScript with the same CI. Use before the first file of a new game, before adding code to an existing game, and when a game still has JavaScript, any, files over 1,000 lines or missing checks.
---

# One starter, one set of checks

Every game begins as a copy of [starter](starter/). There is no smaller version for a prototype, a jam or a test.

```sh
node scripts/new-game.ts ../my-game
cd ../my-game && git init && npm install && npm run check
```

Run the script from this skill's folder with Node 22.20 or newer. The copy is a small game that runs: a runner collects orbs in fixed simulation steps, with smooth drawing between them. Replace the game and keep the rest.

## What fails the build

`npm run check` runs all of it, and CI runs the same command. Never weaken a check, add an exception or skip one to get a change through.

| Command | Fails on |
| --- | --- |
| `types` | Anything `"strict": true` rejects, such as a parameter without a type |
| `lint` | `any` in every form, also hidden in `JSON.parse` or an untyped package. `@ts-nocheck`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable`. Comments in the code. Unused variables. Promises nobody waits for. Exported functions without a return type. Shapes of more than three fields without a name. `useEffect` and its variants. Skipped tests. Three.js, browser code, `Math.random` or `Date` inside `src/sim` |
| `sources` | A file over 1,000 lines, tests and tools included; only `generated/` folders are left out. Plain JavaScript. Tests that never run. Files that import each other in a circle. Import aliases |
| `unused` | Files, exports and packages nobody uses |
| `copies` | Copied blocks of code |
| `format:check` | A file the formatter would change |
| `test` | A failing test |
| `build`, `size` | A build that breaks or is larger than `tools/build-budget.json` allows |

## Write the game

- Give every value TypeScript cannot work out a real type. Each shared shape is one named type in the file that owns it, imported everywhere else. See [types for a Three.js game](references/types.md).
- Keep rules in `src/sim` and pictures in `src/view`. The view reads the simulation and never changes it.
- Split a file by what its parts do when it reaches about 700 lines.
- Write reasons, measured numbers and traps into `docs`. Keep `AGENTS.md` true when the layout changes.

## Bring an existing game up to it

`node scripts/new-game.ts --checks ../old-game` copies the checks into a game. It stops when the game has its own version of a check file, and `--replace` takes the starter's. Take over the scripts and development packages from the starter's `package.json` as well. To leave JavaScript, follow [moving a game without breaking it](references/move.md). Ship the move in small pull requests, one folder each. While files remain, say how many instead of calling the game strict.

## Common mistakes

- Renaming files to `.ts` behind `@ts-nocheck` and calling the game typed.
- Casting through `unknown` to silence an error. Fix the type at its source.
- Writing a limit into a guide without a check that fails.
- Turning a failing rule into a warning. Warnings pile up and nobody reads them.

## Check

After a change to the checks, put bad code into a copy of the starter: `as any`, a file of 1,001 lines, an empty `tools/old.js`, a skipped test. Each one has to fail `npm run check` and name the file.
