// Keeps CHANGELOG.md in step with the version in package.json.
//   bun scripts/changelog.ts check     stop if nothing is written under Unreleased
//   bun scripts/changelog.ts release   move what is under Unreleased to this version
//   bun scripts/changelog.ts notes     print this version's notes
import { join } from "node:path";
import { version } from "../package.json";

const UNRELEASED = "## Unreleased\n";

export function release(input: {
  changelog: string;
  version: string;
  date: string;
}): string {
  const { changelog, version, date } = input;
  checkUnreleased(changelog);
  return changelog.replace(
    UNRELEASED,
    `${UNRELEASED}\n## ${version} (${date})\n`,
  );
}

function checkUnreleased(changelog: string): void {
  if (findNotes({ changelog, heading: "Unreleased" }) === "")
    throw new Error("write what changed under Unreleased in CHANGELOG.md");
}

export function findNotes(input: {
  changelog: string;
  /** What the heading starts with, such as a version. */
  heading: string;
}): string {
  const section = `\n${input.changelog}`
    .split("\n## ")
    .slice(1)
    .find((each) => each.split(/\s/, 1)[0] === input.heading);
  if (section === undefined)
    throw new Error(`CHANGELOG.md has no "## ${input.heading}"`);
  return section.slice(section.indexOf("\n")).trim();
}

if (import.meta.main) {
  const file = Bun.file(join(import.meta.dir, "../CHANGELOG.md"));
  const changelog = await file.text();
  if (process.argv[2] === "check") checkUnreleased(changelog);
  else if (process.argv[2] === "release") {
    const date = new Date().toISOString().slice(0, 10);
    await Bun.write(file, release({ changelog, version, date }));
  } else if (process.argv[2] === "notes") {
    const notes = findNotes({ changelog, heading: version });
    if (notes === "") throw new Error(`${version} has no notes`);
    console.log(notes);
  } else throw new Error("say `check`, `release` or `notes`");
}
