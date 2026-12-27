import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Result } from "./result.ts";

/** The disk refused something, such as a folder that doesn't exist. */
export class DiskError extends Error {
  readonly type = "disk";
}

/** Lists the files in a folder and the folders within it, sorted by path. */
export async function listFiles(input: {
  folder: string;
}): Promise<Result<string[], DiskError>> {
  const folders = [input.folder];
  const files: string[] = [];
  for (let next = folders.pop(); next !== undefined; next = folders.pop()) {
    const folder = next;
    const entries = await attempt(() =>
      readdir(folder, { withFileTypes: true }),
    );
    if (!entries.ok) return entries;
    for (const entry of entries.value) {
      const path = join(folder, entry.name);
      if (!entry.isDirectory()) files.push(path);
      // Installed packages and hidden folders are someone else's.
      else if (entry.name !== "node_modules" && !entry.name.startsWith("."))
        folders.push(path);
    }
  }
  return { ok: true, value: files.sort() };
}

/** Gives null when there is no such file. */
export async function readText(input: {
  path: string;
}): Promise<Result<string | null, DiskError>> {
  const text = await attempt(() => readFile(input.path, "utf8"));
  if (!text.ok && isSystemError(text.error.cause)) {
    if (text.error.cause.code === "ENOENT") return { ok: true, value: null };
  }
  return text;
}

export function writeText(input: {
  path: string;
  text: string;
}): Promise<Result<void, DiskError>> {
  return attempt(() => writeFile(input.path, input.text));
}

async function attempt<T>(
  work: () => Promise<T>,
): Promise<Result<T, DiskError>> {
  try {
    return { ok: true, value: await work() };
  } catch (cause) {
    // Anything else is a bug, and should stay visible as one.
    if (!isSystemError(cause)) throw cause;
    return { ok: false, error: new DiskError(cause.message, { cause }) };
  }
}

function isSystemError(error: unknown): error is Error & { code: string } {
  return (
    error instanceof Error && "code" in error && typeof error.code === "string"
  );
}
