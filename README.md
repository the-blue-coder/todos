# The 45 minutes todo app

A simple, local, Trello-like kanban todo list, built in about 45 minutes of AI-assisted development.

No framework, no build step, no database server, no account. Plain HTML, CSS and JavaScript, plus a tiny zero-dependency Node server that saves your board to a JSON file on your disk.

![Screenshot](docs/screenshot.png)

## Features

- **Renameable board**: click the title to rename it (e.g. one installation per project)
- **Three columns**: To do, Doing, Done
- **Trello-like drag & drop**: cards lift and tilt, siblings slide out of the way, the card glides into place
- **Quick add** at the bottom of each column (Enter to add, Esc to close), or press <kbd>N</kbd> for the full form
- **Inline editing** in a modal: click any field to edit it, changes are saved automatically
- **Priorities**, **color labels** and **due dates** (overdue / due today highlighting)
- **Delete** with a two-step confirmation
- **Export / import** your tasks as JSON (backup or move to another browser)
- **Board saved to `data.json`** on your disk, with the previous version kept in `data.backup.json`
- **Installable** as a Chrome app

## Getting started

Requires [Node.js](https://nodejs.org/) 20.6+. There are no dependencies to install.

```bash
node --env-file=.env server.js
```

Then open http://localhost:5757. On Windows, you can simply double-click `start.cmd`.

The server must be running for the app to load and save tasks.

### Start automatically with Windows

`start-hidden.vbs` starts the server in the background, without a console window. To run it at login, put a shortcut to it in your Startup folder (`Win + R` → `shell:startup`).

### Install as an app

1. Open http://localhost:5757 in Chrome
2. Click the install icon in the address bar (or ⋮ → *Cast, save and share* → *Install page as app*)

The installed app takes the board's name, so each installation can have its own (rename the board before installing, or reinstall to pick up a new name).

The app always loads the latest files from the server, so changes to the code show up on the next reload.

## Data

The board (its name and its tasks) is saved to `data.json` (gitignored) in the app folder, through `GET` / `PUT /api/board`:

```json
{
  "name": "Todos Nuance du Monde",
  "tasks": [{ "id": "...", "title": "...", "status": "todo", "priority": "high", "labels": ["red"], "dueDate": "2026-12-24" }]
}
```

Every save is validated, written atomically, and the previous version is kept in `data.backup.json`. Clearing Chrome's data does not touch them.

Tasks created by older versions (stored in the browser's `localStorage`) are copied to `data.json` automatically on first run.

**Export** / **Import** download or restore the whole board (name and tasks) as JSON. Older exports (a bare task list) can still be imported.

## Using it for several projects

Each copy of the folder is an independent installation with its own board, `data.json` and installed app:

1. Copy the whole folder (without `data.json` and `data.backup.json`, so the new board starts empty)
2. In the copy's `.env`, set a `PORT` that no other copy uses (e.g. `5758`)
3. Start it (`start.cmd`) and open `http://localhost:<PORT>`
4. Click the title to name the board, then install it from Chrome
5. To start it with Windows, add a shortcut to the copy's `start-hidden.vbs` in your Startup folder

## Configuration

| Variable | Description            | Default |
|----------|------------------------|---------|
| `PORT`   | Port of the local server | `5757`  |
| `DATA_FILE` | File the tasks are saved to, relative to the app folder | `data.json` |


## Tests

```bash
node --test tests/
```

## Project structure

```
index.html            Markup and templates
css/styles.css        Styles
js/store.js           Pure task logic + validation (unit tested)
js/api.js             Client for the server's board storage
js/task-view.js       Shared display helpers (labels, chips)
js/motion.js          FLIP / enter / exit animations
js/drag.js            Pointer-based drag & drop
js/modal.js           Create / edit / delete modal
js/app.js             Wiring, rendering, import / export
sw.js                 Service worker (offline support)
server.js             Zero-dependency server: static files, board storage, manifest (unit tested)
start-hidden.vbs      Starts the server in the background (Windows startup)
```
