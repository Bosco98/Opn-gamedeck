# Moving a game without breaking it

Ship the move in small pull requests. The renaming comes first, folder by folder when the game is large. The types follow one folder at a time. None of them changes what the player gets.

## 1. Rename

- Build the game once and keep the result as the reference. Turn identifier minification off for the comparison.
- Rename every script, test, tool and dev page to `.ts` and put `.ts` into the imports. Search for file names inside strings: glob patterns, worker addresses, pages under `dev`, tests that read source text.
- Move what the comments know into `docs`, by file and function. Delete the comments.
- Add the setup files, the format and `AGENTS.md`. Mark untyped files with `@ts-nocheck` in this pull request only and allow it in lint until the second one.
- Build again. The two builds must match token for token except for file names. Run every test.

## 2. Type

- Start at the centre: numbers and vectors, events, the simulation's state and its tables. Then the files that call them.
- Type-only edits until the last file is done: annotations, interfaces, `import type`, `declare field: Type` in classes, `as` where the value is known, `!` where it cannot be missing. No new guards and no clean-up.
- After each file, strip the types from the old and the new version and compare. They must be the same text.

```ts
import { transformSync } from 'esbuild'
export const withoutTypes = (text: string): string =>
  transformSync(text.replace(/^\/\/ @ts-nocheck\n/m, ''), { loader: 'ts', minifyWhitespace: true, target: 'es2022' }).code
```

- Merge repeated shapes into named types before the pull request goes out.
- Remove the last `@ts-nocheck` and turn every lint rule into an error.

## 3. Split and clean up

Now split files over 1,000 lines, drop unused variables and fix unhandled promises. This changes code, so each split is its own small pull request with all tests green and a replay that ends the same way.

Tell everyone with an open branch how to bring it over: merge the last commit before the move, run the same conversion, then merge the main branch.
