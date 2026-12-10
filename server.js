/**
 * Zero-dependency local server: serves the app and stores the board in a JSON file.
 * Run with: node --env-file=.env server.js
 *
 *   GET /api/board  -> the stored board { name, tasks } (404 until the first save)
 *   PUT /api/board  -> replaces the board (validated, written atomically, previous version kept as backup)
 *   GET /manifest.webmanifest -> the app manifest, named after the board
 */
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const TaskStore = require('./js/store.js');

const API_PATH = '/api/board';
const MANIFEST_PATH = '/manifest.webmanifest';
const MAX_BODY_BYTES = 5 * 1024 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new HttpError(413, 'Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function createDataFile(dataFile) {
  const backupFile = dataFile.replace(/\.json$/, '.backup.json');
  const tempFile = `${dataFile}.tmp`;

  async function read() {
    try {
      return await fs.readFile(dataFile, 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') return null;
      throw err;
    }
  }

  /** Writes to a temp file first, so a crash mid-write never corrupts the data file. */
  async function write(json) {
    await fs.writeFile(tempFile, json);
    await fs.copyFile(dataFile, backupFile).catch((err) => {
      if (err.code !== 'ENOENT') throw err;
    });
    await fs.rename(tempFile, dataFile);
  }

  return { read, write };
}

function createServer({ root, dataFile }) {
  const boardFile = createDataFile(dataFile);

  async function handleApi(req, res) {
    if (req.method === 'GET') {
      const json = await boardFile.read();
      if (json === null) throw new HttpError(404, 'No board saved yet');
      sendJson(res, 200, json);
      return;
    }

    if (req.method === 'PUT') {
      // Requiring JSON forces a CORS preflight, so other websites cannot write here.
      if (!req.headers['content-type']?.startsWith('application/json')) {
        throw new HttpError(415, 'Expected application/json');
      }
      let board;
      try {
        board = TaskStore.parseBoard(await readBody(req));
      } catch (err) {
        throw err instanceof HttpError ? err : new HttpError(400, err.message);
      }
      await boardFile.write(TaskStore.serializeBoard(board));
      sendJson(res, 200, { saved: board.tasks.length });
      return;
    }

    throw new HttpError(405, 'Method not allowed');
  }

  /** Installed apps take their name from the manifest, so it follows the board name. */
  async function serveManifest(res) {
    const manifest = JSON.parse(await fs.readFile(path.join(root, 'manifest.webmanifest'), 'utf8'));
    const json = await boardFile.read();
    if (json !== null) {
      try {
        const { name } = TaskStore.parseBoard(json);
        Object.assign(manifest, { name, short_name: name });
      } catch (err) {
        console.error(`Manifest keeps its default name: ${err.message}`);
      }
    }
    res.writeHead(200, { 'Content-Type': MIME_TYPES['.webmanifest'], 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify(manifest));
  }

  async function serveFile(urlPath, res) {
    const filePath = path.join(root, urlPath === '/' ? 'index.html' : urlPath);
    const isHidden = path.basename(filePath).startsWith('.');
    if (!filePath.startsWith(root + path.sep) || isHidden || filePath === dataFile) {
      throw new HttpError(404, 'Not found');
    }

    const content = await fs.readFile(filePath).catch(() => {
      throw new HttpError(404, 'Not found');
    });
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[path.extname(filePath)] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(content);
  }

  const server = http.createServer(async (req, res) => {
    try {
      // Blocks DNS-rebinding: only requests addressed to this machine are served.
      const { port } = server.address();
      if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(req.headers.host)) {
        throw new HttpError(403, 'Forbidden host');
      }

      const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      if (urlPath === API_PATH) await handleApi(req, res);
      else if (urlPath === MANIFEST_PATH) await serveManifest(res);
      else await serveFile(urlPath, res);
    } catch (err) {
      if (!(err instanceof HttpError)) console.error(err);
      sendJson(res, err.status ?? 500, { message: err.status ? err.message : 'Internal server error' });
    }
  });

  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT);
  if (!port || !process.env.DATA_FILE) {
    console.error('PORT or DATA_FILE is missing: run with `node --env-file=.env server.js`');
    process.exit(1);
  }

  createServer({ root: __dirname, dataFile: path.resolve(__dirname, process.env.DATA_FILE) })
    .listen(port, '127.0.0.1', () => console.log(`Todos running at http://localhost:${port}`));
}

module.exports = { createServer };
