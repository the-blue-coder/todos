const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('../server.js');

let server;
let baseUrl;
let dataFile;

const task = (id) => ({
  id, title: id, description: '', status: 'todo', priority: 'none', labels: [], dueDate: '', createdAt: 1, updatedAt: 1,
});

const putTasks = (body, contentType = 'application/json') => fetch(`${baseUrl}/api/tasks`, {
  method: 'PUT',
  headers: { 'Content-Type': contentType },
  body: typeof body === 'string' ? body : JSON.stringify(body),
});

before(async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'todos-'));
  dataFile = path.join(dir, 'data.json');
  server = createServer({ root: path.resolve(__dirname, '..'), dataFile });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

test('GET returns 404 before anything is saved', async () => {
  const response = await fetch(`${baseUrl}/api/tasks`);
  assert.equal(response.status, 404);
});

test('PUT saves the tasks to the data file and GET returns them', async () => {
  const response = await putTasks([task('a'), task('b')]);
  assert.equal(response.status, 200);

  const stored = JSON.parse(await fs.readFile(dataFile, 'utf8'));
  assert.deepEqual(stored.map((t) => t.id), ['a', 'b']);

  const fetched = await (await fetch(`${baseUrl}/api/tasks`)).json();
  assert.deepEqual(fetched, stored);
});

test('PUT keeps the previous version as a backup', async () => {
  await putTasks([task('first')]);
  await putTasks([task('second')]);

  const backup = JSON.parse(await fs.readFile(dataFile.replace(/\.json$/, '.backup.json'), 'utf8'));
  assert.deepEqual(backup.map((t) => t.id), ['first']);
});

test('PUT rejects invalid data and leaves the file untouched', async () => {
  await putTasks([task('kept')]);

  for (const body of ['not json', '{"a":1}', '[{"id":"x"}]']) {
    const response = await putTasks(body);
    assert.equal(response.status, 400);
    assert.ok((await response.json()).message);
  }

  const stored = JSON.parse(await fs.readFile(dataFile, 'utf8'));
  assert.deepEqual(stored.map((t) => t.id), ['kept']);
});

test('PUT requires a JSON content type', async () => {
  const response = await putTasks([task('a')], 'text/plain');
  assert.equal(response.status, 415);
});

test('requests addressed to another host are refused', async () => {
  const { request } = require('node:http');
  const status = await new Promise((resolve, reject) => {
    request(`${baseUrl}/api/tasks`, { headers: { Host: 'evil.example:80' } }, (res) => resolve(res.statusCode))
      .on('error', reject)
      .end();
  });
  assert.equal(status, 403);
});

test('static files are served but the data file and dotfiles are not', async () => {
  assert.equal((await fetch(`${baseUrl}/`)).status, 200);
  assert.equal((await fetch(`${baseUrl}/js/app.js`)).status, 200);
  assert.equal((await fetch(`${baseUrl}/.env`)).status, 404);
});
