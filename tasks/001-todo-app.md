# 001: Todo app

**Level:** junior
**Milestone:** 1
**Issue:** none

## Goal
A one-page todo list on a Cloudflare Worker with D1: add, complete, undo and delete.

## Files to change
- `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` (only if needed for build scripts)
- `tsconfig.json`, `vitest.config.ts`, `wrangler.jsonc`
- `src/index.ts`: routes and database code
- `src/page.ts`: the HTML, CSS and browser script, served at `/`
- `test/index.test.ts`
- `README.md`: what it is, how to run and test
- `AGENTS.md`: fill in the Commands section only
- `.gitignore`: only if something generated needs ignoring

## Allowed packages (dev only, latest stable)
`wrangler`, `typescript`, `vitest`, `@cloudflare/vitest-pool-workers`, `@cloudflare/workers-types`. Nothing else, and no runtime packages. Follow the current Cloudflare docs for the test setup.

## Details
- `wrangler.jsonc`: name `todo-test`, D1 binding `DB`, database name `todo-test`. No `database_id` and no account id.
- Table `todos`: `id` integer primary key autoincrement, `title` text not null, `done` integer not null default 0, `created_at` text. The Worker runs `CREATE TABLE IF NOT EXISTS` itself. No migrations.
- API (JSON). A todo is `{ "id": number, "title": string, "done": boolean }`.
  - `GET /api/todos`: 200, list, oldest first
  - `POST /api/todos` with `{ "title" }`: 201, the new todo
  - `PATCH /api/todos/:id` with `{ "done": boolean }`: 200, the todo
  - `DELETE /api/todos/:id`: 204
- Errors: `{ "error": "message" }`.
- All SQL uses bound parameters.
- The page works on a narrow phone screen, shows todo text with `textContent` (never `innerHTML`), and shows errors to the user.
- `package.json` scripts: `dev`, `typecheck`, `test`. Do not add a `deploy` script.

## Don't change
- `.github/`, `PLAN.md`, `CLAUDE.md`
- Never deploy or create anything in Cloudflare. Local only.

## Edge cases
- Title is trimmed; 1 to 200 characters after trimming; missing, blank, too long or not a string: 400
- Body that isn't valid JSON, or `done` not a boolean: 400
- 100 todos already: 409. The limit must hold for requests arriving together (one `INSERT ... SELECT ... WHERE count < 100`).
- Unknown or non-numeric id: 404
- Wrong method: 405. Unknown path: 404.
- A title containing HTML is stored and returned unchanged.

## Tests that must pass
- Command: `pnpm typecheck` and `heavy pnpm test`
- New tests to write: each API route, and each edge case above, against a local D1.
- CI runs `pnpm install --frozen-lockfile` with pnpm 12 on Node 24. That command must succeed from a clean checkout.
