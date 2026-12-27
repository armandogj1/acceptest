import { expect, test } from "bun:test";
import { findNotes, release } from "../scripts/changelog.ts";

const changelog = `# Changelog

## Unreleased

### Added

- Two things

## 0.1.0 (2026-01-01)

- One thing
`;

test("a release takes what was unreleased and leaves the rest", () => {
  const released = release({ changelog, version: "0.2.0", date: "2026-02-02" });
  expect(released).toContain("## 0.2.0 (2026-02-02)\n\n### Added");
  expect(findNotes({ changelog: released, heading: "Unreleased" })).toBe("");
  expect(findNotes({ changelog: released, heading: "0.2.0" })).toBe(
    "### Added\n\n- Two things",
  );
  expect(findNotes({ changelog: released, heading: "0.1.0" })).toBe(
    "- One thing",
  );
  expect(() =>
    release({ changelog: released, version: "0.3.0", date: "2026-03-03" }),
  ).toThrow("write what changed");
});

test("a version without notes is refused", () => {
  expect(() => findNotes({ changelog, heading: "0.1" })).toThrow('no "## 0.1"');
});
