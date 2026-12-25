# Simple Task Manager

A simple, runnable task management web app built with Node.js, Express, and vanilla HTML/CSS/JavaScript. Tasks are stored on the server in a local JSON file so they persist across page refreshes and server restarts.

## Features

- Add a new task by title
- View the task list
- Mark tasks as complete/incomplete (toggle)
- Delete tasks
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

- `GET /api/tasks` — Get all tasks
- `POST /api/tasks` — Create a task  
  Body: `{ "title": "Buy milk" }`
- `PATCH /api/tasks/:id/toggle` — Toggle task completion
- `DELETE /api/tasks/:id` — Delete a task

### Example API responses

- `POST /api/tasks` returns `201` with the created task
- Invalid input returns `400` with JSON like `{ "error": "Title is required." }`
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
