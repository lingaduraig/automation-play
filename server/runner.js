import { chromium, firefox, webkit, expect as playwrightExpect } from '@playwright/test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterpreter, parseTest } from './interpreter.js';

export const engines = { chromium, firefox, webkit };
const navigationPaths = new Set(['/practice.html', '/practice-frame.html']);
const fixturePaths = new Set([...navigationPaths, '/practice.css', '/practice.js', '/api/tasks']);
const actionTimeout = 2_500;
const runTimeout = 12_000;
const waiting = call => ({ call, async: true });
const immediate = call => ({ call });

function text(value) {
  if (typeof value !== 'string') throw new Error('This argument must be a string.');
  return value;
}

function options(value, schema) {
  if (value === undefined) return {};
  if (value === null || Object.getPrototypeOf(value) !== null) throw new Error('Pass options as an object.');
  for (const [key, item] of Object.entries(value)) {
    if (!Object.hasOwn(schema, key) || typeof item !== schema[key]) throw new Error('Unsupported option or value: ' + key);
  }
  return { ...value };
}

function onlyPaths(origin, path, allowed) {
  const url = new URL(text(path), origin);
  if (url.origin !== origin || !allowed.has(url.pathname) || url.username || url.password) {
    throw new Error('Use a local Task Board page or API route.');
  }
  return url.href;
}

function createFixtures(interpreter, browser, origin, trackContext, setActivePage) {
  const { capability, typeCheckedCallback } = interpreter;
  const locatorHandles = new WeakMap();
  const responseHandles = new WeakMap();
  const exact = { exact: 'boolean' };
  const finders = target => ({
    getByRole: immediate((role, config) => locator(target.getByRole(text(role), options(config, { ...exact, name: 'string', checked: 'boolean', level: 'number' })))),
    getByText: immediate((label, config) => locator(target.getByText(text(label), options(config, exact)))),
    getByLabel: immediate((label, config) => locator(target.getByLabel(text(label), options(config, exact)))),
    getByPlaceholder: immediate((label, config) => locator(target.getByPlaceholder(text(label), options(config, exact)))),
    getByTestId: immediate(id => locator(target.getByTestId(text(id)))),
    locator: immediate(selector => locator(target.locator(text(selector)))),
  });

  function locator(target) {
    const handle = capability({
      ...finders(target),
      filter: immediate(config => locator(target.filter(options(config, { hasText: 'string', hasNotText: 'string', visible: 'boolean' })))),
      first: immediate(() => locator(target.first())),
      last: immediate(() => locator(target.last())),
      nth: immediate(index => {
        if (!Number.isInteger(index)) throw new Error('Pass a whole number to nth().');
        return locator(target.nth(index));
      }),
      click: waiting(() => target.click()),
      dblclick: waiting(() => target.dblclick()),
      hover: waiting(() => target.hover()),
      fill: waiting(value => target.fill(text(value))),
      clear: waiting(() => target.clear()),
      press: waiting(key => target.press(text(key))),
      check: waiting(() => target.check()),
      uncheck: waiting(() => target.uncheck()),
      selectOption: waiting(value => target.selectOption(text(value))),
      count: waiting(() => target.count()),
      textContent: waiting(() => target.textContent()),
      inputValue: waiting(() => target.inputValue()),
      getAttribute: waiting(name => target.getAttribute(text(name))),
      isVisible: waiting(() => target.isVisible()),
    });
    locatorHandles.set(handle, target);
    return handle;
  }

  function response(target) {
    const handle = capability({
      ok: immediate(() => target.ok()),
      status: immediate(() => target.status()),
      json: waiting(() => target.json()),
      text: waiting(() => target.text()),
    });
    responseHandles.set(handle, target);
    return handle;
  }

  function viewport(size) {
    const { width, height } = options(size, { width: 'number', height: 'number' });
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 250 || width > 1280 || height < 240 || height > 960) {
      throw new Error('Set a viewport between 250 × 240 and 1280 × 960.');
    }
    return { width, height };
  }

  function page(target) {
    return capability({
      ...finders(target),
      goto: waiting(async path => {
        setActivePage(target);
        await target.goto(onlyPaths(origin, path, navigationPaths), { waitUntil: 'domcontentloaded' });
      }),
      reload: waiting(async () => { setActivePage(target); await target.reload({ waitUntil: 'domcontentloaded' }); }),
      title: waiting(() => target.title()),
      url: immediate(() => target.url().startsWith(origin) ? target.url().slice(origin.length) : target.url()),
      viewportSize: immediate(() => target.viewportSize()),
      setViewportSize: waiting(value => target.setViewportSize(viewport(value))),
      frameLocator: immediate(selector => capability(finders(target.frameLocator(text(selector))))),
      route: waiting((pattern, handler) => {
        if (!['**/api/tasks', '/api/tasks'].includes(pattern)) throw new Error("Use '**/api/tasks' to mock the practice API.");
        return target.route(origin + '/api/tasks', async route => {
          let fulfilled = false;
          try {
            await typeCheckedCallback(handler, capability({
              fulfill: waiting(async config => {
                if (!config || !Object.hasOwn(config, 'json') || Object.keys(config).some(key => !['json', 'status'].includes(key))) {
                  throw new Error('Pass { json: … } and an optional status to route.fulfill().');
                }
                const status = config.status ?? 200;
                if (!Number.isInteger(status) || status < 200 || status > 599) throw new Error('Choose an HTTP status between 200 and 599.');
                await route.fulfill({ status, json: config.json });
                fulfilled = true;
              }),
            }));
            if (!fulfilled) {
              routeErrors.push(new Error('Call route.fulfill() in the route handler.'));
              await route.abort();
            }
          } catch (error) {
            await route.abort().catch(() => {});
            routeErrors.push(error);
          }
        });
      }),
    });
  }

  const routeErrors = [];
  let contexts = 0;

  async function newContext(config = {}) {
    if (contexts >= 3) throw new Error('Use at most three browser contexts per run.');
    contexts++;
    const context = await browser.newContext({ baseURL: origin, viewport: { width: 660, height: 490 }, serviceWorkers: 'block', ...config });
    trackContext(context);
    context.setDefaultTimeout(actionTimeout);
    context.setDefaultNavigationTimeout(actionTimeout);
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      return url.origin === origin && fixturePaths.has(url.pathname) ? route.continue() : route.abort();
    });
    return context;
  }

  let pages = 0;
  async function newPage(target) {
    if (pages >= 4) throw new Error('Use at most four browser tabs per run.');
    pages++;
    const tab = await target.newPage();
    return { tab, handle: page(tab) };
  }

  function contextHandle(target) {
    return capability({
      newPage: waiting(async () => (await newPage(target)).handle),
      clearCookies: waiting(() => target.clearCookies()),
    });
  }

  const browserHandle = capability({
    newContext: waiting(async config => {
      if (config !== undefined && (!config || Object.keys(config).some(key => key !== 'viewport'))) {
        throw new Error('The playground accepts viewport options for new contexts.');
      }
      return contextHandle(await newContext(config?.viewport ? { viewport: viewport(config.viewport) } : {}));
    }),
    browserType: immediate(() => capability({ name: immediate(() => browser.browserType().name()) })),
  });

  function assertions(subject, negated = false) {
    const target = locatorHandles.get(subject) ?? responseHandles.get(subject) ?? subject;
    const base = playwrightExpect.configure({ timeout: actionTimeout })(target);
    const assertion = negated ? base.not : base;
    return capability({
      ...Object.fromEntries([
        'toBeVisible', 'toBeHidden', 'toBeEnabled', 'toBeDisabled', 'toBeChecked', 'toBeEmpty', 'toBeOK',
      ].map(name => [name, waiting(() => assertion[name]())])),
      ...Object.fromEntries([
        'toHaveText', 'toContainText', 'toHaveValue', 'toHaveCount', 'toBe', 'toEqual', 'toContain',
        'toBeGreaterThan', 'toMatchObject',
      ].map(name => [name, waiting(value => assertion[name](value))])),
      toHaveAttribute: waiting((name, value) => assertion.toHaveAttribute(text(name), text(value))),
    }, { not: () => assertions(subject, !negated) });
  }

  return {
    async start() {
      const context = await newContext();
      const { tab, handle } = await newPage(context);
      const request = capability({
        get: waiting(async path => response(await context.request.get(onlyPaths(origin, path, new Set(['/api/tasks'])), {
          maxRedirects: 0, timeout: actionTimeout,
        }))),
      });
      return { context, tab, values: { page: handle, context: contextHandle(context), browser: browserHandle, request } };
    },
    assertions,
    routeErrors,
  };
}

