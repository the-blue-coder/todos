/**
 * Client for the local server's task storage (data.json).
 */
const TaskApi = (() => {
  const ENDPOINT = 'api/tasks';

  async function request(options) {
    const response = await fetch(ENDPOINT, { cache: 'no-store', ...options });
    if (!response.ok && response.status !== 404) {
      const { message } = await response.json().catch(() => ({}));
      throw new Error(message ?? `Server error ${response.status}`);
    }
    return response;
  }

  /** Returns the stored tasks, or null when nothing has been saved yet. */
  async function fetchTasks() {
    const response = await request();
    if (response.status === 404) return null;
    return TaskStore.parseTasks(await response.text());
  }

  async function saveTasks(tasks) {
    await request({
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: TaskStore.serialize(tasks),
    });
  }

  return { fetchTasks, saveTasks };
})();
