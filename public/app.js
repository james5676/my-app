(() => {
  const taskForm = document.getElementById('task-form');
  const titleInput = document.getElementById('task-title');
  const taskList = document.getElementById('task-list');
  const errorMessage = document.getElementById('error-message');
  const emptyState = document.getElementById('empty-state');
  const taskCount = document.getElementById('task-count');
  const boardSummary = document.getElementById('board-summary');
  const progressBar = document.getElementById('progress-bar');
  const boardCounts = {
    todo: document.getElementById('count-todo'),
    in_progress: document.getElementById('count-in_progress'),
    done: document.getElementById('count-done'),
  };
  const boardLists = {
    todo: document.getElementById('board-todo'),
    in_progress: document.getElementById('board-in_progress'),
    done: document.getElementById('board-done'),
  };

  const PROGRESS_STATUSES = ['todo', 'in_progress', 'done'];
  let tasks = [];

  function setError(message = '') {
    errorMessage.textContent = message;
  }

  function updateTaskCount() {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.completed).length;
    taskCount.textContent = total === 1 ? `1 task (${completed} done)` : `${total} tasks (${completed} done)`;
  }

  function reviewLabel(status) {
    switch (status) {
      case 'pending':
        return 'Pending review';
      case 'approved':
        return 'Approved';
      case 'rejected':
        return 'Rejected';
      case 'none':
      default:
        return 'No review';
    }
  }

  function progressLabel(status) {
    switch (status) {
      case 'in_progress':
        return 'In progress';
      case 'done':
        return 'Done';
      case 'todo':
      default:
        return 'To do';
    }
  }

  function normalizeProgressStatus(task) {
    if (task && PROGRESS_STATUSES.includes(task.progressStatus)) return task.progressStatus;
    return task && task.completed ? 'done' : 'todo';
  }

  function normalizeTask(task) {
    const progressStatus = normalizeProgressStatus(task);
    return {
      ...task,
      completed: progressStatus === 'done',
      progressStatus,
      reviewStatus: task && task.reviewStatus ? task.reviewStatus : 'none',
    };
  }

  function renderBoard(items) {
    const groups = { todo: [], in_progress: [], done: [] };
    items.forEach((task) => {
      const status = normalizeProgressStatus(task);
      groups[status].push(task);
    });

    const total = items.length;
    const doneCount = groups.done.length;
    const percent = total === 0 ? 0 : Math.round((doneCount / total) * 100);
    boardSummary.textContent = `${percent}% complete (${doneCount} of ${total} done)`;
    progressBar.style.width = `${percent}%`;
    progressBar.parentElement.setAttribute('aria-label', `Task completion ${percent} percent`);

    PROGRESS_STATUSES.forEach((status) => {
      boardCounts[status].textContent = String(groups[status].length);
      const list = boardLists[status];
      list.innerHTML = '';
      if (groups[status].length === 0) {
        const empty = document.createElement('li');
        empty.className = 'board-empty';
        empty.textContent = 'No tasks';
        list.appendChild(empty);
        return;
      }
      groups[status].forEach((task) => {
        const li = document.createElement('li');
        li.className = `board-item board-item-${status}`;
        li.textContent = task.title;
        li.title = task.title;
        list.appendChild(li);
      });
    });
  }

  function renderTasks(nextTasks) {
    tasks = Array.isArray(nextTasks) ? nextTasks.map(normalizeTask) : [];
    taskList.innerHTML = '';

    tasks.forEach((task) => {
      const reviewStatus = task.reviewStatus || 'none';
      const progressStatus = normalizeProgressStatus(task);
      const item = document.createElement('li');
      item.className = `task-item${task.completed ? ' is-completed' : ''}`;
      item.dataset.id = task.id;

      const main = document.createElement('div');
      main.className = 'task-main';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'task-checkbox';
      checkbox.checked = Boolean(task.completed);
      checkbox.dataset.action = 'toggle';
      checkbox.setAttribute('aria-label', `Mark "${task.title}" as ${task.completed ? 'incomplete' : 'complete'}`);

      const title = document.createElement('span');
      title.className = 'task-title';
      title.textContent = task.title;

      const progressBadge = document.createElement('span');
      progressBadge.className = `progress-badge progress-${progressStatus}`;
      progressBadge.textContent = progressLabel(progressStatus);
      progressBadge.setAttribute('aria-label', `Progress: ${progressLabel(progressStatus)}`);

      const badge = document.createElement('span');
      badge.className = `review-badge review-${reviewStatus}`;
      badge.textContent = reviewLabel(reviewStatus);
      badge.setAttribute('aria-label', `Review status: ${reviewLabel(reviewStatus)}`);

      main.appendChild(checkbox);
      main.appendChild(title);
      main.appendChild(progressBadge);
      main.appendChild(badge);

      const actions = document.createElement('div');
      actions.className = 'task-actions';

      const progressWrap = document.createElement('label');
      progressWrap.className = 'progress-select-wrap';
      progressWrap.textContent = 'Status';
      const progressSelect = document.createElement('select');
      progressSelect.className = 'progress-select';
      progressSelect.dataset.action = 'progress';
      progressSelect.setAttribute('aria-label', `Set progress for "${task.title}"`);
      [
        { value: 'todo', label: 'To do' },
        { value: 'in_progress', label: 'In progress' },
        { value: 'done', label: 'Done' },
      ].forEach((opt) => {
        const option = document.createElement('option');
        option.value = opt.value;
        option.textContent = opt.label;
        option.selected = opt.value === progressStatus;
        progressSelect.appendChild(option);
      });
      progressWrap.appendChild(progressSelect);
      actions.appendChild(progressWrap);

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'btn btn-secondary';
      toggleBtn.dataset.action = 'toggle';
      toggleBtn.textContent = task.completed ? 'Mark undone' : 'Mark done';

      const reviewButtons = [];
      if (reviewStatus === 'none' || reviewStatus === 'rejected') {
        reviewButtons.push({ label: 'Request review', status: 'pending', className: 'btn btn-secondary btn-review' });
      } else if (reviewStatus === 'pending') {
        reviewButtons.push({ label: 'Approve', status: 'approved', className: 'btn btn-secondary btn-approve' });
        reviewButtons.push({ label: 'Reject', status: 'rejected', className: 'btn btn-secondary btn-reject' });
      } else if (reviewStatus === 'approved') {
        reviewButtons.push({ label: 'Reopen review', status: 'pending', className: 'btn btn-secondary btn-review' });
      }

      reviewButtons.forEach((config) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = config.className;
        btn.dataset.action = 'review';
        btn.dataset.reviewStatus = config.status;
        btn.textContent = config.label;
        actions.appendChild(btn);
      });

      actions.appendChild(toggleBtn);

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn-danger';
      deleteBtn.dataset.action = 'delete';
      deleteBtn.textContent = 'Delete';

      actions.appendChild(deleteBtn);

      item.appendChild(main);
      item.appendChild(actions);
      taskList.appendChild(item);
    });

    emptyState.hidden = tasks.length > 0;
    updateTaskCount();
    renderBoard(tasks);
  }

  async function api(path, options = {}) {
    let response;
    try {
      response = await fetch(path, {
        headers: {
          'Content-Type': 'application/json',
          ...(options.headers || {}),
        },
        ...options,
      });
    } catch (err) {
      throw new Error('Could not connect to the server. Please try again.');
    }

    if (response.status === 204) {
      return null;
    }

    let data = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await response.json();
    } else {
      const text = await response.text();
      data = text ? { error: text } : null;
    }

    if (!response.ok) {
      const message = data && typeof data.error === 'string' && data.error.trim()
        ? data.error
        : `Request failed (${response.status}).`;
      throw new Error(message);
    }

    return data;
  }

  async function loadTasks() {
    setError('');
    try {
      const data = await api('/api/tasks');
      renderTasks(data);
    } catch (err) {
      setError(err.message || 'Failed to load tasks.');
    }
  }

  async function handleCreateTask(event) {
    event.preventDefault();
    setError('');

    const title = titleInput.value.trim();
    if (!title) {
      setError('Please enter a task title.');
      titleInput.focus();
      return;
    }

    const submitButton = taskForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    try {
      await api('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({ title }),
      });
      titleInput.value = '';
      await loadTasks();
      titleInput.focus();
    } catch (err) {
      setError(err.message || 'Failed to add task.');
    } finally {
      submitButton.disabled = false;
    }
  }

  async function handleListClick(event) {
    const actionEl = event.target.closest('[data-action]');
    if (!actionEl) return;
    // Checkbox toggle is handled by the change event to avoid double requests.
    if (actionEl.matches('input.task-checkbox[data-action="toggle"]')) return;

    const item = actionEl.closest('.task-item');
    if (!item) return;

    const { id } = item.dataset;
    const action = actionEl.dataset.action;
    if (!id) return;

    setError('');
    try {
      if (action === 'toggle') {
        await api(`/api/tasks/${encodeURIComponent(id)}/toggle`, { method: 'PATCH' });
        await loadTasks();
      } else if (action === 'review') {
        const status = actionEl.dataset.reviewStatus;
        await api(`/api/tasks/${encodeURIComponent(id)}/review`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        });
        await loadTasks();
      } else if (action === 'delete') {
        await api(`/api/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
        await loadTasks();
      }
    } catch (err) {
      setError(err.message || 'Action failed.');
      // Re-sync list so UI reflects persisted state after a failed action
      await loadTasks().catch(() => {});
    }
  }

  taskForm.addEventListener('submit', handleCreateTask);
  taskList.addEventListener('click', handleListClick);
  taskList.addEventListener('change', (event) => {
    const select = event.target.closest('select[data-action="progress"]');
    if (select) {
      const item = select.closest('.task-item');
      if (!item) return;
      (async () => {
        setError('');
        try {
          await api(`/api/tasks/${encodeURIComponent(item.dataset.id)}/progress`, {
            method: 'PATCH',
            body: JSON.stringify({ status: select.value }),
          });
          await loadTasks();
        } catch (err) {
          setError(err.message || 'Failed to update task progress.');
          await loadTasks().catch(() => {});
        }
      })();
      return;
    }

    const checkbox = event.target.closest('.task-checkbox[data-action="toggle"]');
    if (!checkbox) return;
    // Reuse click handler logic by dispatching through a synthetic path
    const item = checkbox.closest('.task-item');
    if (!item) return;
    // Prevent double-trigger confusion by handling directly
    (async () => {
      setError('');
      try {
        await api(`/api/tasks/${encodeURIComponent(item.dataset.id)}/toggle`, { method: 'PATCH' });
        await loadTasks();
      } catch (err) {
        setError(err.message || 'Failed to update task.');
        // Re-sync UI if request failed
        await loadTasks().catch(() => {});
      }
    })();
  });

  loadTasks();
})();
