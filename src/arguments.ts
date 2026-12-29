import { parseArgs } from "node:util";
import { RUNNERS, type Runner } from "./generate.ts";
import type { Options } from "./process.ts";
import type { Result } from "./result.ts";

export const USAGE = `Usage: acceptest [folder] --runner <bun|vitest|jest> [options]

Writes name.scenarios.test.ts for every name.scenarios.yaml in the folder.
Also writes name.steps.ts when there is none, and never changes one that exists.

  --runner <name>             the test runner that will run the tests
  --import-extension <name>   how tests import their steps: ts (default), js or none
  --check                     write nothing, and report what is wrong or out of date
  --help                      show this text`;

const EXTENSIONS = new Map([
  ["ts", ".ts"],
  ["js", ".js"],
  ["none", ""],
]);

/** The command was called in a way that it doesn't understand. */
export class UsageError extends Error {
  readonly type = "usage";
}

export type Command =
  { kind: "help" } | { kind: "process"; folder: string; options: Options };

export function readArguments(input: {
  args: string[];
}): Result<Command, UsageError> {
  const parsed = parse(input.args);
  if (!parsed.ok) return parsed;
  const { values, positionals } = parsed.value;
  if (values.help) return { ok: true, value: { kind: "help" } };
  const { runner = "" } = values;
  if (!isRunner(runner))
    return refuse(`--runner needs one of: ${Object.keys(RUNNERS).join(", ")}`);
  const importExtension = EXTENSIONS.get(values["import-extension"]);
  if (importExtension === undefined)
    return refuse("--import-extension needs one of: ts, js, none");
  const [folder = ".", ...others] = positionals;
  if (others.length > 0) return refuse("give one folder");
  const options = { runner, importExtension, isCheck: values.check };
  return { ok: true, value: { kind: "process", folder, options } };
}

type Parsed = {
  values: {
    runner?: string | undefined;
    "import-extension": string;
    check: boolean;
    help: boolean;
  };
  positionals: string[];
};

function parse(args: string[]): Result<Parsed, UsageError> {
  try {
    const value = parseArgs({
      args,
      allowPositionals: true,
      options: {
        runner: { type: "string" },
        "import-extension": { type: "string", default: "ts" },
        check: { type: "boolean", default: false },
        help: { type: "boolean", default: false },
      },
    });
    return { ok: true, value };
  } catch (cause) {
    const isExpected =
      cause instanceof Error &&
      "code" in cause &&
      String(cause.code).startsWith("ERR_PARSE_ARGS_");
    if (!isExpected) throw cause;
    return { ok: false, error: new UsageError(cause.message, { cause }) };
  }
}

function isRunner(name: string): name is Runner {
  return Object.hasOwn(RUNNERS, name);
}

function refuse(message: string): { ok: false; error: UsageError } {
  return { ok: false, error: new UsageError(message) };
}
