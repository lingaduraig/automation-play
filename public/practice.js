const tasks = [
  { name: 'Write my first test', done: false },
  { name: 'Try a locator', done: false },
  { name: 'Install Playwright', done: true },
];
const list = document.querySelector('#tasks');
const input = document.querySelector('#new-task');
const priority = document.querySelector('#priority');
const status = document.querySelector('#sync-status');

function updateCount() {
  const remaining = tasks.filter(task => !task.done).length;
  document.querySelector('#task-count').textContent = `${remaining} ${remaining === 1 ? 'task' : 'tasks'} remaining`;
}

function renderTasks() {
  list.replaceChildren(...tasks.map((task, index) => {
    const row = document.createElement('li');
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    const name = document.createElement('span');
    const remove = document.createElement('button');
    row.dataset.testid = 'task-row';
    row.classList.toggle('completed', task.done);
    checkbox.type = 'checkbox';
    checkbox.checked = task.done;
    checkbox.addEventListener('change', () => {
      task.done = checkbox.checked;
      row.classList.toggle('completed', task.done);
      updateCount();
    });
    name.className = 'task-label';
    name.textContent = task.name;
    label.append(checkbox, name);
    row.append(label);
    if (task.priority === 'high') {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'High';
      row.append(badge);
    }
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Remove ${task.name}`);
    remove.addEventListener('click', () => {
      tasks.splice(index, 1);
      renderTasks();
      input.focus();
    });
    row.append(remove);
    return row;
  }));
  updateCount();
}

document.querySelector('#task-form').addEventListener('submit', event => {
  event.preventDefault();
  const name = input.value.trim();
  if (!name) return;
  tasks.push({ name, done: false, priority: priority.value });
  renderTasks();
  input.value = '';
  input.focus();
});

document.querySelector('#clear').addEventListener('click', () => {
  const active = tasks.filter(task => !task.done);
  tasks.splice(0, tasks.length, ...active);
  renderTasks();
});

const theme = document.querySelector('#theme');
function updateTheme(dark) {
  document.body.classList.toggle('dark', dark);
  theme.setAttribute('aria-pressed', String(dark));
}
updateTheme(localStorage.getItem('practice-theme') === 'dark');
theme.addEventListener('click', () => {
  const dark = !document.body.classList.contains('dark');
  localStorage.setItem('practice-theme', dark ? 'dark' : 'light');
  updateTheme(dark);
});

const sync = document.querySelector('#sync');
sync.addEventListener('click', () => {
  sync.disabled = true;
  status.textContent = 'Syncing…';
  setTimeout(() => {
    sync.disabled = false;
    status.textContent = 'Tasks are up to date';
  }, 500);
});

const importButton = document.querySelector('#import');
importButton.addEventListener('click', async () => {
  importButton.disabled = true;
  try {
    const response = await fetch('/api/tasks');
    if (!response.ok) throw new Error('Import failed');
    const imported = await response.json();
    for (const task of imported) {
      if (!tasks.some(existing => existing.name === task.name)) tasks.push(task);
    }
    renderTasks();
    status.textContent = 'Tasks imported';
  } catch {
    status.textContent = 'Could not import tasks';
  } finally {
    importButton.disabled = false;
  }
});

renderTasks();