function cleanError(error) {
  return (error.message || String(error))
    .replace(/\x1b\[[0-9;]*m/g, '')
    .replace(/browserType\.launch: Executable doesn't exist[\s\S]*/, 'This browser is missing. Run npx playwright install, then try again.')
    .slice(0, 1800);
}

export async function runTest({ code, engine, captureTrace, origin }) {
  const started = Date.now();
  const result = { title: 'Playground test', steps: [], status: 'failed' };
  const contexts = [];
  let browser;
  let timer;
  let activePage;
  let tracingContext;

  try {
    const test = parseTest(code);
    result.title = test.title;
    const interpreter = createInterpreter(test, result.steps, started + runTimeout);
    browser = await engines[engine].launch({ timeout: 6_000 });
    const fixtures = createFixtures(interpreter, browser, origin, context => contexts.push(context), tab => { activePage = tab; });
    const { context, tab, values } = await fixtures.start();
    activePage = tab;
    if (captureTrace) {
      await context.tracing.start({ screenshots: true, snapshots: true });
      tracingContext = context;
    }
    await Promise.race([
      interpreter.run(values, fixtures.assertions),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('The run reached its time limit. Try a shorter test.')), Math.max(0, started + runTimeout - Date.now()));
      }),
    ]);
    if (fixtures.routeErrors.length) throw fixtures.routeErrors[0];
    result.status = 'passed';
  } catch (error) {
    result.error = cleanError(error);
    if (error.line) result.line = error.line;
  } finally {
    clearTimeout(timer);
    if (activePage?.url().startsWith(origin)) {
      try {
        const screenshot = await activePage.screenshot({ type: 'jpeg', quality: 78, timeout: 1_000 });
        result.screenshot = 'data:image/jpeg;base64,' + screenshot.toString('base64');
      } catch {
        // The page may have closed or an animation may have prevented capture.
      }
    }
    if (tracingContext) {
      let folder;
      try {
        folder = await mkdtemp(join(tmpdir(), 'playwright-lab-'));
        const path = join(folder, 'trace.zip');
        await tracingContext.tracing.stop({ path });
        result.trace = (await readFile(path)).toString('base64');
      } catch {
        result.traceError = 'The browser could not save this trace.';
      } finally {
        if (folder) await rm(folder, { recursive: true, force: true }).catch(() => {});
      }
    }
    await Promise.allSettled(contexts.map(context => context.close()));
    if (browser) await browser.close().catch(() => {});
  }
  result.duration = Date.now() - started;
  return result;
}
