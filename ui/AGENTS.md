# household-ui

Shared Preact UI components and Material 3 theme for the Household apps (home-catalogue, recipes, nutrition), consumed as source by the workspace.

Repo-wide instructions are in the root `../AGENTS.md`; this file holds only what is particular to this package.

## Checks before finishing

On top of the root checks, run `npm run test:e2e -w household-ui` (needs `npx playwright install --with-deps chromium` once). It drives `Dialog`'s history handling in a real browser, which jsdom cannot show.
