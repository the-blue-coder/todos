/**
 * Client for the local server's board storage (data.json).
 */
const BoardApi = (() => {
  const ENDPOINT = 'api/board';

  async function request(options) {
    const response = await fetch(ENDPOINT, { cache: 'no-store', ...options });
    if (!response.ok && response.status !== 404) {
      const { message } = await response.json().catch(() => ({}));
      throw new Error(message ?? `Server error ${response.status}`);
    }
    return response;
  }

  /** Returns the stored board `{ name, tasks }`, or null when nothing has been saved yet. */
  async function fetchBoard() {
    const response = await request();
    if (response.status === 404) return null;
    return TaskStore.parseBoard(await response.text());
  }

  async function saveBoard(board) {
    await request({
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: TaskStore.serializeBoard(board),
    });
  }

  return { fetchBoard, saveBoard };
})();
