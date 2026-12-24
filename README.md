# todo-test

A one-page todo app on Cloudflare Workers with D1. Add, complete, undo and delete todos; the list is stored in a local D1 database during development.

## Requirements

- Node.js 24
- pnpm 12

## Install

```sh
pnpm install --frozen-lockfile
```

## Run locally

```sh
pnpm dev
```

Open the URL printed by Wrangler (default `http://localhost:8787`). The D1 table is created automatically on the first API request; no migrations or Cloudflare account are needed. Local data lives under `.wrangler/`.

## Test

```sh
pnpm typecheck
heavy pnpm test
```

`pnpm test` runs the same Vitest suite directly if `heavy` is not available. Tests run against a local D1 database in the Workers runtime.

## API

- `GET /api/todos` — list todos, oldest first
- `POST /api/todos` with `{ "title": "..." }` — create a todo (1–200 characters, max 100 todos)
- `PATCH /api/todos/:id` with `{ "done": true | false }` — complete or undo a todo
- `DELETE /api/todos/:id` — delete a todo

Errors are returned as `{ "error": "message" }`.
