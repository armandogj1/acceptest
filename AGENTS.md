# Working on this package

- `bun run verify` checks everything on this machine's Node and Bun. `bun run compat` runs the example with Vitest and Jest.
- The package has no dependencies and must work on Node, so `src` uses `node:` modules and nothing from Bun.
- `readScenarios` accepts less than YAML does, on purpose. Whatever it accepts, YAML parsers have to read the same way. `test/read.test.ts` compares it with two of them.
- Add a line under "Unreleased" in `CHANGELOG.md` for each change that people who use the package will notice. A change to the generated tests is one.
- Never publish, tag or run `npm version` unless you are asked to.
