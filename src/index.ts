import { pageHtml } from "./page";

export interface Env {
  DB: D1Database;
}

interface TodoRow {
  id: number;
  title: string;
  done: number;
}

interface Todo {
  id: number;
  title: string;
  done: boolean;
}

const MAX_TODOS = 100;
const MAX_TITLE_LENGTH = 200;
const initialized = new WeakMap<D1Database, Promise<void>>();

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly allow?: string,
  ) {
    super(message);
  }
}

function json(data: unknown, status: number, allow?: string): Response {
  const headers: Record<string, string> = {};
  if (allow) headers.Allow = allow;
  return Response.json(data, { status, headers });
}

function error(status: number, message: string, allow?: string): Response {
  return json({ error: message }, status, allow);
}

function methodNotAllowed(allow: string[]): Response {
  return error(405, "Method not allowed", allow.join(", "));
}

function toTodo(row: TodoRow): Todo {
  return {
    id: Number(row.id),
    title: row.title,
    done: Boolean(row.done),
  };
}

function ensureSchema(env: Env): Promise<void> {
  let pending = initialized.get(env.DB);
  if (!pending) {
    pending = env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS todos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        done INTEGER NOT NULL DEFAULT 0,
        created_at TEXT
      )`,
    )
      .run()
      .then(
        () => undefined,
        (cause: unknown) => {
          initialized.delete(env.DB);
          throw cause;
        },
      );
    initialized.set(env.DB, pending);
  }
  return pending;
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new HttpError(400, "Request body must be valid JSON");
  }
}

function parseObject(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new HttpError(400, "Request body must be a JSON object");
  }
  return value as Record<string, unknown>;
}

function parseTitle(value: unknown): string {
  if (typeof value !== "string") {
    throw new HttpError(400, "Title must be a string");
  }
  const trimmed = value.trim();
  const length = [...trimmed].length;
  if (length < 1 || length > MAX_TITLE_LENGTH) {
    throw new HttpError(400, `Title must be 1 to ${MAX_TITLE_LENGTH} characters`);
  }
  return trimmed;
}

function parseDone(value: unknown): boolean {
  if (typeof value !== "boolean") {
    throw new HttpError(400, "done must be a boolean");
  }
  return value;
}

function parseId(raw: string): number {
  if (!/^\d+$/.test(raw)) {
    throw new HttpError(404, "Todo not found");
  }
  const id = Number(raw);
  if (!Number.isSafeInteger(id)) {
    throw new HttpError(404, "Todo not found");
  }
  return id;
}

async function handle(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  const method = request.method;

  if (pathname === "/") {
    if (method !== "GET") return methodNotAllowed(["GET"]);
    return new Response(pageHtml, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  if (pathname !== "/api/todos") {
    const match = /^\/api\/todos\/([^/]+)$/.exec(pathname);
    if (!match) return error(404, "Not found");
    const id = parseId(match[1]);
    if (method !== "PATCH" && method !== "DELETE") {
      return methodNotAllowed(["PATCH", "DELETE"]);
    }

    await ensureSchema(env);

    if (method === "DELETE") {
      const result = await env.DB.prepare("DELETE FROM todos WHERE id = ?")
        .bind(id)
        .run();
      if (result.meta.changes === 0) return error(404, "Todo not found");
      return new Response(null, { status: 204 });
    }

    const body = parseObject(await readJson(request));
    const done = parseDone(body.done);
    const updated = await env.DB.prepare(
      "UPDATE todos SET done = ? WHERE id = ?",
    )
      .bind(done ? 1 : 0, id)
      .run();
    if (updated.meta.changes === 0) return error(404, "Todo not found");
    const row = await env.DB.prepare("SELECT id, title, done FROM todos WHERE id = ?")
      .bind(id)
      .first<TodoRow>();
    if (!row) return error(404, "Todo not found");
    return json(toTodo(row), 200);
  }

  if (method !== "GET" && method !== "POST") {
    return methodNotAllowed(["GET", "POST"]);
  }

  await ensureSchema(env);

  if (method === "GET") {
    const result = await env.DB.prepare(
      "SELECT id, title, done FROM todos ORDER BY id ASC",
    ).all<TodoRow>();
    return json(result.results.map(toTodo), 200);
  }

  const body = parseObject(await readJson(request));
  const title = parseTitle(body.title);
  const created_at = new Date().toISOString();
  const inserted = await env.DB.prepare(
    `INSERT INTO todos (title, done, created_at)
     SELECT ?, 0, ? WHERE (SELECT COUNT(*) FROM todos) < ?`,
  )
    .bind(title, created_at, MAX_TODOS)
    .run();
  if (inserted.meta.changes === 0) {
    return error(409, `At most ${MAX_TODOS} todos are allowed`);
  }
  const row = await env.DB.prepare("SELECT id, title, done FROM todos WHERE id = ?")
    .bind(inserted.meta.last_row_id)
    .first<TodoRow>();
  if (!row) return error(500, "Could not load created todo");
  return json(toTodo(row), 201);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await handle(request, env);
    } catch (err) {
      if (err instanceof HttpError) {
        return error(err.status, err.message, err.allow);
      }
      return error(500, "Internal server error");
    }
  },
} satisfies ExportedHandler<Env>;
