/**
 * Display helpers shared by the cards and the modal: labels, priority and due date chips.
 */
const TaskView = (() => {
  const PRIORITIES = [
    { value: 'none', label: 'None' },
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
  ];

  const LABELS = ['green', 'yellow', 'orange', 'red', 'purple', 'blue'];

  const dateTimeFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const dueFormatter = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

  const formatDate = (timestamp) => dateTimeFormatter.format(timestamp);

  /** "YYYY-MM-DD" in local time, comparable as a string. */
  const toDayKey = (date) => date.toLocaleDateString('en-CA');

  function formatDue(dayKey) {
    const [year, month, day] = dayKey.split('-').map(Number);
    return dueFormatter.format(new Date(year, month - 1, day));
  }

  function dueState({ dueDate, status }) {
    if (status === 'done') return 'done';
    const today = toDayKey(new Date());
    if (dueDate < today) return 'overdue';
    return dueDate === today ? 'today' : 'upcoming';
  }

  function element(tag, className, text = '') {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  }

  function labels(task) {
    return task.labels.map((color) => {
      const label = element('span', 'label');
      label.dataset.label = color;
      return label;
    });
  }

  function chips(task) {
    const result = [];

    if (task.priority !== 'none') {
      const { label } = PRIORITIES.find((p) => p.value === task.priority) ?? { label: task.priority };
      const chip = element('span', 'chip chip--priority', label);
      chip.dataset.priority = task.priority;
      chip.title = 'Priority';
      result.push(chip);
    }

    if (task.dueDate) {
      const chip = element('span', 'chip chip--due', `📅 ${formatDue(task.dueDate)}`);
      chip.dataset.due = dueState(task);
      chip.title = 'Due date';
      result.push(chip);
    }

    return result;
  }

  return { PRIORITIES, LABELS, formatDate, labels, chips };
})();
