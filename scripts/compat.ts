// Packs and installs this package with npm, then runs the example with Vitest
// and Jest on Node. It also breaks the example, because a test that can't fail
// proves nothing.
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { name } from "../package.json";
import { RUNNERS } from "../src/generate.ts";

const ROOT = join(import.meta.dir, "..");
const COMMANDS = [
  { runner: "vitest", args: ["run"] },
  { runner: "jest", args: [] },
] as const;

function run(input: { command: string[]; cwd: string }): {
  success: boolean;
  output: string;
} {
  const { success, stdout, stderr } = Bun.spawnSync(input.command, {
    cwd: input.cwd,
  });
  return { success, output: `${stdout.toString()}${stderr.toString()}` };
}

function runOrThrow(input: { command: string[]; cwd: string }): void {
  const { success, output } = run(input);
  if (!success) throw new Error(`${input.command.join(" ")}:\n${output}`);
}

const temporary = await mkdtemp(join(tmpdir(), "compat-"));
try {
  runOrThrow({
    command: ["npm", "pack", "--pack-destination", temporary],
    cwd: ROOT,
  });
  const [archive] = [...new Bun.Glob("*.tgz").scanSync(temporary)];
  if (archive === undefined) throw new Error("npm pack wrote no file");
  await writeFile(join(temporary, "package.json"), '{ "private": true }');
  runOrThrow({
    command: ["npm", "install", "--offline", "--no-audit", `./${archive}`],
    cwd: temporary,
  });
  const cli = join(temporary, "node_modules", name, "dist/cli.js");

  for (const { runner, args } of COMMANDS) {
    const project = join(ROOT, "compat", runner);
    const example = join(project, "example");
    await rm(example, { recursive: true, force: true });
    await cp(join(ROOT, "example"), example, {
      recursive: true,
      filter: (path) => !path.endsWith(".test.ts"),
    });
    // The steps check things themselves, so they import the runner too.
    const steps = join(example, "inbox.steps.ts");
    const written = await readFile(steps, "utf8");
    await writeFile(steps, written.replace(RUNNERS.bun, RUNNERS[runner]));
    runOrThrow({
      command: ["bun", "install", "--frozen-lockfile"],
      cwd: project,
    });
    runOrThrow({
      command: ["node", cli, "example", "--runner", runner],
      cwd: project,
    });
    const test = ["node", join("node_modules/.bin", runner), ...args];
    runOrThrow({ command: test, cwd: project });

    const inbox = join(example, "inbox.ts");
    const code = await readFile(inbox, "utf8");
    const broken = code.replace("if (this.#isOpen) ", "");
    if (broken === code) throw new Error("the example could not be broken");
    await writeFile(inbox, broken);
    const { success, output } = run({ command: test, cwd: project });
    if (success || !output.includes("a closed inbox takes no more messages"))
      throw new Error(
        `${runner} did not notice the broken example:\n${output}`,
      );
    console.log(`${runner}: passes, and fails when the example is broken`);
  }
} finally {
  await rm(temporary, { recursive: true });
}
