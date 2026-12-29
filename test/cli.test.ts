// Runs the built command the way an installed package is run, on Node and Bun.
import { beforeAll, describe, expect, test } from "bun:test";
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const YAML = `describe: a
tests:
  - test: b
    when: it starts
    expect: it is running
`;
const STEPS = `export async function start() {}
export const steps = { "it starts": () => {}, "it is running": () => {} };
`;

type Folder = AsyncDisposable & { path: string };

async function createFolder(files: Record<string, string>): Promise<Folder> {
  const path = await mkdtemp(join(tmpdir(), "acceptest-"));
  for (const [name, text] of Object.entries(files)) {
    await mkdir(join(path, name, ".."), { recursive: true });
    await writeFile(join(path, name), text);
  }
  return {
    path,
    [Symbol.asyncDispose]: () => rm(path, { recursive: true }),
  };
}

beforeAll(() => {
  const { success, stderr } = Bun.spawnSync(
    [process.execPath, "run", "build"],
    { cwd: ROOT },
  );
  if (!success) throw new Error(stderr.toString());
});

describe.each(["node", process.execPath])("on %s", (runtime) => {
  function run(...args: string[]): {
    exitCode: number;
    stdout: string;
    stderr: string;
  } {
    const result = Bun.spawnSync([runtime, join(ROOT, "dist/cli.js"), ...args]);
    return {
      exitCode: result.exitCode,
      stdout: result.stdout.toString(),
      stderr: result.stderr.toString(),
    };
  }

  test("it writes a test, and then finds nothing to change", async () => {
    await using folder = await createFolder({
      "deep/a.scenarios.yaml": YAML,
      "deep/a.steps.ts": STEPS,
      "node_modules/x/broken.scenarios.yaml": "nonsense",
      ".hidden/broken.scenarios.yaml": "nonsense",
    });
    const args = [folder.path, "--runner", "vitest"];
    expect(run(...args)).toEqual({
      exitCode: 0,
      stdout: "Scenario files: 1. Their tests are up to date.\n",
      stderr: "",
    });
    const written = join(folder.path, "deep/a.scenarios.test.ts");
    const code = await readFile(written, "utf8");
    expect(code).toContain('from "vitest"');
    expect(code).toContain('from "./a.steps.ts"');
    expect(run(...args, "--check").exitCode).toBe(0);
    await writeFile(written, code.replaceAll("\n", "\r\n"));
    expect(run(...args, "--check").exitCode).toBe(0);
  });

  test("--import-extension changes how the steps are imported", async () => {
    await using folder = await createFolder({
      "a.scenarios.yaml": YAML,
      "a.steps.ts": STEPS,
    });
    const written = join(folder.path, "a.scenarios.test.ts");
    const args = [folder.path, "--runner", "jest", "--import-extension"];
    run(...args, "js");
    expect(await readFile(written, "utf8")).toContain('from "./a.steps.js"');
    run(...args, "none");
    expect(await readFile(written, "utf8")).toContain('from "./a.steps"');
  });

  test("--check reports an outdated test and leaves it alone", async () => {
    await using folder = await createFolder({
      "a.scenarios.yaml": YAML,
      "a.steps.ts": STEPS,
      "a.scenarios.test.ts": "old",
    });
    const { exitCode, stderr } = run(folder.path, "--runner", "bun", "--check");
    expect(exitCode).toBe(1);
    expect(stderr).toContain("a.scenarios.test.ts is not what this file");
    expect(
      await readFile(join(folder.path, "a.scenarios.test.ts"), "utf8"),
    ).toBe("old");
  });

  test("a steps file is written once, and then left alone", async () => {
    await using folder = await createFolder({ "a.scenarios.yaml": YAML });
    const steps = join(folder.path, "a.steps.ts");
    const missing = run(folder.path, "--runner", "bun", "--check");
    expect(missing.exitCode).toBe(1);
    expect(missing.stderr).toContain("a.steps.ts is missing");
    expect(await readdir(folder.path)).toEqual(["a.scenarios.yaml"]);

    const created = run(folder.path, "--runner", "bun");
    expect(created.exitCode).toBe(0);
    expect(created.stderr).toBe(
      `${steps}: created, and its steps are yours to write\n`,
    );
    expect(await readFile(steps, "utf8")).toContain('"it is running": () =>');

    await writeFile(steps, STEPS);
    expect(run(folder.path, "--runner", "bun").stderr).toBe("");
    expect(await readFile(steps, "utf8")).toBe(STEPS);
  });

  test("a test without scenarios is named", async () => {
    await using folder = await createFolder({
      "a.scenarios.yaml": YAML,
      "a.steps.ts": STEPS,
      "gone.scenarios.test.ts": "",
    });
    const { exitCode, stderr } = run(folder.path, "--runner", "bun");
    expect(exitCode).toBe(1);
    expect(stderr).toContain("gone.scenarios.yaml is gone");
  });

  test("files and folders that it doesn't read are named", async () => {
    await using elsewhere = await createFolder({ "b.scenarios.yaml": YAML });
    await using folder = await createFolder({
      "a.scenarios.yaml": YAML,
      "a.steps.ts": STEPS,
    });
    await symlink(elsewhere.path, join(folder.path, "linked"));
    await symlink("nowhere", join(folder.path, "broken"));
    const linked = run(folder.path, "--runner", "bun");
    expect(linked.exitCode).toBe(0);
    expect(linked.stderr).toBe(
      `${join(folder.path, "linked")}: skipped, because it is a link to another folder\n`,
    );
    await writeFile(join(folder.path, "c.scenarios.yml"), YAML);
    const short = run(folder.path, "--runner", "bun");
    expect(short.exitCode).toBe(1);
    expect(short.stderr).toContain("c.scenarios.yml: rename this file");
  });

  test("a folder that doesn't exist is named", () => {
    const { exitCode, stderr } = run("no-such-folder", "--runner", "bun");
    expect(exitCode).toBe(1);
    expect(stderr).toContain("no-such-folder");
    expect(stderr.trim().split("\n")).toHaveLength(1);
  });

  test.each([
    { args: [], reason: "--runner needs one of: bun, vitest, jest" },
    { args: ["--runner", "mocha"], reason: "--runner needs one of" },
    { args: ["--runner", "bun", "--chekc"], reason: "--chekc" },
    { args: ["--runner", "bun"], reason: "no *.scenarios.yaml" },
  ])("$args stops with a reason", async ({ args, reason }) => {
    await using folder = await createFolder({});
    const { exitCode, stderr } = run(folder.path, ...args);
    expect(exitCode).toBe(1);
    expect(stderr).toContain(reason);
  });
});
