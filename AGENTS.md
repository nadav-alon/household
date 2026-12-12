# household

The household's shared data platform, its UI kit and the three apps built on them, as npm workspaces:

| Path | Package | What it is |
| --- | --- | --- |
| `platform/` | `data-platform` | Firestore rules, the client, the local emulator kit, the MCP server. Releases are its bare `v*` tags. |
| `ui/` | `household-ui` | The shared Preact components, shell and theme generator, consumed as source. |
| `apps/catalogue/` | `home-catalogue` | The catalogue app, served at `/household/catalogue/`. |
| `apps/recipes/` | `recipes` | The recipes app, served at `/household/recipes/`. |
| `apps/nutrition/` | `nutrition` | The nutrition app, served at `/household/nutrition/`. |

Each package keeps its own `AGENTS.md` for what is particular to it: read the one for the package a change touches.

## Checks before finishing

A fresh clone has no `node_modules`. Install at the root, then run the checks CI runs (`.github/workflows/ci.yml`):

```sh
npm ci
npm run typecheck
npm test
npm run test:rules
npm run build
```

The rules and emulator tests need Java 21. Run one workspace's checks with `-w <package>`, e.g. `npm test -w recipes`.

## Coding standards

The rules every project shares are in `docs/agents/coding-standards.md`; the rules every package follows, branded primitives among them, are in `docs/project-standards.md`.

## Issue tracker

Where this repo's issues live and how to drive them. See `docs/agents/issue-tracker.md`. Each issue carries the label of the package it is about: `pkg:platform`, `pkg:ui`, `pkg:catalogue`, `pkg:recipes` or `pkg:nutrition`.

## Ticket scope

One seam per ticket: acceptance criteria describe behaviors of one seam, never a list of them. See `docs/agents/ticket-scope.md`.

## Triage labels

The five canonical triage roles, used verbatim as label strings. See `docs/agents/triage-labels.md`.

## Domain docs

Each package keeps its own `CONTEXT.md` and `docs/adr/`. See `docs/agents/domain.md`.

## Apply review

Commenting `/apply-review` on a draft pull request opens a ticket asking an agent to work every open review thread on it. See `.github/workflows/apply-review.yml`.

## Review

Commenting `/review` on a draft pull request opens a ticket asking an agent to review it. See `.github/workflows/review.yml`, whose logic is `.github/workflows/scripts/review.sh`.

## Rebase

Commenting `/rebase` on an open pull request, draft or ready, opens a ticket asking an agent to rebase it — leaving its draft state as it was — and labels the pull request `needs-rebase`. See `.github/workflows/rebase.yml`, whose logic is `.github/workflows/scripts/rebase.sh`.
