# household-ui

Shared Preact UI components and Material 3 theme for the Household apps (home-catalogue, recipes, nutrition), consumed as source by the workspace.

Repo-wide instructions are in the root `../AGENTS.md`; this file holds only what is particular to this package.

## Checks before finishing

On top of the root checks, `npm run test:e2e -w household-ui` screenshots the built gallery at 360px and desktop widths in both schemes and compares each shot with its committed baseline under `e2e/`. Never generate or commit baselines from a local machine: the `UI baselines` workflow (ui-baselines.yml; run from the Actions tab on the branch) is their only producer, because font rendering differs between machines. Locally the spec is only worth running to check it executes; expect shot mismatches.
