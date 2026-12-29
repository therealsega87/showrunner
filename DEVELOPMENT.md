# Development

Showrunner is written in TypeScript and has no dependencies at runtime.

- `npm ci` installs the tools, `npm test` runs the tests.
- `npm run deploy` builds the module and copies it into Foundry. Set `FOUNDRY_MODULES` to your `Data/modules` folder.

## Publish a version

1. Write the new version in `module.json` (also in the `download` address), `package.json` and `package-lock.json`, and add it to `CHANGELOG.md`. A test checks that they agree.
2. Merge into `main`.
3. On GitHub publish a release with the tag `v` + that version, for example `v0.3.1`. The workflow tests the code, builds it and attaches `module.json` and `module.zip`.

A tag such as `v0.4.0-dev.1`, published as a pre-release, makes **Showrunner DEV**: a separate module that installs next to the stable one. Turn on only one of the two in a world.
