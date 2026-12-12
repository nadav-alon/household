# data-platform

One Firebase store for side-project PWAs: zod schemas and security rules for every app's collections, plus the `data-platform/client` helpers (usage in `docs/client.md`) and the `data-platform/local` kit, and an MCP server for Claude Code (reads the Household, adds catalogue Items, Recipes and Foods, and logs what you ate) (setup in `README.md`)

Instructions for agents working in this repo. The files below are the conventions this repo is written to; read the one that covers what you are about to do.

## Coding standards

Comments that outlive the review (`TODO[#n]`, never ticket narration), shared by every project: see `../docs/agents/coding-standards.md`. Branded primitives over bare ones, and this project's other own rules: see `docs/project-standards.md`.

## Issue tracker

Where this repo's issues live and how to drive them. See `../docs/agents/issue-tracker.md`.

## Ticket scope

One seam per ticket: acceptance criteria describe behaviors of one seam, never a list of them. See `../docs/agents/ticket-scope.md`.

## Triage labels

The five canonical triage roles, used verbatim as label strings. See `../docs/agents/triage-labels.md`.

## Domain docs

Single-context: `CONTEXT.md` and `docs/adr/` at the repo root. See `../docs/agents/domain.md`.

## Apply review

Commenting `/apply-review` on a draft pull request opens a ticket asking an agent to work every open review thread on it. See `../.github/workflows/apply-review.yml`.

## Rebase

Commenting `/rebase` on any open pull request that closes a ticket, draft or ready, opens a rebase ticket asking an agent to rebase it, and labels the pull request `needs-rebase`, leaving its draft state as it was. On a Dependabot pull request it instead replies `@dependabot rebase`, opening no ticket and adding no label. See `../.github/workflows/rebase.yml` and `../.github/workflows/scripts/rebase.sh`.
