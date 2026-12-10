/**
 * Pure task-list logic + localStorage persistence.
 * Every mutation returns a new array; the order of the array is the display order.
 */
const TaskStore = (() => {
  const STORAGE_KEY = 'todos.board.v1';
  const STATUSES = ['todo', 'doing', 'done'];
  const DEFAULT_BOARD_NAME = 'Todos';
  const MAX_BOARD_NAME_LENGTH = 100;

  const DEFAULTS = {
    description: '',
    status: 'todo',
    priority: 'none',
    labels: [],
    dueDate: '',
  };

  const generateId = () =>
    Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  /** Trims the free-text fields that are present, leaves everything else untouched. */
  const trimText = ({ title, description, ...rest }) => ({
    ...rest,
    ...(title !== undefined && { title: title.trim() }),
    ...(description !== undefined && { description: description.trim() }),
  });

  function createTask(data) {
    const now = Date.now();
    return { ...DEFAULTS, ...trimText(data), id: generateId(), createdAt: now, updatedAt: now };
  }

  function tasksByStatus(tasks, status) {
    return tasks.filter((task) => task.status === status);
  }

  /** Moves a task to `status` at position `index` within that column. */
  function moveTask(tasks, id, status, index) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return tasks;

    const rest = tasks.filter((t) => t.id !== id);
    const column = tasksByStatus(rest, status);
    const anchor = column[Math.max(0, index)];
    const insertAt = anchor ? rest.indexOf(anchor) : rest.length;
    const moved = task.status === status ? task : { ...task, status, updatedAt: Date.now() };

    return [...rest.slice(0, insertAt), moved, ...rest.slice(insertAt)];
  }

  /** Updates fields; a status change sends the task to the bottom of its new column. */
  function updateTask(tasks, id, { status, ...fields }) {
    const current = tasks.find((t) => t.id === id);
    if (!current) return tasks;

    const positioned = status && status !== current.status
      ? moveTask(tasks, id, status, Infinity)
      : tasks;

    return positioned.map((t) => (t.id === id
      ? { ...t, ...trimText(fields), updatedAt: Date.now() }
      : t));
  }

  function deleteTask(tasks, id) {
    return tasks.filter((t) => t.id !== id);
  }

  /** Fills missing fields (older data) and rejects anything that is not a valid task. */
  function normalizeTask(raw, position) {
    const valid = raw
      && typeof raw.id === 'string'
      && typeof raw.title === 'string'
      && STATUSES.includes(raw.status ?? DEFAULTS.status);
    if (!valid) throw new Error(`Task #${position + 1} is invalid`);

    const now = Date.now();
    return { ...DEFAULTS, createdAt: now, updatedAt: now, ...raw };
  }

  /** Parses a JSON task list (storage or imported file). Throws on invalid data. */
  function parseTasks(json) {
    const data = JSON.parse(json);
    if (!Array.isArray(data)) throw new Error('Data is not a task list');
    return data.map(normalizeTask);
  }

  /** Trimmed board name, or the default one when empty. Throws when too long. */
  function normalizeBoardName(name) {
    const trimmed = typeof name === 'string' ? name.trim() : '';
    if (trimmed.length > MAX_BOARD_NAME_LENGTH) {
      throw new Error(`Board name must be at most ${MAX_BOARD_NAME_LENGTH} characters`);
    }
    return trimmed || DEFAULT_BOARD_NAME;
  }

  /**
   * Parses a board `{ name, tasks }` (data.json or imported file). Throws on invalid data.
   * A bare task array (data saved before boards had a name) gets the default name.
   */
  function parseBoard(json) {
    const data = JSON.parse(json);
    if (Array.isArray(data)) return { name: DEFAULT_BOARD_NAME, tasks: data.map(normalizeTask) };
    if (!data || !Array.isArray(data.tasks)) throw new Error('Data is not a board');
    return { name: normalizeBoardName(data.name), tasks: data.tasks.map(normalizeTask) };
  }

  function serializeBoard({ name, tasks }) {
    return JSON.stringify({ name, tasks }, null, 2);
  }

  /** Reads tasks left in browser storage by versions before data.json. */
  function load(storage) {
    const raw = storage.getItem(STORAGE_KEY);
    return raw ? parseTasks(raw) : [];
  }

  return {
    DEFAULT_BOARD_NAME, MAX_BOARD_NAME_LENGTH,
    createTask, tasksByStatus, moveTask, updateTask, deleteTask,
    parseTasks, normalizeBoardName, parseBoard, serializeBoard, load,
  };
})();

if (typeof module !== 'undefined') module.exports = TaskStore;
