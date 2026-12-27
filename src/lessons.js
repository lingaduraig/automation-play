const openBoard = "await page.goto('/practice.html');";
const heading = "await expect(page.getByRole('heading', { name: 'Task Board' })).toBeVisible();";
const moreControls = "await page.getByText('More practice controls').click();";

function spec(title, fixtures, lines) {
  return [
    "import { test, expect } from '@playwright/test';", '',
    "test('" + title + "', async ({ " + fixtures + ' }) => {',
    ...lines.map(line => line ? '  ' + line : ''),
    '});', '',
  ].join('\n');
}

export const sample = spec('add a new task', 'page', [
  openBoard, '',
  "await page.getByRole('textbox', { name: 'New task' })",
  "  .fill('Learn Playwright');",
  "await page.getByRole('button', { name: 'Add task' }).click();", '',
  "await expect(page.getByText('Learn Playwright'))",
  "  .toBeVisible();",
]);

function lesson(id, title, icon, summary, goal, hint, docs, fixtures, starter, solution, trace = false) {
  return { id, title, icon, summary, goal, hint, docs, trace,
    starter: spec(title, fixtures, starter),
    solution: spec(title, fixtures, solution),
  };
}

export const groups = [
  {
    title: 'Fundamentals',
    lessons: [
      lesson('first-test', 'Your first test', 'Terminal',
        'A test has a name and a function. Playwright gives that function a fresh page through the page fixture.',
        'Open the Task Board and verify its heading is visible.',
        "Use page.getByRole('heading', { name: 'Task Board' }) inside expect, then await toBeVisible().",
        'writing-tests', 'page',
        [openBoard, '', '// Add a visibility assertion for the heading.', "await expect(page.getByRole('heading', { name: 'Your heading' })).toBeVisible();"],
        [openBoard, '', heading]),
      lesson('locators', 'Locators', 'ScanLine',
        'Locators describe how to find an element. Roles and accessible names reflect how people use the page. A test ID is a useful fallback when a role cannot distinguish elements.',
        'Find the task row containing “Try a locator” and confirm its checkbox exists.',
        "Use page.getByTestId('task-row').filter({ hasText: 'Try a locator' }), then search inside the row with getByRole('checkbox').",
        'locators', 'page',
        [openBoard, "const row = page.getByTestId('task-row').filter({ hasText: 'Replace me' });", "await expect(row.getByRole('checkbox')).toBeVisible();"],
        [openBoard, "const row = page.getByTestId('task-row').filter({ hasText: 'Try a locator' });", "await expect(row.getByRole('checkbox')).toBeVisible();"]),
      lesson('actions', 'Actions', 'MousePointer2',
        'Use actions such as fill, press, click, and check to interact with a page like a user. Playwright checks whether an element is ready before performing an action.',
        'Add “Practice clicking” with the keyboard and mark it complete.',
        "Fill the textbox, press('Enter') to submit the form, and use check() on the new checkbox.",
        'input', 'page',
        [openBoard, "const field = page.getByRole('textbox', { name: 'New task' });", "await field.fill('Practice clicking');", '// Submit the field and check the new task.', "await expect(page.getByRole('checkbox', { name: 'Practice clicking' })).toBeChecked();"],
        [openBoard, "const field = page.getByRole('textbox', { name: 'New task' });", "await field.fill('Practice clicking');", "await field.press('Enter');", "const task = page.getByRole('checkbox', { name: 'Practice clicking' });", 'await task.check();', 'await expect(task).toBeChecked();']),
      lesson('assertions', 'Assertions', 'CircleCheck',
        'Use web-first assertions to check text, visibility, and other page state. Locator assertions retry until the expectation is met or the timeout expires.',
        'Verify the list starts with three rows and the footer reports two tasks remaining.',
        "Use toHaveCount(3) with the task-row test ID and toHaveText('2 tasks remaining') with #task-count.",
        'test-assertions', 'page',
        [openBoard, "await expect(page.getByTestId('task-row')).toHaveCount(0);", '// Add an assertion for the footer.'],
        [openBoard, "await expect(page.getByTestId('task-row')).toHaveCount(3);", "await expect(page.locator('#task-count')).toHaveText('2 tasks remaining');"]),
    ],
  },
  {
    title: 'Browser interactions',
    lessons: [
      lesson('auto-waiting', 'Auto-waiting', 'Timer',
        'Playwright waits for actions to become possible. A locator assertion can also wait for a delayed update without a hard-coded sleep.',
        'Click Sync tasks and assert that the status eventually reads “Tasks are up to date”.',
        "Pick page.getByRole('status') and use toHaveText() to wait for the final message.",
        'actionability', 'page',
        [openBoard, moreControls, "await page.getByRole('button', { name: 'Sync tasks' }).click();", "await expect(page.getByRole('status')).toHaveText('Replace me');"],
        [openBoard, moreControls, "await page.getByRole('button', { name: 'Sync tasks' }).click();", "await expect(page.getByRole('status')).toHaveText('Tasks are up to date');"]),
      lesson('forms', 'Forms & inputs', 'ListTodo',
        'A form test can pick a select option, fill a textbox, and submit the form in one flow. Assertions can verify the submitted data appears in the UI.',
        'Add “Review forms” with High priority and confirm the new row shows its badge.',
        "Open More practice controls, select 'high' in the Priority combobox, and use a scoped assertion with toContainText('High').",
        'input', 'page',
        [openBoard, moreControls, '// Select the high priority option before adding the task.', "await page.getByRole('textbox', { name: 'New task' }).fill('Review forms');", "await page.getByRole('button', { name: 'Add task' }).click();", "const row = page.getByTestId('task-row').filter({ hasText: 'Review forms' });", "await expect(row).toContainText('High');"],
        [openBoard, moreControls, "await page.getByRole('combobox', { name: 'Priority' }).selectOption('high');", "await page.getByRole('textbox', { name: 'New task' }).fill('Review forms');", "await page.getByRole('button', { name: 'Add task' }).click();", "const row = page.getByTestId('task-row').filter({ hasText: 'Review forms' });", "await expect(row).toContainText('High');"]),
      lesson('frames', 'Frames', 'PanelsTopLeft',
        'An iframe has its own document. Use frameLocator to reach elements inside it.',
        'Fill the Task note field inside the Notes frame and verify its value.',
        "Start the locator with page.frameLocator('iframe[title=\"Notes\"]').",
        'frames', 'page',
        [openBoard, moreControls, "const note = page.getByLabel('Task note');", "await note.fill('A note inside the frame');", "await expect(note).toHaveValue('A note inside the frame');"],
        [openBoard, moreControls, "const notes = page.frameLocator('iframe[title=\"Notes\"]');", "const note = notes.getByLabel('Task note');", "await note.fill('A note inside the frame');", "await expect(note).toHaveValue('A note inside the frame');"]),
      lesson('contexts', 'Browser contexts', 'Layers3',
        'Contexts keep cookies and local storage isolated. Pages in one context share its browser storage, while a new context starts fresh.',
        'Toggle the theme on the first page, then confirm an independently created context starts in the light theme.',
        "Use browser.newContext(), then newPage() on that context. The first page's aria-pressed attribute should be 'true'.",
        'browser-contexts', 'page, browser',
        [openBoard, moreControls, "await page.getByRole('button', { name: 'Toggle theme' }).click();", '// Create a separate context and use it to open another page.', 'const cleanPage = page;', "await cleanPage.goto('/practice.html');", "await cleanPage.getByText('More practice controls').click();", "await expect(cleanPage.getByRole('button', { name: 'Toggle theme' })).toHaveAttribute('aria-pressed', 'false');"],
        [openBoard, moreControls, "const toggle = page.getByRole('button', { name: 'Toggle theme' });", 'await toggle.click();', "await expect(toggle).toHaveAttribute('aria-pressed', 'true');", 'const cleanContext = await browser.newContext();', 'const cleanPage = await cleanContext.newPage();', "await cleanPage.goto('/practice.html');", "await cleanPage.getByText('More practice controls').click();", "await expect(cleanPage.getByRole('button', { name: 'Toggle theme' })).toHaveAttribute('aria-pressed', 'false');"]),
      lesson('emulation', 'Viewport & browsers', 'Smartphone',
        'A smaller viewport helps test responsive layouts. The browser menu runs the same test in Chromium, Firefox, or WebKit. Full device descriptors also configure capabilities such as touch and user agent.',
        'Switch to a 390 × 640 viewport, verify the app is usable, and rerun in a second browser.',
        'Call page.setViewportSize({ width: 390, height: 640 }), then read page.viewportSize().width.',
        'emulation', 'page',
        [openBoard, '// Set a mobile-sized viewport.', 'await expect(page.viewportSize().width).toBe(390);', heading],
        ['await page.setViewportSize({ width: 390, height: 640 });', openBoard, 'await expect(page.viewportSize().width).toBe(390);', heading]),
    ],
  },
  {
    title: 'Beyond the UI',
    lessons: [
      lesson('api-testing', 'API testing', 'Radio',
        'The request fixture calls an API directly. You can assert the HTTP response and inspect its parsed JSON separately from the page.',
        'Read the tasks endpoint, check the response succeeded, and verify the name of its first task.',
        "Use await request.get('/api/tasks'), await expect(response).toBeOK(), and await response.json().",
        'api-testing', 'request',
        ["const response = await request.get('/api/tasks');", 'const tasks = await response.json();', '// Verify the response and the first task.', "await expect(tasks[0].name).toBe('Replace me');"],
        ["const response = await request.get('/api/tasks');", 'await expect(response).toBeOK();', 'const tasks = await response.json();', "await expect(tasks[0].name).toBe('Review the test report');"]),
      lesson('network-mocking', 'Network mocking', 'Cable',
        'Intercept requests with page.route and fulfill them with predictable test data. Set up the route before the action that makes the request.',
        'Mock the import endpoint and confirm “From the mock” appears after clicking Import tasks.',
        "Register page.route('**/api/tasks', async route => { … }) and call await route.fulfill({ json: [{ name: 'From the mock', done: false }] }).",
        'mock', 'page',
        ['// Register a route before opening the board.', openBoard, moreControls, "await page.getByRole('button', { name: 'Import tasks' }).click();", "await expect(page.getByText('From the mock')).toBeVisible();"],
        ["await page.route('**/api/tasks', async route => {", "  await route.fulfill({ json: [{ name: 'From the mock', done: false }] });", '});', openBoard, moreControls, "await page.getByRole('button', { name: 'Import tasks' }).click();", "await expect(page.getByText('From the mock')).toBeVisible();"]),
      lesson('debugging', 'Debugging & traces', 'Bug',
        'Trace Viewer shows your actions, DOM snapshots, and network requests. This exercise records a trace for you to download. In a local Playwright project, open it with npx playwright show-trace trace.zip.',
        'Run the failing test, inspect its output and trace, then fix the title assertion.',
        'The browser tab title is “Task Board”. Run again after editing, then compare the two traces.',
        'trace-viewer', 'page',
        [openBoard, 'const title = await page.title();', "await expect(title).toBe('My To-Do App');"],
        [openBoard, 'const title = await page.title();', "await expect(title).toBe('Task Board');"], true),
    ],
  },
];

export const lessons = groups.flatMap(group => group.lessons);

export const references = [
  { title: 'Test runner & fixtures', path: 'test-fixtures', detail: 'Reuse setup with fixtures and control test lifecycle with hooks.' },
  { title: 'Projects & browsers', path: 'test-projects', detail: 'Run the same suite against multiple browsers, devices, or environments.' },
  { title: 'Authentication', path: 'auth', detail: 'Save and reuse signed-in browser state across tests.' },
  { title: 'Dialogs, uploads & downloads', path: 'downloads', detail: 'Wait for browser events and handle downloaded files.' },
  { title: 'Visual comparisons', path: 'test-snapshots', detail: 'Compare screenshots against checked-in baselines.' },
  { title: 'Codegen & UI Mode', path: 'codegen', detail: 'Record test actions and iterate on your suite with Playwright tooling.' },
  { title: 'Parallelism & retries', path: 'test-parallel', detail: 'Choose how tests share workers, and configure retries for failures.' },
  { title: 'Reports & CI', path: 'ci', detail: 'Run your suite in CI and keep reports or traces for review.' },
];
