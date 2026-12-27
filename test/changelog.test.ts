import { expect, test } from "bun:test";
import { findNotes, release } from "../scripts/changelog.ts";

const changelog = `# Changelog

## Unreleased

### Added

- Two things

## 0.1.0 (2026-01-01)

- One thing
`;

/** The notes, or why there are none. */
function read(input: { changelog: string; heading: string }): string {
  const notes = findNotes(input);
  return notes.ok ? notes.value : notes.error.message;
}

test("a release takes what was unreleased and leaves the rest", () => {
  const released = release({ changelog, version: "0.2.0", date: "2026-02-02" });
  if (!released.ok) throw released.error;
  const after = released.value;
  expect(after).toContain("## 0.2.0 (2026-02-02)\n\n### Added");
  expect(read({ changelog: after, heading: "0.2.0" })).toBe(
    "### Added\n\n- Two things",
  );
  expect(read({ changelog: after, heading: "0.1.0" })).toBe("- One thing");

  const again = release({
    changelog: after,
    version: "0.3.0",
    date: "2026-03-03",
  });
  expect(again.ok ? null : again.error.message).toContain(
    'write what changed under "## Unreleased"',
  );
});

test("a version without notes is refused", () => {
  expect(read({ changelog, heading: "0.1" })).toContain("write what changed");
});
