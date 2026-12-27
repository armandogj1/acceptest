// Keeps CHANGELOG.md in step with the version in package.json.
//   bun scripts/changelog.ts check     stop if nothing is written under Unreleased
//   bun scripts/changelog.ts release   move what is under Unreleased to this version
//   bun scripts/changelog.ts notes     print this version's notes
import { join } from "node:path";
import { version } from "../package.json";
import type { Result } from "../src/result.ts";

const UNRELEASED = "## Unreleased\n";

/** The changelog doesn't have the notes that this step needs. */
export class NotesError extends Error {
  readonly type = "notes";
}

/** Gives the changelog with the unreleased notes under the new version. */
export function release(input: {
  changelog: string;
  version: string;
  date: string;
}): Result<string, NotesError> {
  const { changelog, version, date } = input;
  const notes = findNotes({ changelog, heading: "Unreleased" });
  if (!notes.ok) return notes;
  const heading = `${UNRELEASED}\n## ${version} (${date})\n`;
  return { ok: true, value: changelog.replace(UNRELEASED, heading) };
}

export function findNotes(input: {
  changelog: string;
  /** What the heading starts with, such as a version. */
  heading: string;
}): Result<string, NotesError> {
  const { changelog, heading } = input;
  const section = `\n${changelog}`
    .split("\n## ")
    .slice(1)
    .find((each) => each.split(/\s/, 1)[0] === heading);
  const notes = section?.slice(section.indexOf("\n")).trim() ?? "";
  if (notes !== "") return { ok: true, value: notes };
  const message = `write what changed under "## ${heading}" in CHANGELOG.md`;
  return { ok: false, error: new NotesError(message) };
}

if (import.meta.main) {
  const file = Bun.file(join(import.meta.dir, "../CHANGELOG.md"));
  const changelog = await file.text();
  const command = process.argv[2];
  if (command === "release") {
    const date = new Date().toISOString().slice(0, 10);
    const released = release({ changelog, version, date });
    if (!released.ok) throw released.error;
    await Bun.write(file, released.value);
  } else if (command === "check" || command === "notes") {
    const heading = command === "check" ? "Unreleased" : version;
    const notes = findNotes({ changelog, heading });
    if (!notes.ok) throw notes.error;
    console.log(notes.value);
  } else throw new Error("say `check`, `release` or `notes`");
}
