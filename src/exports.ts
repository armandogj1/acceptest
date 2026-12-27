import type { Result } from "./result.ts";

/** What a steps file exports can't be seen by reading that file alone. */
export class HiddenExportsError extends Error {
  readonly type = "hidden_exports";
}

/**
 * Lists what a steps file exports, without running it. It looks for `export` at
 * the start of a line, which is where formatters put it, so that no TypeScript
 * parser is needed. Types are left out, because no phrase can call them.
 */
export function findExports(input: {
  code: string;
}): Result<string[], HiddenExportsError> {
  const { code } = input;
  if (/^export\s*\*/m.test(code))
    return {
      ok: false,
      error: new HiddenExportsError(
        "write out the names instead of using `export *`",
      ),
    };
  const declared = code.matchAll(
    /^export\s+(?:async\s+)?(?:function\s*\*?|const|let|var|class)\s+([\p{L}\p{N}_$]+)/gmu,
  );
  const listed = [...code.matchAll(/^export\s*\{([^}]*)\}/gm)]
    .flatMap(([, names = ""]) => names.replace(/\/\/.*$/gm, "").split(","))
    .map((name) => name.trim())
    .filter((name) => name !== "" && !name.startsWith("type "))
    .map((name) => name.replace(/^.*\sas\s+/s, ""));
  const names = [...[...declared].map(([, name = ""]) => name), ...listed];
  return { ok: true, value: names };
}
