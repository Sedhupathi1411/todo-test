export const pageHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Todo list</title>
  <style>
    :root {
      color-scheme: light dark;
      font-family: system-ui, -apple-system, Segoe UI, sans-serif;
      line-height: 1.5;
    }
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    body {
      margin: 0;
      padding: 1rem;
      background: #f6f7f9;
      color: #1c1e21;
    }
    @media (prefers-color-scheme: dark) {
      body { background: #16181c; color: #e8eaed; }
    }
    main {
      max-width: 34rem;
      margin: 0 auto;
    }
    h1 {
      font-size: 1.5rem;
      margin: 0 0 1rem;
    }
    form {
      display: flex;
      gap: 0.5rem;
    }
    input[type="text"] {
      flex: 1;
      min-width: 0;
      padding: 0.65rem 0.75rem;
      font: inherit;
      border: 1px solid #c4c7cc;
      border-radius: 0.5rem;
      background: #fff;
      color: #1c1e21;
    }
    @media (prefers-color-scheme: dark) {
      input[type="text"] { background: #24272d; color: #e8eaed; border-color: #4a4f57; }
    }
    button {
      font: inherit;
      cursor: pointer;
      border-radius: 0.5rem;
      border: 1px solid #c4c7cc;
      padding: 0.65rem 0.9rem;
      background: #fff;
      color: inherit;
      min-height: 2.75rem;
    }
    @media (prefers-color-scheme: dark) {
      button { background: #24272d; border-color: #4a4f57; }
    }
    button.primary {
      background: #1a73e8;
      border-color: #1a73e8;
      color: #fff;
    }
    button:disabled { opacity: 0.6; cursor: default; }
    #error {
      margin-top: 0.75rem;
      padding: 0.6rem 0.75rem;
      border-radius: 0.5rem;
      background: #fce8e6;
      color: #a50e0e;
      overflow-wrap: anywhere;
    }
    @media (prefers-color-scheme: dark) {
      #error { background: #4a2020; color: #ffb4ae; }
    }
    #empty {
      margin-top: 1.5rem;
      color: #5f6368;
    }
    @media (prefers-color-scheme: dark) {
      #empty { color: #a8adb5; }
    }
    ul {
      list-style: none;
      margin: 1rem 0 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    li.todo {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      padding: 0.5rem 0.6rem;
      border: 1px solid #dadce0;
      border-radius: 0.5rem;
      background: #fff;
    }
    @media (prefers-color-scheme: dark) {
      li.todo { border-color: #3c4046; background: #24272d; }
    }
    .toggle {
      flex: none;
      width: 2.25rem;
      height: 2.25rem;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 1.1rem;
    }
    .title {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    li.done .title {
      text-decoration: line-through;
      opacity: 0.65;
    }
    .delete {
      flex: none;
      padding: 0.45rem 0.7rem;
      min-height: 2.25rem;
    }
    @media (max-width: 26rem) {
      form { flex-direction: column; }
      button.primary { width: 100%; }
    }
  </style>
</head>
<body>
  <main>
    <h1>Todo list</h1>
    <form id="add-form">
      <input id="title" type="text" maxlength="200" placeholder="What needs to be done?" autocomplete="off" aria-label="New todo">
      <button class="primary" type="submit">Add</button>
    </form>
    <p id="error" role="alert" hidden></p>
    <p id="empty">No todos yet.</p>
    <ul id="list" aria-label="Todos"></ul>
  </main>
  <script>
    const form = document.getElementById("add-form");
    const input = document.getElementById("title");
    const list = document.getElementById("list");
    const errorBox = document.getElementById("error");
    const empty = document.getElementById("empty");

    function showError(message) {
      errorBox.textContent = message;
      errorBox.hidden = !message;
    }

    async function api(path, options) {
      const response = await fetch(path, options);
      if (response.status === 204) return null;
      let data = null;
      try {
        data = await response.json();
      } catch (e) {
        data = null;
      }
      if (!response.ok) {
        const message = data && typeof data.error === "string" ? data.error : "Request failed (" + response.status + ")";
        throw new Error(message);
      }
      return data;
    }

    function render(todos) {
      list.replaceChildren();
      empty.hidden = todos.length > 0;
      for (const todo of todos) {
        const li = document.createElement("li");
        li.className = todo.done ? "todo done" : "todo";

        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "toggle";
        toggle.setAttribute("aria-pressed", todo.done ? "true" : "false");
        toggle.setAttribute("aria-label", (todo.done ? "Undo: " : "Complete: ") + todo.title);
        toggle.textContent = todo.done ? "✓" : "";

        const text = document.createElement("span");
        text.className = "title";
        text.textContent = todo.title;

        const del = document.createElement("button");
        del.type = "button";
        del.className = "delete";
        del.setAttribute("aria-label", "Delete: " + todo.title);
        del.textContent = "Delete";

        toggle.addEventListener("click", function () {
          setDone(todo, !todo.done);
        });
        del.addEventListener("click", function () {
          removeTodo(todo);
        });

        li.append(toggle, text, del);
        list.append(li);
      }
    }

    async function load() {
      try {
        showError("");
        render(await api("/api/todos"));
      } catch (err) {
        showError(err.message);
      }
    }

    async function setDone(todo, done) {
      try {
        showError("");
        await api("/api/todos/" + todo.id, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ done: done }),
        });
        await load();
      } catch (err) {
        showError(err.message);
      }
    }

    async function removeTodo(todo) {
      try {
        showError("");
        await api("/api/todos/" + todo.id, { method: "DELETE" });
        await load();
      } catch (err) {
        showError(err.message);
      }
    }

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      const title = input.value.trim();
      if (!title) {
        showError("Please enter a todo.");
        return;
      }
      if ([...title].length > 200) {
        showError("Title must be at most 200 characters.");
        return;
      }
      try {
        showError("");
        await api("/api/todos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: title }),
        });
        input.value = "";
        await load();
        input.focus();
      } catch (err) {
        showError(err.message);
      }
    });

    load();
  </script>
</body>
</html>`;
