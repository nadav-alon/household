# recipes

Household recipes on the data platform: what can be made from what the catalogue says is at home

Repo-wide instructions are in the root `../../AGENTS.md`; this file holds only what is particular to this package.

## Checks before finishing

On top of the root checks, run `npm run test:e2e -w recipes` (needs `npx playwright install --with-deps chromium` once). `npm test` needs Java 21 for the Firestore emulator; without Java, `npm run test:unit` skips the `*.emulator.test.ts` files.
