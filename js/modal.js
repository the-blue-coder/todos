/**
 * Single <dialog> to create, edit and delete a task.
 * Existing tasks are edited in place: every field looks like plain text,
 * becomes editable on click, and changes are saved automatically.
 * Mode is driven by `data-mode` ("create" | "existing") and styled in CSS.
 */
const TaskModal = (() => {
  const DELETE_CONFIRM_DELAY = 3000;
  const SAVED_FLASH_DELAY = 1500;
  const TEXT_FIELDS = ['title', 'description', 'status', 'priority', 'dueDate'];
  const EMPTY_TASK = { title: '', description: '', priority: 'none', dueDate: '', labels: [] };

  function init({ dialog, columns, onSave, onDelete }) {
    const form = dialog.querySelector('.modal__form');
    const titleInput = form.elements.title;
    const field = (name) => dialog.querySelector(`[data-field="${name}"]`);
    const button = (action) => dialog.querySelector(`[data-action="${action}"]`);
    const deleteButton = button('delete');

    form.elements.status.replaceChildren(...columns.map((c) => new Option(c.label, c.status)));
    form.elements.priority.replaceChildren(...TaskView.PRIORITIES.map((p) => new Option(p.label, p.value)));
    field('label-picker').replaceChildren(...TaskView.LABELS.map(createSwatch));

    let current = null;
    let disarmTimer = null;
    let savedTimer = null;

    function createSwatch(color) {
      const swatch = document.createElement('label');
      swatch.className = 'swatch';
      swatch.dataset.label = color;
      swatch.title = color;
      const input = document.createElement('input');
      Object.assign(input, { type: 'checkbox', name: 'labels', value: color });
      swatch.append(input);
      return swatch;
    }

    const labelInputs = () => [...form.querySelectorAll('[name="labels"]')];

    function readForm() {
      return {
        ...Object.fromEntries(TEXT_FIELDS.map((name) => [name, form.elements[name].value.trim()])),
        labels: labelInputs().filter((input) => input.checked).map((input) => input.value),
      };
    }

    function fillForm(task) {
      TEXT_FIELDS.forEach((name) => { form.elements[name].value = task[name]; });
      labelInputs().forEach((input) => { input.checked = task.labels.includes(input.value); });
      titleInput.classList.remove('is-invalid');
    }

    const fingerprint = (task) => JSON.stringify([...TEXT_FIELDS.map((name) => task[name]), task.labels]);

    function renderMeta() {
      field('meta').textContent =
        `Created ${TaskView.formatDate(current.createdAt)} · Updated ${TaskView.formatDate(current.updatedAt)}`;
    }

    function show(mode) {
      dialog.dataset.mode = mode;
      if (!dialog.open) dialog.showModal();
    }

    function openEdit(task) {
      current = task;
      fillForm(task);
      renderMeta();
      show('existing');
    }

    function openCreate(status = columns[0].status) {
      current = null;
      fillForm({ ...EMPTY_TASK, status });
      show('create');
      titleInput.focus();
    }

    function flashSaved() {
      const saved = field('saved');
      saved.classList.add('is-visible');
      clearTimeout(savedTimer);
      savedTimer = setTimeout(() => saved.classList.remove('is-visible'), SAVED_FLASH_DELAY);
    }

    function autoSave() {
      if (!current) return;
      const data = readForm();
      if (!data.title) {
        titleInput.value = current.title;
        return;
      }
      if (fingerprint(data) === fingerprint(current)) return;

      onSave(data, current.id);
      current = { ...current, ...data, updatedAt: Date.now() };
      renderMeta();
      flashSaved();
    }

    function disarmDelete() {
      clearTimeout(disarmTimer);
      delete deleteButton.dataset.armed;
      deleteButton.textContent = 'Delete';
    }

    // Selects, date and labels fire `change` immediately; text fields on blur.
    form.addEventListener('change', autoSave);

    titleInput.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (current) titleInput.blur();
      else form.requestSubmit();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (current) return;
      const data = readForm();
      if (!data.title) {
        titleInput.classList.add('is-invalid');
        titleInput.focus();
        return;
      }
      dialog.close();
      onSave(data);
    });

    button('cancel').addEventListener('click', () => dialog.close());
    button('close').addEventListener('click', () => dialog.close());

    deleteButton.addEventListener('click', () => {
      if (!deleteButton.dataset.armed) {
        deleteButton.dataset.armed = 'true';
        deleteButton.textContent = 'Click again to confirm';
        disarmTimer = setTimeout(disarmDelete, DELETE_CONFIRM_DELAY);
        return;
      }
      const { id } = current;
      current = null;
      dialog.close();
      onDelete(id);
    });

    // Click on the backdrop closes the dialog.
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });

    // Closing (Esc, backdrop, ×) keeps whatever was being typed.
    dialog.addEventListener('close', () => {
      autoSave();
      disarmDelete();
    });

    return { openEdit, openCreate, isOpen: () => dialog.open };
  }

  return { init };
})();
