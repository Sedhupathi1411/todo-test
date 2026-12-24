# Plan: todo-test

Approved by the owner on 24 Dec 2026.

## Goal
A simple todo app on Cloudflare Workers, saved in Cloudflare D1, to test our agent workflow. Public, open source. Free Cloudflare plan only.

## Milestone 1: working todo list
- One page, usable on a phone.
- Add a todo, mark it done or not done, delete it. Todos stay after a reload.
- A title is 1 to 200 characters. Blank titles are refused. At most 100 todos.
- Todo text is always shown as plain text.
- No login: anyone with the link can change the list. Test data only.

## Tasks
1. Workflow files and this plan.
2. Build the app and its tests: `tasks/001-todo-app.md`.
3. First production release, only after a separate yes from the owner.

## Done when
Checks pass, and the live site can add, complete and delete a todo on a phone.

## Not included
Login, editing a title, due dates, lists, preview sites.
