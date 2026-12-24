# Project guide for agents

- `PLAN.md`: goal, milestones and priorities. Only the owner approves changes to it.
- `DESIGN.md`: UI/UX decisions, kept by the UI/UX lead.
- `tasks/`: one file per task.

## Privacy
Free models: any

Change this to `Free models: any` if the project is, or will be, open source. Those models may train on everything they read here. Only the owner changes this line.

## Commands
- Install: `pnpm install --frozen-lockfile`
- Run locally: `pnpm dev`
- Typecheck: `pnpm typecheck`
- Test: `pnpm typecheck` and `heavy pnpm test`

## Rules
- One task, one branch, one PR. Never commit to `main`.
- Merging to `main` deploys to production once deploys are turned on.
- Never commit secrets. Test keys go in `.dev.vars`, which git ignores.
- Changes under `.github/` need the owner's approval.
