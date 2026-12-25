const express = require('express');
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'tasks.json');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const REVIEW_STATUSES = ['none', 'pending', 'approved', 'rejected'];

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

async function ensureJsonFile(filePath) {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.access(filePath);
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      await fs.writeFile(filePath, '[]\n', 'utf8');
      return;
    }
    // If access failed for another reason but directory exists, try to create file
    try {
      await fs.writeFile(filePath, '[]\n', { encoding: 'utf8', flag: 'wx' });
    } catch (writeErr) {
      if (!writeErr || writeErr.code !== 'EEXIST') {
        // As a last resort, ensure it's at least present
        await fs.mkdir(DATA_DIR, { recursive: true });
        await fs.writeFile(filePath, '[]\n', 'utf8');
      }
    }
  }
}

async function readJsonArray(filePath) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      await writeJsonArray(filePath, []);
      return [];
    }
    return parsed;
  } catch (err) {
    // Missing or corrupted file: recover to keep app usable
    await ensureJsonFile(filePath);
    await writeJsonArray(filePath, []);
    return [];
  }
}

async function writeJsonArray(filePath, items) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${filePath}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(items, null, 2) + '\n', 'utf8');
  await fs.rename(tmpFile, filePath);
}

function readTasks() {
  return readJsonArray(DATA_FILE);
}

function writeTasks(tasks) {
  return writeJsonArray(DATA_FILE, tasks);
}

function readUsers() {
  return readJsonArray(USERS_FILE);
}

function writeUsers(users) {
  return writeJsonArray(USERS_FILE, users);
}

function normalizeTask(task) {
  const reviewStatus = REVIEW_STATUSES.includes(task?.reviewStatus) ? task.reviewStatus : 'none';
  const assigneeId = typeof task.assigneeId === 'string' && task.assigneeId.trim() ? task.assigneeId : null;
  return {
    id: task.id,
    title: task.title,
    completed: Boolean(task.completed),
    reviewStatus,
    assigneeId,
    createdAt: task.createdAt,
  };
}

function normalizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    createdAt: user.createdAt,
  };
}

async function resolveAssigneeId(value) {
  if (value === undefined || value === null || value === '') {
    return { assigneeId: null };
  }
  if (typeof value !== 'string') {
    return { error: 'Invalid assigneeId.' };
  }
  const assigneeId = value.trim();
  if (!assigneeId) {
    return { assigneeId: null };
  }
  const users = await readUsers();
  if (!users.some((user) => user.id === assigneeId)) {
    return { error: 'Assignee not found.' };
  }
  return { assigneeId };
}

app.get('/api/tasks', async (req, res, next) => {
  try {
    const tasks = await readTasks();
    res.json(tasks.map(normalizeTask));
  } catch (err) {
    next(err);
  }
});

app.post('/api/tasks', async (req, res, next) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    if (!title) {
      return res.status(400).json({ error: 'Title is required.' });
    }

    const assigneeResult = await resolveAssigneeId(req.body?.assigneeId);
    if (assigneeResult.error) {
      return res.status(400).json({ error: assigneeResult.error });
    }

    const tasks = await readTasks();
    const task = {
      id: crypto.randomUUID(),
      title,
      completed: false,
      reviewStatus: 'none',
      assigneeId: assigneeResult.assigneeId,
      createdAt: new Date().toISOString(),
    };
    tasks.push(task);
    await writeTasks(tasks);
    res.status(201).json(normalizeTask(task));
  } catch (err) {
    next(err);
  }
});

app.patch('/api/tasks/:id/assignee', async (req, res, next) => {
  try {
    const { id } = req.params;
    const tasks = await readTasks();
    const task = tasks.find((t) => t.id === id);
    if (!task) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    const assigneeResult = await resolveAssigneeId(req.body?.assigneeId);
    if (assigneeResult.error) {
      return res.status(400).json({ error: assigneeResult.error });
    }

    task.assigneeId = assigneeResult.assigneeId;
    await writeTasks(tasks);
    res.json(normalizeTask(task));
  } catch (err) {
    next(err);
  }
});

app.patch('/api/tasks/:id/toggle', async (req, res, next) => {
  try {
    const { id } = req.params;
    const tasks = await readTasks();
    const task = tasks.find((t) => t.id === id);
    if (!task) {
      return res.status(404).json({ error: 'Task not found.' });
    }
    task.completed = !task.completed;
    await writeTasks(tasks);
    res.json(normalizeTask(task));
  } catch (err) {
    next(err);
  }
});

app.patch('/api/tasks/:id/review', async (req, res, next) => {
  try {
    const { id } = req.params;
    const status = req.body?.status;
    if (typeof status !== 'string' || !REVIEW_STATUSES.includes(status)) {
      return res.status(400).json({ error: `Invalid review status. Allowed values: ${REVIEW_STATUSES.join(', ')}.` });
    }

    const tasks = await readTasks();
    const task = tasks.find((t) => t.id === id);
    if (!task) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    task.reviewStatus = status;
    await writeTasks(tasks);
    res.json(normalizeTask(task));
  } catch (err) {
    next(err);
  }
});

app.delete('/api/tasks/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const tasks = await readTasks();
    const index = tasks.findIndex((t) => t.id === id);
    if (index === -1) {
      return res.status(404).json({ error: 'Task not found.' });
    }
    tasks.splice(index, 1);
    await writeTasks(tasks);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

app.get('/api/users', async (req, res, next) => {
  try {
    const users = await readUsers();
    res.json(users.map(normalizeUser));
  } catch (err) {
    next(err);
  }
});

app.post('/api/users', async (req, res, next) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      return res.status(400).json({ error: 'Name is required.' });
    }

    const users = await readUsers();
    if (users.some((user) => typeof user.name === 'string' && user.name.toLowerCase() === name.toLowerCase())) {
      return res.status(409).json({ error: 'User with this name already exists.' });
    }

    const user = {
      id: crypto.randomUUID(),
      name,
      createdAt: new Date().toISOString(),
    };
    users.push(user);
    await writeUsers(users);
    res.status(201).json(normalizeUser(user));
  } catch (err) {
    next(err);
  }
});

app.delete('/api/users/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const users = await readUsers();
    const index = users.findIndex((user) => user.id === id);
    if (index === -1) {
      return res.status(404).json({ error: 'User not found.' });
    }

    users.splice(index, 1);
    await writeUsers(users);

    const tasks = await readTasks();
    let changed = false;
    tasks.forEach((task) => {
      if (task.assigneeId === id) {
        task.assigneeId = null;
        changed = true;
      }
    });
    if (changed) {
      await writeTasks(tasks);
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// Fallback for unknown API routes to keep JSON responses consistent
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

// Centralized error handler
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) {
    return next(err);
  }
  const status = err.status && Number.isInteger(err.status) ? err.status : 500;
  res.status(status).json({ error: status === 500 ? 'Internal server error.' : err.message });
});

Promise.all([ensureJsonFile(DATA_FILE), ensureJsonFile(USERS_FILE)])
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Task manager running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize data files:', err);
    process.exit(1);
  });
