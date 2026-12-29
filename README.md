# acceptest

Acceptance tests you can read and approve, written in YAML and turned into ordinary Bun, Vitest or Jest tests:

```yaml
describe: inbox
tests:
  - test: a closed inbox takes no more messages
    when:
      - a person closes the inbox
      - 2 messages arrive from "Ada"
    expect:
      - the inbox is closed
      - the inbox shows 0 messages
```

Each sentence is a placeholder for ordinary test code. You write that code in `inbox.steps.ts`, under the same sentence:

```ts
export const steps = {
  "a person closes the inbox": ({ inbox }) => {
    inbox.close();
  },
  "the inbox shows 0 messages": ({ inbox }) => {
    expect(inbox.messages).toHaveLength(0);
  },
  // …
};
```

`inbox.scenarios.yaml` becomes `inbox.scenarios.test.ts`, which runs the steps in the order of the sentences. The same YAML always gives the same test. The [`example`](example) folder has all three files.

Nothing of this package runs in your tests, and it has no dependencies.

It suits behavior-driven development (BDD): agree on the scenarios first, then build until they pass. Unlike Cucumber, it has no `given` and no runner of its own.

## Add it

It isn't on npm yet.

Install it with `npm install --save-dev acceptest`. It needs Node 22.12 or newer, or Bun.

1. Add this script to `package.json`, with `bun`, `vitest` or `jest`:

   ```json
   "scenarios": "acceptest src --runner vitest"
   ```

2. Run `npm run scenarios` to write the tests. When there is no steps file yet, it writes one where every step fails until you write it. Commit both.
3. In CI, run `npm run scenarios -- --check`, and then your tests. `--check` writes nothing, and fails when a test file is out of date or a steps file is missing. It doesn't look inside the steps. Only the tests notice a step that is missing or not written yet.
4. If you use a formatter, tell it to ignore `*.scenarios.test.ts`.

Tests import `./inbox.steps.ts`. If your project imports with `.js` or without an extension, add `--import-extension js` or `--import-extension none`.

## How a sentence finds its code

The words mean nothing to the command. It looks a sentence up, letter for letter, and never reads numbers or names out of it. So any wording works, and there is no grammar to learn.

- A sentence without a step fails, and so does a step without a sentence. If you change "2 messages" to "3 messages", its step has to change too.
- A scenario fails when `expect` is never called while it runs. Known limits lists what gets past that.
- Two sentences that do nearly the same, such as "2 messages arrive" and "3 messages arrive", are two steps. Let both call one function.
- `start()` sets up each test. What it returns is passed to every step, and its `Symbol.asyncDispose` or `Symbol.dispose` method runs after the test. It has to have one of them, or return nothing.
- A steps file that exists is never changed. After adding a sentence, add its step yourself. The test names the ones that are missing.
- End the steps with `satisfies Record<string, (ctx: Context) => void | Promise<void>>`, as the first steps file does. Then TypeScript knows what `ctx` is.

## The YAML

Files use the layout shown above: these keys, in this order, with these spaces in front. Comments and empty lines can go anywhere. Text that YAML would read differently from how it looks, such as `the title is Home: about`, is refused with the line number. So any YAML tool reads these files the same way.

## Known limits

- **Nothing checks that a step does what its sentence says.** `expect(inbox.messages).toHaveLength(5)` under "the inbox shows 0 messages" is accepted. Whoever reviews the steps has to compare the two.
- An empty step passes when another step of the same scenario checks something, or when `start()` or the cleanup does.
- On Vitest, `expect(ctx.isOpen)` without a matcher such as `.toBe(true)` counts as a check. Bun and Jest don't count it.
- On Vitest with `sequence.concurrent`, a scenario that checks nothing passes when another one checks something at the same time.
- A check that a step doesn't wait for can be missed. Return or `await` every promise.
- Links to other folders are skipped, with a note.
- Files that end in `.scenarios.yml` are reported and not read.
- Steps are `.ts` files. A `.steps.tsx` file isn't noticed, and the command writes a `.steps.ts` beside it.
- Tests use `await using`, and need TypeScript 5.2 or newer, or another tool that understands it.
- Mocha isn't supported, because it has no `expect` of its own.

## Working on it

Bun 1.5.0 and Node are needed.

```sh
bun install
bun run verify
bun run compat
```

[RELEASING.md](RELEASING.md) says how a version gets to npm.

## License

[MIT](LICENSE)
