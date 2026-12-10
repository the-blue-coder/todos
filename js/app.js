(() => {
  const COLUMNS = [
    { status: 'todo', label: 'To do' },
    { status: 'doing', label: 'Doing' },
    { status: 'done', label: 'Done' },
  ];

  const board = document.getElementById('board');
  const columnTemplate = document.getElementById('column-template');
  const cardTemplate = document.getElementById('card-template');
  const toast = document.getElementById('toast');
  const columnEls = {};

  let tasks = [];
  // Saving stays off until the server answered, so a failed load can never overwrite data.json.
  let canSave = false;
  let pendingSave = Promise.resolve();

  /* ---------- State ---------- */

  function showToast(message, type = 'error') {
    toast.textContent = message;
    toast.dataset.type = type;
    toast.classList.add('is-visible');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('is-visible'), 5000);
  }

  const showError = (message) => showToast(message, 'error');

  /** Tasks kept in the browser by earlier versions, moved to data.json on first run (and left in place). */
  function readBrowserTasks() {
    try {
      return TaskStore.load(localStorage);
    } catch (err) {
      showError(`Could not read the tasks stored in the browser: ${err.message}`);
      return [];
    }
  }

  async function loadTasks() {
    try {
      const stored = await TaskApi.fetchTasks();
      tasks = stored ?? readBrowserTasks();
      canSave = true;
      if (!stored) persist();
      render();
    } catch (err) {
      showError(`Could not load your tasks: ${err.message}. Is start.cmd running? Reload once it is.`);
    }
  }

  function persist() {
    if (!canSave) {
      showError('Not saved: the local server was unreachable when the app opened. Run start.cmd and reload.');
      return;
    }
    const snapshot = tasks;
    // Chained so saves reach the server in order: the last change always wins.
    pendingSave = pendingSave
      .then(() => TaskApi.saveTasks(snapshot))
      .catch((err) => showError(`Could not save your tasks: ${err.message}`));
  }

  function commit(nextTasks, { enteringId } = {}) {
    Motion.flip(board, () => {
      tasks = nextTasks;
      render();
    });
    if (enteringId) Motion.enter(board.querySelector(`[data-id="${enteringId}"]`));
    persist();
  }

  const findTask = (id) => tasks.find((t) => t.id === id);

  function addTask(data) {
    const task = TaskStore.createTask(data);
    commit([...tasks, task], { enteringId: task.id });
  }

  async function removeTask(id) {
    const card = board.querySelector(`[data-id="${id}"]`);
    if (card) await Motion.exit(card);
    commit(TaskStore.deleteTask(tasks, id));
  }

  /* ---------- Rendering ---------- */

  function createCard(task) {
    const card = cardTemplate.content.firstElementChild.cloneNode(true);
    card.dataset.id = task.id;
    card.dataset.status = task.status;
    card.querySelector('.card__labels').replaceChildren(...TaskView.labels(task));
    card.querySelector('.card__title').textContent = task.title;

    const chips = TaskView.chips(task);
    card.querySelector('.card__chips').replaceChildren(...chips);
    card.querySelector('.card__description-icon').hidden = !task.description;
    card.querySelector('.card__meta').hidden = !chips.length && !task.description;
    return card;
  }

  function render() {
    COLUMNS.forEach(({ status }) => {
      const columnTasks = TaskStore.tasksByStatus(tasks, status);
      columnEls[status].list.replaceChildren(...columnTasks.map(createCard));
      columnEls[status].count.textContent = columnTasks.length;
    });
  }

  function buildColumn({ status, label }) {
    const column = columnTemplate.content.firstElementChild.cloneNode(true);
    column.dataset.status = status;
    column.querySelector('.column__title').textContent = label;

    const list = column.querySelector('.list');
    list.dataset.status = status;

    columnEls[status] = { list, count: column.querySelector('.column__count') };
    setupComposer(column.querySelector('.composer'), list, status);
    return column;
  }

  /* ---------- Quick add (Trello-like composer) ---------- */

  function setupComposer(composer, list, status) {
    const form = composer.querySelector('form');
    const input = form.elements.title;

    const open = () => {
      composer.classList.add('is-open');
      input.focus();
    };
    const close = () => {
      composer.classList.remove('is-open');
      form.reset();
    };

    composer.querySelector('.composer__toggle').addEventListener('click', open);
    composer.querySelector('[data-action="close"]').addEventListener('click', close);

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        form.requestSubmit();
      } else if (e.key === 'Escape') {
        close();
      }
    });

    form.addEventListener('focusout', (e) => {
      if (!form.contains(e.relatedTarget) && !input.value.trim()) close();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = input.value.trim();
      if (!title) return;
      addTask({ title, status });
      form.reset();
      input.focus();
      list.scrollTop = list.scrollHeight;
    });
  }

  /* ---------- Import / export ---------- */

  function exportTasks() {
    const blob = new Blob([TaskStore.serialize(tasks)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `todos-${new Date().toLocaleDateString('en-CA')}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async function importTasks(file) {
    try {
      const imported = TaskStore.parseTasks(await file.text());
      commit(imported);
      showToast(`${imported.length} task(s) imported`, 'success');
    } catch (err) {
      showError(`Import failed: ${err.message}`);
    }
  }

  const importInput = document.getElementById('import-input');
  document.getElementById('export-btn').addEventListener('click', exportTasks);
  document.getElementById('import-btn').addEventListener('click', () => importInput.click());
  importInput.addEventListener('change', () => {
    if (importInput.files[0]) importTasks(importInput.files[0]);
    importInput.value = '';
  });

  /* ---------- Wiring ---------- */

  const modal = TaskModal.init({
    dialog: document.getElementById('task-modal'),
    columns: COLUMNS,
    onSave: (data, id) => (id ? commit(TaskStore.updateTask(tasks, id, data)) : addTask(data)),
    onDelete: removeTask,
  });

  DragController.init({
    board,
    onDrop: ({ id, status, index }) => commit(TaskStore.moveTask(tasks, id, status, index)),
  });

  const openCard = (card) => {
    const task = card && findTask(card.dataset.id);
    if (task) modal.openEdit(task);
  };

  board.addEventListener('click', (e) => openCard(e.target.closest('.list .card')));

  board.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('.card')) openCard(e.target);
  });

  document.getElementById('new-task-btn').addEventListener('click', () => modal.openCreate());

  document.addEventListener('keydown', (e) => {
    const typing = e.target.closest('input, textarea, select');
    if (e.key.toLowerCase() === 'n' && !typing && !modal.isOpen() && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      modal.openCreate();
    }
  });

  board.append(...COLUMNS.map(buildColumn));
  render();
  loadTasks();

  // Offline support + installability (only available over http(s), not file://).
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js')
      .catch((err) => showError(`Offline mode unavailable: ${err.message}`));
  }
})();
