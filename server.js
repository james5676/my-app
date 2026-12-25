const express = require('express');
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'tasks.json');
const REVIEW_STATUSES = ['none', 'pending', 'approved', 'rejected'];
const PROGRESS_STATUSES = ['todo', 'in_progress', 'done'];

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

async function ensureDataFile() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.access(DATA_FILE);
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      await fs.writeFile(DATA_FILE, '[]\n', 'utf8');
      return;
    }
    // If access failed for another reason but directory exists, try to create file
    try {
      await fs.writeFile(DATA_FILE, '[]\n', { encoding: 'utf8', flag: 'wx' });
    } catch (writeErr) {
      if (!writeErr || writeErr.code !== 'EEXIST') {
        // As a last resort, ensure it's at least present
        await fs.mkdir(DATA_DIR, { recursive: true });
        await fs.writeFile(DATA_FILE, '[]\n', 'utf8');
      }
    }
  }
}

async function readTasks() {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      await writeTasks([]);
      return [];
    }
    return parsed;
  } catch (err) {
    // Missing or corrupted file: recover to keep app usable
    await ensureDataFile();
    await writeTasks([]);
    return [];
  }
}

async function writeTasks(tasks) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(tasks, null, 2) + '\n', 'utf8');
  await fs.rename(tmpFile, DATA_FILE);
}

function normalizeProgressStatus(task) {
  if (PROGRESS_STATUSES.includes(task?.progressStatus)) return task.progressStatus;
  return task?.completed ? 'done' : 'todo';
}

function normalizeTask(task) {
  const reviewStatus = REVIEW_STATUSES.includes(task?.reviewStatus) ? task.reviewStatus : 'none';
  const progressStatus = normalizeProgressStatus(task);
  return {
    id: task.id,
    title: task.title,
    completed: progressStatus === 'done',
  let progressStatus = PROGRESS_STATUSES.includes(task?.progressStatus) ? task.progressStatus : null;
  if (!progressStatus) {
    progressStatus = task?.completed ? 'done' : 'todo';
  }
  const completed = progressStatus === 'done';
  return {
    id: task.id,
    title: task.title,
    completed,
    progressStatus,
    reviewStatus,
    progressStatus,
    createdAt: task.createdAt,
  };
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

    const tasks = await readTasks();
    const task = {
      id: crypto.randomUUID(),
      title,
      completed: false,
      progressStatus: 'todo',
      reviewStatus: 'none',
      progressStatus: 'todo',
      createdAt: new Date().toISOString(),
    };
    tasks.push(task);
    await writeTasks(tasks);
    res.status(201).json(normalizeTask(task));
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
    const current = normalizeProgressStatus(task);
    const nextStatus = current === 'done' ? 'todo' : 'done';
    task.progressStatus = nextStatus;
    task.completed = nextStatus === 'done';
    const current = normalizeTask(task);
    const nextCompleted = !current.completed;
    task.completed = nextCompleted;
    task.progressStatus = nextCompleted ? 'done' : 'todo';
    task.reviewStatus = current.reviewStatus;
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

app.patch('/api/tasks/:id/progress', async (req, res, next) => {
  try {
    const { id } = req.params;
    const status = req.body?.status;
    if (typeof status !== 'string' || !PROGRESS_STATUSES.includes(status)) {
      return res.status(400).json({ error: `Invalid progress status. Allowed values: ${PROGRESS_STATUSES.join(', ')}.` });
    }

    const tasks = await readTasks();
    const task = tasks.find((t) => t.id === id);
    if (!task) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    task.progressStatus = status;
    task.completed = status === 'done';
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

ensureDataFile()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Task manager running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize data file:', err);
    process.exit(1);
  });
