# Releasing

A version on npm is close to permanent. Its number can't be used again, even after it is removed.

## Before the first release

1. Remove `"private": true` from `package.json`, because npm refuses to publish until then. Also remove "It isn't on npm yet" from `README.md`, which ships with the package. Commit both, because `npm version` stops when there are uncommitted changes.
2. Turn on two-factor authentication for your npm account.
3. Check which email addresses become public. npm shows the address of the account that publishes, so use one you don't mind sharing. `npm version` makes a commit with the address from `git config user.email`, so set that to your private GitHub address, which ends in `@users.noreply.github.com`.
4. Make the first version and publish it from your own computer. npm only accepts a package from a workflow once it exists.

   ```sh
   npm version 0.1.0
   npm publish
   ```

5. Let the workflow send later versions for approval, and nothing more:

   ```sh
   npm trust github acceptest --file release.yml --repo armandogj1/acceptest --allow-stage-publish
   ```

6. Run `git push --follow-tags`. The workflow tests this version and skips sending it, because npm already has it.

`npm trust` needs npm 11.15 or newer.

## Every release after that

1. Each change adds a line under "Unreleased" in `CHANGELOG.md`.
2. Run `npm version patch`, `minor` or `major`. It runs all tests, moves the unreleased lines under the new version, and makes a commit and a tag. It stops if there are no lines.
3. Run `git push --follow-tags`. The workflow tests the tag and sends the package to npm, where nobody can install it yet.
4. Look at it and approve it on npmjs.com, or with `npm stage list` and `npm stage approve <id>`.
