import { env, exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";

declare global {
  namespace Cloudflare {
    interface Env {
      DB: D1Database;
    }
    interface GlobalProps {
      mainModule: typeof import("../src/index");
    }
  }
}

interface Todo {
  id: number;
  title: string;
  done: boolean;
}

const BASE = "https://example.com";

function request(path: string, init?: RequestInit): Request {
  return new Request(BASE + path, init);
}

function jsonInit(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

async function post(body: unknown): Promise<Response> {
  return exports.default.fetch(request("/api/todos", jsonInit("POST", body)));
}

async function list(): Promise<Todo[]> {
  const response = await exports.default.fetch(request("/api/todos"));
  expect(response.status).toBe(200);
  return (await response.json()) as Todo[];
}

async function addTodo(title: string): Promise<Todo> {
  const response = await post({ title });
  expect(response.status).toBe(201);
  return (await response.json()) as Todo;
}

beforeEach(async () => {
  await exports.default.fetch(request("/api/todos"));
  await env.DB.prepare("DELETE FROM todos").run();
});

describe("page", () => {
  it("serves HTML at /", async () => {
    const response = await exports.default.fetch(request("/"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/html");
    const html = await response.text();
    expect(html).toContain("textContent");
    expect(html).not.toContain("innerHTML");
    expect(html).toContain('name="viewport"');
  });

  it("rejects wrong methods on /", async () => {
    const response = await exports.default.fetch(
      request("/", { method: "POST" }),
    );
    expect(response.status).toBe(405);
    expect(await response.json()).toEqual({ error: expect.any(String) });
  });
});

describe("GET /api/todos", () => {
  it("returns an empty list initially", async () => {
    expect(await list()).toEqual([]);
  });

  it("returns todos oldest first", async () => {
    const first = await addTodo("First");
    const second = await addTodo("Second");
    const third = await addTodo("Third");
    expect(await list()).toEqual([first, second, third]);
  });
});

describe("POST /api/todos", () => {
  it("creates a todo with trimmed title", async () => {
    const response = await post({ title: "  Buy milk  " });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      id: expect.any(Number),
      title: "Buy milk",
      done: false,
    });
    expect(await list()).toHaveLength(1);
  });

  it("accepts a 200-character title", async () => {
    const title = "a".repeat(200);
    expect((await addTodo(title)).title).toBe(title);
  });

  it("stores and returns HTML in a title unchanged", async () => {
    const title = '<img src=x onerror="alert(1)"> & <b>bold</b>';
    const created = await addTodo(title);
    expect(created.title).toBe(title);
    expect((await list())[0].title).toBe(title);
  });

  it("rejects titles of invalid length or type", async () => {
    const badTitles: unknown[] = [
      undefined,
      null,
      123,
      {},
      [],
      "",
      "   ",
      "\n\t ",
      "a".repeat(201),
      "  " + "a".repeat(201) + "  ",
    ];
    for (const title of badTitles) {
      const body = title === undefined ? {} : { title };
      const response = await post(body);
      expect(response.status, JSON.stringify(body)).toBe(400);
      expect(await response.json()).toEqual({ error: expect.any(String) });
    }
    expect(await list()).toEqual([]);
  });

  it("rejects invalid JSON and non-object bodies", async () => {
    for (const body of ["{not json", "", "null", "[]", '"text"', "42"]) {
      const response = await exports.default.fetch(
        request("/api/todos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        }),
      );
      expect(response.status, body).toBe(400);
      expect(await response.json()).toEqual({ error: expect.any(String) });
    }
    expect(await list()).toEqual([]);
  });

  it("limits the list to 100 todos", async () => {
    for (let i = 0; i < 100; i++) {
      const response = await post({ title: "Todo " + i });
      expect(response.status).toBe(201);
    }
    const overflow = await post({ title: "One too many" });
    expect(overflow.status).toBe(409);
    expect(await overflow.json()).toEqual({ error: expect.any(String) });
    expect(await list()).toHaveLength(100);
  });

  it("holds the 100-todo limit under concurrent requests", async () => {
    const responses = await Promise.all(
      Array.from({ length: 110 }, (_, i) => post({ title: "Concurrent " + i })),
    );
    const statuses = responses.map((r) => r.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(100);
    expect(statuses.filter((s) => s === 409)).toHaveLength(10);
    expect(await list()).toHaveLength(100);
  }, 30000);
});

describe("PATCH /api/todos/:id", () => {
  it("marks a todo done and undoes it", async () => {
    const created = await addTodo("Task");
    const doneResponse = await exports.default.fetch(
      request("/api/todos/" + created.id, jsonInit("PATCH", { done: true })),
    );
    expect(doneResponse.status).toBe(200);
    expect(await doneResponse.json()).toEqual({ ...created, done: true });

    const undoResponse = await exports.default.fetch(
      request("/api/todos/" + created.id, jsonInit("PATCH", { done: false })),
    );
    expect(undoResponse.status).toBe(200);
    expect(await undoResponse.json()).toEqual(created);
    expect(await list()).toEqual([created]);
  });

  it("rejects a missing or non-boolean done", async () => {
    const created = await addTodo("Task");
    for (const body of [{}, { done: 1 }, { done: "true" }, { done: null }]) {
      const response = await exports.default.fetch(
        request("/api/todos/" + created.id, jsonInit("PATCH", body)),
      );
      expect(response.status, JSON.stringify(body)).toBe(400);
      expect(await response.json()).toEqual({ error: expect.any(String) });
    }
  });

  it("rejects invalid JSON", async () => {
    const created = await addTodo("Task");
    const response = await exports.default.fetch(
      request("/api/todos/" + created.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: "{bad",
      }),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: expect.any(String) });
  });

  it("returns 404 for unknown or non-numeric ids", async () => {
    for (const id of ["999999", "abc", "1abc", "-1", "1.5"]) {
      const response = await exports.default.fetch(
        request("/api/todos/" + id, jsonInit("PATCH", { done: true })),
      );
      expect(response.status, id).toBe(404);
      expect(await response.json()).toEqual({ error: expect.any(String) });
    }
  });
});

describe("DELETE /api/todos/:id", () => {
  it("deletes a todo and returns 204", async () => {
    const created = await addTodo("Task");
    const response = await exports.default.fetch(
      request("/api/todos/" + created.id, { method: "DELETE" }),
    );
    expect(response.status).toBe(204);
    expect(await response.body).toBeNull();
    expect(await list()).toEqual([]);
  });

  it("returns 404 for unknown or non-numeric ids", async () => {
    for (const id of ["999999", "abc", "1abc", "-1", "1.5"]) {
      const response = await exports.default.fetch(
        request("/api/todos/" + id, { method: "DELETE" }),
      );
      expect(response.status, id).toBe(404);
      expect(await response.json()).toEqual({ error: expect.any(String) });
    }
  });
});

describe("routing errors", () => {
  it("returns 405 for wrong methods", async () => {
    const created = await addTodo("Task");
    const cases: [string, string][] = [
      ["/api/todos", "PUT"],
      ["/api/todos", "DELETE"],
      ["/api/todos/" + created.id, "GET"],
      ["/api/todos/" + created.id, "POST"],
      ["/", "DELETE"],
    ];
    for (const [path, method] of cases) {
      const response = await exports.default.fetch(request(path, { method }));
      expect(response.status, method + " " + path).toBe(405);
      expect(await response.json()).toEqual({ error: expect.any(String) });
    }
  });

  it("returns 404 for unknown paths", async () => {
    for (const path of ["/unknown", "/api", "/api/todos/1/extra", "/api/todos/"]) {
      const response = await exports.default.fetch(request(path));
      expect(response.status, path).toBe(404);
      expect(await response.json()).toEqual({ error: expect.any(String) });
    }
  });
});
