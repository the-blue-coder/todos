# The 25 minutes todo app

A simple, local, Trello-like kanban todo list — built in about 25 minutes of AI-assisted development.

No framework, no build step, no database, no account. Plain HTML, CSS and JavaScript; your tasks live in your browser.

![Screenshot](docs/screenshot.png)

## Features

- **Three columns** — To do, Doing, Done
- **Trello-like drag & drop** — cards lift and tilt, siblings slide out of the way, the card glides into place
- **Quick add** at the bottom of each column (Enter to add, Esc to close), or press <kbd>N</kbd> for the full form
- **Inline editing** in a modal — click any field to edit it, changes are saved automatically
- **Priorities**, **color labels** and **due dates** (overdue / due today highlighting)
- **Delete** with a two-step confirmation
- **Export / import** your tasks as JSON (backup or move to another browser)
- **Installable** as a Chrome app, works **offline**

## Getting started

Requires [Node.js](https://nodejs.org/) 20.6+ (only to serve the files — no dependencies to install).

```bash
node --env-file=.env server.js
```

Then open http://localhost:5757. On Windows, you can simply double-click `start.cmd`.

> You can also open `index.html` directly, but Chrome can only install the app when it is served over `http://localhost`.

### Install as an app

1. Open http://localhost:5757 in Chrome
2. Click the install icon in the address bar (or ⋮ → *Cast, save and share* → *Install page as app*)

Once installed, the app is cached by a service worker: it keeps working after a reboot, even when the server is not running. Start the server again only to pick up new versions.

## Data

Tasks are stored in the browser's `localStorage`, per origin. Clearing site data in Chrome deletes them — use **Export** regularly to keep a backup.

## Configuration

| Variable | Description            | Default |
|----------|------------------------|---------|
| `PORT`   | Port of the local server | `5757`  |

Override values locally in `.env.local` (gitignored).

## Tests

```bash
node --test tests/
```

## Project structure

```
index.html            Markup and templates
css/styles.css        Styles
js/store.js           Pure task logic + persistence (unit tested)
js/task-view.js       Shared display helpers (labels, chips)
js/motion.js          FLIP / enter / exit animations
js/drag.js            Pointer-based drag & drop
js/modal.js           Create / edit / delete modal
js/app.js             Wiring, rendering, import / export
sw.js                 Service worker (offline support)
server.js             Zero-dependency static server
```
