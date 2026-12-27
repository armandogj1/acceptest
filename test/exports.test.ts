import { expect, test } from "bun:test";
import { findExports } from "../src/exports.ts";

test("every way to export a function is found, and types are not", () => {
  const code = `
export function plain() {}
export async function later() {}
export const arrow = () => {};
export type Context = {};
export interface Other {}
export { first, inner as outer, type Hidden } from "./shared.ts";
export {
  second, // why
  third,
};
export type { Secret };
function helper() {}
// export function commentedOut() {}
  export function indented() {}
`;
  expect(findExports({ code })).toEqual({
    ok: true,
    value: ["plain", "later", "arrow", "first", "outer", "second", "third"],
  });
});

test("`export *` is refused, because its names can't be seen", () => {
  const found = findExports({ code: 'export * from "./shared.ts";' });
  expect(found.ok ? null : found.error.message).toContain(
    "write out the names",
  );
});
