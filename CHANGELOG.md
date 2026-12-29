# Changelog

What changes for people who use this package. Versions follow [semantic versioning](https://semver.org): before 1.0.0, a minor version can break things.

A change to the generated tests counts too, because `--check` then fails until they are written again.

## Unreleased

### Added

- The `acceptest` command, which writes a test file for every `*.scenarios.yaml`.
- Tests for Bun, Vitest and Jest, chosen with `--runner`.
- A first `*.steps.ts` when there is none, where every step fails until someone writes it.
- `--check`, which writes nothing and reports what is wrong or out of date.
- `--import-extension`, for projects that import with `.js` or without an extension.
