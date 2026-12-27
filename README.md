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

`inbox.scenarios.yaml` becomes `inbox.scenarios.test.ts`. The functions it calls live in `inbox.steps.ts`, which you write. If one is missing, the command names it. The [`example`](example) folder has all three files.

Nothing of this package runs in your tests, and it has no dependencies.

It suits behavior-driven development (BDD): agree on the scenarios first, then build until they pass. Unlike Cucumber, it has no `given` and no runner of its own.

## Add it

It isn't on npm yet. Once it is, install it with `npm install --save-dev acceptest`. It needs Node 22.12 or newer, or Bun.

1. Add this script to `package.json`, with `bun`, `vitest` or `jest`:

   ```json
   "scenarios": "acceptest src --runner vitest"
   ```

2. Run `npm run scenarios` to write the tests. Commit them.
3. In CI, run `npm run scenarios -- --check`. It writes nothing and fails when something is wrong or out of date.
4. If you use a formatter, tell it to ignore `*.scenarios.test.ts`.

Tests import `./inbox.steps.ts`. If your project imports with `.js` or without an extension, add `--import-extension js` or `--import-extension none`.

## How a phrase becomes code

| In the YAML                              | In the test                                                |
| ---------------------------------------- | ---------------------------------------------------------- |
| `when: a human clicks the close button`  | `await aHumanClicksTheCloseButton(ctx)`                    |
| `when: 2 messages arrive`                | `await messagesArrive(ctx, 2)`                             |
| `expect: the banner is gone`             | `expect(await theBannerIsGone(ctx)).toBe(true)`            |
| `expect: the banner shows 5 messages`    | `expect(await theBannerShowsMessages(ctx)).toBe(5)`        |
| `expect: the list includes "Lint rules"` | `expect(await theList(ctx)).toContain("Lint rules")`       |
| `expect: every link opens a page`        | `expect(await everyLinkOpensAPage(ctx)).toStrictEqual([])` |

- Numbers and "quoted text" are values. All other words make up the function's name.
- In `expect`, the last value is the expected answer. The function only returns what it sees.
- When `includes` comes just before the last value, the function returns the whole list or text, and the test looks for the value in it.
- A phrase with `includes` and a value is refused when it would test something else, such as "all pages include …" or "the list doesn't include …". The message says how to write it.
- A phrase that starts with `every` needs a function that returns the exceptions, such as the links that don't open. A failing test then names them. The function should throw when it finds nothing to check, because an empty list passes.
- `start()` sets up each test. What it returns is passed to every step, and its `Symbol.asyncDispose` or `Symbol.dispose` method runs after the test.

## The YAML

Files use the layout shown above: these keys, in this order, with these spaces in front. Comments and empty lines can go anywhere. Text that YAML would read differently from how it looks, such as `the title is Home: about`, is refused with the line number. So any YAML tool reads these files the same way.

## Known limits

- "1 message arrives" and "2 messages arrive" are two different functions.
- "The banner doesn't show 3 messages" can't be written, because a value is always the expected answer.
- "Includes" with a value takes one value, at the end. For two, write two phrases.
- The command knows common negative words, but not every way to say no. "The list fails to include …" gets through and checks the opposite.
- Only `every` works this way. "All links open" and "each link opens" expect `true`.
- An `expect` function that always returns `true` still passes. Phrases with a value make that harder.
- Steps are TypeScript files. An `export` has to start its line, as formatters write it.
- Tests use `await using`, which needs TypeScript 5.2 or newer, or another tool that understands it.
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
