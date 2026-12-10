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

const boardOf = (...ids) => ({ name: 'My board', tasks: ids.map(task) });

const putBoard = (body, contentType = 'application/json') => fetch(`${baseUrl}/api/board`, {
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
  const response = await fetch(`${baseUrl}/api/board`);
  assert.equal(response.status, 404);
});

test('PUT saves the board to the data file and GET returns it', async () => {
  const response = await putBoard(boardOf('a', 'b'));
  assert.equal(response.status, 200);

  const stored = JSON.parse(await fs.readFile(dataFile, 'utf8'));
  assert.equal(stored.name, 'My board');
  assert.deepEqual(stored.tasks.map((t) => t.id), ['a', 'b']);

  const fetched = await (await fetch(`${baseUrl}/api/board`)).json();
  assert.deepEqual(fetched, stored);
});

test('the manifest is named after the board', async () => {
  await putBoard({ name: 'Todos Nuance du Monde', tasks: [] });
  const manifest = await (await fetch(`${baseUrl}/manifest.webmanifest`)).json();
  assert.equal(manifest.name, 'Todos Nuance du Monde');
  assert.equal(manifest.short_name, 'Todos Nuance du Monde');
  assert.ok(manifest.icons.length);
});

test('PUT keeps the previous version as a backup', async () => {
  await putBoard(boardOf('first'));
  await putBoard(boardOf('second'));

  const backup = JSON.parse(await fs.readFile(dataFile.replace(/\.json$/, '.backup.json'), 'utf8'));
  assert.deepEqual(backup.tasks.map((t) => t.id), ['first']);
});

test('PUT rejects invalid data and leaves the file untouched', async () => {
  await putBoard(boardOf('kept'));

  const tooLongName = JSON.stringify({ name: 'x'.repeat(101), tasks: [] });
  for (const body of ['not json', '{"a":1}', '{"tasks":[{"id":"x"}]}', tooLongName]) {
    const response = await putBoard(body);
    assert.equal(response.status, 400);
    assert.ok((await response.json()).message);
  }

  const stored = JSON.parse(await fs.readFile(dataFile, 'utf8'));
  assert.deepEqual(stored.tasks.map((t) => t.id), ['kept']);
});

test('PUT requires a JSON content type', async () => {
  const response = await putBoard(boardOf('a'), 'text/plain');
  assert.equal(response.status, 415);
});

test('requests addressed to another host are refused', async () => {
  const { request } = require('node:http');
  const status = await new Promise((resolve, reject) => {
    request(`${baseUrl}/api/board`, { headers: { Host: 'evil.example:80' } }, (res) => resolve(res.statusCode))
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
