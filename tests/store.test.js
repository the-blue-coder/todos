const { test } = require('node:test');
const assert = require('node:assert/strict');
const TaskStore = require('../js/store.js');

const task = (id, status) => ({
  id, title: id, description: '', status, priority: 'none', labels: [], dueDate: '', createdAt: 0, updatedAt: 0,
});
const ids = (tasks, status) => TaskStore.tasksByStatus(tasks, status).map((t) => t.id);

const board = () => [task('a', 'todo'), task('b', 'todo'), task('c', 'doing'), task('d', 'todo')];

test('createTask trims fields and defaults to todo', () => {
  const created = TaskStore.createTask({ title: '  Buy milk ', description: ' 2L ' });
  assert.equal(created.title, 'Buy milk');
  assert.equal(created.description, '2L');
  assert.equal(created.status, 'todo');
  assert.equal(created.priority, 'none');
  assert.deepEqual(created.labels, []);
  assert.equal(created.dueDate, '');
  assert.ok(created.id);
});

test('createTask keeps priority, labels and due date', () => {
  const created = TaskStore.createTask({ title: 'X', priority: 'high', labels: ['red'], dueDate: '2026-12-24' });
  assert.equal(created.priority, 'high');
  assert.deepEqual(created.labels, ['red']);
  assert.equal(created.dueDate, '2026-12-24');
});

test('moveTask reorders within the same column', () => {
  const moved = TaskStore.moveTask(board(), 'd', 'todo', 0);
  assert.deepEqual(ids(moved, 'todo'), ['d', 'a', 'b']);
});

test('moveTask moves to another column at the given index', () => {
  const moved = TaskStore.moveTask(board(), 'b', 'doing', 0);
  assert.deepEqual(ids(moved, 'todo'), ['a', 'd']);
  assert.deepEqual(ids(moved, 'doing'), ['b', 'c']);
  assert.equal(moved.find((t) => t.id === 'b').status, 'doing');
});

test('moveTask appends when index is past the end or column is empty', () => {
  assert.deepEqual(ids(TaskStore.moveTask(board(), 'a', 'doing', 99), 'doing'), ['c', 'a']);
  assert.deepEqual(ids(TaskStore.moveTask(board(), 'a', 'done', 0), 'done'), ['a']);
});

test('moveTask ignores unknown ids', () => {
  const tasks = board();
  assert.equal(TaskStore.moveTask(tasks, 'zzz', 'done', 0), tasks);
});

test('updateTask edits fields and sends status changes to the bottom of the new column', () => {
  const updated = TaskStore.updateTask(board(), 'a', { title: ' New ', description: 'x', status: 'doing' });
  const a = updated.find((t) => t.id === 'a');
  assert.equal(a.title, 'New');
  assert.equal(a.description, 'x');
  assert.deepEqual(ids(updated, 'doing'), ['c', 'a']);
});

test('updateTask keeps position when status is unchanged', () => {
  const updated = TaskStore.updateTask(board(), 'b', { title: 'B', status: 'todo' });
  assert.deepEqual(ids(updated, 'todo'), ['a', 'b', 'd']);
});

test('updateTask updates priority, labels and due date', () => {
  const updated = TaskStore.updateTask(board(), 'a', { priority: 'low', labels: ['blue', 'green'], dueDate: '2027-01-01' });
  const a = updated.find((t) => t.id === 'a');
  assert.equal(a.priority, 'low');
  assert.deepEqual(a.labels, ['blue', 'green']);
  assert.equal(a.dueDate, '2027-01-01');
  assert.equal(a.title, 'a');
});

test('parseTasks fills defaults for older tasks', () => {
  const legacy = [{ id: 'x', title: 'Old', status: 'doing', createdAt: 1, updatedAt: 1 }];
  const [parsed] = TaskStore.parseTasks(JSON.stringify(legacy));
  assert.equal(parsed.priority, 'none');
  assert.deepEqual(parsed.labels, []);
  assert.equal(parsed.status, 'doing');
});

test('parseBoard round-trips with serializeBoard and trims the name', () => {
  const parsed = TaskStore.parseBoard(JSON.stringify({ name: '  Todos Nuance du Monde ', tasks: board() }));
  assert.equal(parsed.name, 'Todos Nuance du Monde');
  assert.deepEqual(parsed.tasks, board());
  assert.deepEqual(TaskStore.parseBoard(TaskStore.serializeBoard(parsed)), parsed);
});

test('parseBoard reads a bare task array with the default name', () => {
  const parsed = TaskStore.parseBoard(JSON.stringify(board()));
  assert.equal(parsed.name, TaskStore.DEFAULT_BOARD_NAME);
  assert.deepEqual(parsed.tasks, board());
});

test('parseBoard falls back to the default name and rejects invalid boards', () => {
  assert.equal(TaskStore.parseBoard('{"name":"  ","tasks":[]}').name, TaskStore.DEFAULT_BOARD_NAME);
  assert.equal(TaskStore.parseBoard('{"tasks":[]}').name, TaskStore.DEFAULT_BOARD_NAME);
  assert.throws(() => TaskStore.parseBoard('{"name":"x"}'), /not a board/);
  assert.throws(() => TaskStore.parseBoard('null'), /not a board/);
  assert.throws(() => TaskStore.parseBoard('{"tasks":[{"id":"x"}]}'), /Task #1 is invalid/);
});

test('normalizeBoardName rejects names that are too long', () => {
  const longName = 'x'.repeat(TaskStore.MAX_BOARD_NAME_LENGTH + 1);
  assert.equal(TaskStore.normalizeBoardName('x'.repeat(TaskStore.MAX_BOARD_NAME_LENGTH)).length, TaskStore.MAX_BOARD_NAME_LENGTH);
  assert.throws(() => TaskStore.normalizeBoardName(longName), /at most/);
});

test('parseTasks rejects invalid data', () => {
  assert.throws(() => TaskStore.parseTasks('not json'));
  assert.throws(() => TaskStore.parseTasks('{"a":1}'), /not a task list/);
  assert.throws(() => TaskStore.parseTasks('[{"id":"x"}]'), /Task #1 is invalid/);
  assert.throws(() => TaskStore.parseTasks('[{"id":"x","title":"t","status":"nope"}]'), /invalid/);
});

test('deleteTask removes the task', () => {
  assert.deepEqual(TaskStore.deleteTask(board(), 'c').map((t) => t.id), ['a', 'b', 'd']);
});

test('load reads browser storage and rejects corrupted data', () => {
  const memory = new Map();
  const storage = { getItem: (k) => memory.get(k) ?? null };

  assert.deepEqual(TaskStore.load(storage), []);
  memory.set('todos.board.v1', JSON.stringify(board()));
  assert.deepEqual(TaskStore.load(storage), board());

  memory.set('todos.board.v1', '{"not":"a list"}');
  assert.throws(() => TaskStore.load(storage));
});
