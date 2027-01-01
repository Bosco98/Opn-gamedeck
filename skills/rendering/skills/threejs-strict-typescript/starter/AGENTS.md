# My game, for agents

A runner collects orbs on a small field. Three.js, Vite, strict TypeScript, no framework. Read this file first, then the notes in `docs` on the part you change.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | the game on a local address |
| `npm run check` | types, lint, file rules, unused code, copied code, format, tests, build and its size. It passes before every pull request, and CI runs the same command |
| `npm run format` | puts every file in shape |
| `node --test test/world.test.ts` | one test file |

## Where things are

| Folder | What lives there |
| --- | --- |
| `src/sim` | the rules in fixed steps, 60 a second. No Three.js, no DOM, no clock, no `Math.random` |
| `src/view` | scene, camera, lights and bodies. It reads the simulation and never changes it |
| `src/input.ts`, `src/loop.ts`, `src/main.ts` | keys, the clock, and what ties the parts together |
| `test` | one test file per part, named after it |
| `tools` | the checks, asset makers and measurements |

## Code

- Strict TypeScript only, for the game, its tests and its tools.
- No `any`, no `@ts-` comment, no `eslint-disable`. Use `unknown` and narrow it when you cannot know.
- A shape used in two files is one named type in one place. Import it.
- No comments in the code. A reason, a measured number or a trap goes into `docs`.
- A file has at most 1,000 lines, tests and tools included. Split it by what its parts do. Only what a tool writes, in a `generated/` folder, may be longer.
- Never weaken a check or add an exception to get a change through.
- Look for an existing helper before you write one.
- A bug fix brings a test that fails without it.

## What must not change by accident

- The same seed and the same keys give the same run. `test/world.test.ts` checks it.
- The budget in `tools/build-budget.json`. Raise it only with a reason in the pull request.

## Playtests

Start muted. Check the built game in motion at its real size.

## Pull requests

Every change goes on a branch and through a small pull request. Say in plain words what changed for the player and how it was checked.
