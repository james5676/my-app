# Simple Task Manager

A simple, runnable task management web app built with Node.js, Express, and vanilla HTML/CSS/JavaScript. Tasks are stored on the server in a local JSON file so they persist across page refreshes and server restarts.

## Features

- Add a new task by title
- View the task list
- Mark tasks as complete/incomplete (toggle)
- Track explicit task progress status (`todo`, `in_progress`, `done`) for board-style workflows
- Delete tasks
- Lightweight task review workflow (request review, approve, reject, reopen review)
- Visible review status badges in the task list
- Server-side input validation (empty/whitespace-only titles rejected)
- JSON file persistence (`data/tasks.json`)
- Simple REST API

## Requirements

- Node.js (modern version with built-in `crypto.randomUUID()` support; Node 18+ recommended)
- npm

## Install and run

```bash
npm install
npm start
```

Then open:

- http://localhost:3000

The server uses `PORT` from the environment if set (defaults to `3000`).

## API endpoints

- `GET /api/tasks` — Get all tasks (each task includes `progressStatus` and `reviewStatus`)
- `POST /api/tasks` — Create a task  
  Body: `{ "title": "Buy milk" }`
- `PATCH /api/tasks/:id/toggle` — Toggle task completion (also keeps `progressStatus` in sync)
- `PATCH /api/tasks/:id/progress` — Set task progress status  
  Body: `{ "status": "todo" | "in_progress" | "done" }`
- `PATCH /api/tasks/:id/review` — Update task review status  
  Body: `{ "status": "pending" | "approved" | "rejected" | "none" }`
- `DELETE /api/tasks/:id` — Delete a task

### Task progress

- `progressStatus` allowed values: `todo`, `in_progress`, `done`.
- New tasks default to `progressStatus: "todo"` and `completed: false`.
- Progress and completion stay synchronized:
  - `done` => `completed: true`
  - `todo` or `in_progress` => `completed: false`
- `PATCH /api/tasks/:id/progress` sets progress explicitly.
- `PATCH /api/tasks/:id/toggle` continues to work and updates `progressStatus` (`done` when completed, `todo` when not completed).

For backward compatibility, legacy tasks in `data/tasks.json` that do not have a `progressStatus` field are normalized by the API:
- if `progressStatus` is valid, it is used
- otherwise it is derived from `completed` (`true` => `done`, `false` => `todo`)

### Task review workflow

- New tasks default to `reviewStatus: "none"`.
- `none` or `rejected` -> **Request review** sets status to `pending`.
- `pending` -> **Approve** sets status to `approved`, or **Reject** sets status to `rejected`.
- `approved` -> **Reopen review** sets status back to `pending`.

For backward compatibility, legacy tasks in `data/tasks.json` that do not have a `reviewStatus` field are treated as `"none"` by the API.

### Example API responses

- `POST /api/tasks` returns `201` with the created task (including `progressStatus` and `reviewStatus`)
  ```json
  {
    "id": "f8f4e4f1-8e8c-4d8f-a2cb-9f7f7a8f2b11",
    "title": "Buy milk",
    "completed": false,
    "progressStatus": "todo",
    "reviewStatus": "none",
    "createdAt": "2026-12-25T08:21:10.000Z"
  }
  ```
- `PATCH /api/tasks/:id/progress` returns `200` with the updated, normalized task
  ```json
  {
    "status": "in_progress"
  }
  ```
  Response:
  ```json
  {
    "id": "f8f4e4f1-8e8c-4d8f-a2cb-9f7f7a8f2b11",
    "title": "Buy milk",
    "completed": false,
    "progressStatus": "in_progress",
    "reviewStatus": "none",
    "createdAt": "2026-12-25T08:21:10.000Z"
  }
  ```
- `PATCH /api/tasks/:id/review` returns `200` with the updated, normalized task
- Invalid input returns `400` with JSON like `{ "error": "Title is required." }`, `{ "error": "Invalid review status. Allowed values: none, pending, approved, rejected." }`, or `{ "error": "Invalid progress status. Allowed values: todo, in_progress, done." }`
- Missing task returns `404` with JSON like `{ "error": "Task not found." }`
- Unexpected server errors return `500` with JSON like `{ "error": "Internal server error." }`

## Project structure

```text
.
├── README.md
├── package.json
├── server.js
├── data/
│   └── tasks.json
└── public/
    ├── index.html
    ├── styles.css
    └── app.js
```

## Notes

- The app creates `data/tasks.json` automatically on first run if it does not exist.
- Task data is persisted to `data/tasks.json`.
- The frontend is served by the same Express server (single-command startup).
