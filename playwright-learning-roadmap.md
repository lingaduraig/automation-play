# Playwright from Zero to Hero

An eight-week learning path for a Selenium expert starting with Playwright. You’ll write your first test on day one, then build, debug, and run a maintainable suite in CI.

## How to use this plan

- Follow the **TypeScript and Playwright Test** track. Your Selenium experience covers browser automation fundamentals, so spend your language practice on `async`/`await`, modules, and types. If your team requires Java, reuse the browser, locator, and synchronization exercises with Playwright Java and your Java test runner. Follow the TypeScript track for the Playwright Test runner examples. [Playwright Java](https://playwright.dev/java/docs/intro)
- Budget **5–7 hours a week**. Read and run a small example, build the lab from memory, then run the exit check. When you can explain a failure and reproduce the fix, move on.
- Use the self-contained test below on day one and TodoMVC for the locator labs. By week 4, pick a local or test application you control with login, a create/edit/delete workflow, and a JSON API. A small task tracker is enough for the authentication, API, and capstone labs. [TodoMVC practice app](https://demo.playwright.dev/todomvc/)

| Week | Focus | Deliverable |
| --- | --- | --- |
| 1 | TypeScript essentials and first tests | Three passing tests, including one you wrote from scratch |
| 2 | Locators, assertions, and timing | A TodoMVC suite that handles dynamic content |
| 3 | Browser state and debugging | A trace-backed diagnosis and a multi-page test |
| 4 | Fixtures, page objects, and authentication | An isolated suite with reusable test setup |
| 5 | API setup and network mocking | A real API-to-UI check and a simulated error case |
| 6 | Projects, parallelism, and flake triage | A cross-browser suite with repeatable parallel runs |
| 7 | CI, reports, and sharding | A pull-request job that uploads failure artifacts |
| 8 | Capstone and Selenium migration | A documented suite and a representative migration pilot |

## Day one setup

Use a supported Node.js release, npm, and an editor. Run these PowerShell commands from the folder where you want to keep a new practice project. When prompted, select **TypeScript**, keep the default `tests` folder, and accept browser installation. If you skip browser installation during setup, run `npx playwright install`. [Official installation guide](https://playwright.dev/docs/intro)

```powershell
node --version
npm --version
New-Item -ItemType Directory -Path playwright-practice
Set-Location playwright-practice
npm init playwright@latest
```

Create `tests/save-status.spec.ts`. This example uses an inline page so you can run it without a web server or an internet connection once the tools are installed.

```typescript
import { expect, test } from '@playwright/test';

test('shows a confirmation after saving', async ({ page }) => {
  await page.setContent(`
    <button type="button">Save</button>
    <p role="status"></p>
    <script>
      document.querySelector('button').addEventListener('click', () => {
        setTimeout(() => {
          document.querySelector('[role="status"]').textContent = 'Saved';
        }, 250);
      });
    </script>
  `);

  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status')).toHaveText('Saved');
});
```

```powershell
npx playwright test tests/save-status.spec.ts --project=chromium
npx playwright test tests/save-status.spec.ts --project=chromium --debug
npx playwright test --ui
```

Increase the simulated delay from 250 ms to 600 ms and rerun. Then change the expected message to `Published`, inspect the mismatch in the failure output, and restore the expectation. The click waits for the button to be actionable. The assertion independently retries until the status reads `Saved` or its timeout expires. [Auto-waiting](https://playwright.dev/docs/actionability), [Assertions](https://playwright.dev/docs/test-assertions)

## Selenium to Playwright cheat sheet

| Selenium habit | Playwright equivalent | What to practice |
| --- | --- | --- |
| Start a WebDriver session in setup | The `page` fixture supplies a page in an isolated context | Understand how the browser, context, and page relate |
| Find and store a `WebElement` | Store a `Locator`, such as `page.getByRole('button', { name: 'Save' })` | Observe how a locator resolves again when the UI rerenders |
| Wait for a clickable element | Call `await locator.click()` | Use the action’s built-in checks and verify the outcome with an assertion |
| Read text and compare it once | Use `await expect(locator).toHaveText(...)` | Choose retrying locator assertions for asynchronous UI changes |
| Switch to a frame or window | Use `frameLocator()` or capture a `popup` event | Work with the returned frame locator or page directly |
| Build shared setup around base test classes | Compose `test.extend()` fixtures and small page objects | Match the lifetime of each fixture to the resource it manages |
| Configure a browser matrix | Define Playwright Test projects | Select one project locally and run the required projects in CI |

[Locators](https://playwright.dev/docs/locators), [Isolation](https://playwright.dev/docs/browser-contexts), [Pages and popups](https://playwright.dev/docs/pages), [Fixtures](https://playwright.dev/docs/test-fixtures), [Projects](https://playwright.dev/docs/test-projects)

## Week 1 · TypeScript and Playwright fundamentals

**Learn.** Practice `const`, functions, arrays, object destructuring, imports, basic types, and `async`/`await`. In your generated project, find the config, spec folder, and `test` and `expect` imports. Learn when to use browser automation APIs and when to use Playwright Test runner features such as fixtures and reporting.

**Lab.** Run the starter test and write two variations. Cover a button becoming enabled after valid input and a validation message after invalid input. Use the runner’s filename filter, `--headed`, and `--ui`. If you use codegen for a quick start, review its locators and add assertions that verify behavior.

- [ ] **Exit check.** Run three tests from the CLI, including one variation you wrote from a blank file without codegen. Explain why the actions and retrying assertions are awaited.

[Writing tests](https://playwright.dev/docs/writing-tests), [TypeScript](https://playwright.dev/docs/test-typescript), [Test generator](https://playwright.dev/docs/codegen)

## Week 2 · Locators, assertions, and timing

**Learn.** Use role and accessible name for controls, label for form fields, and a stable test ID when there is no good user-facing selector. Scope ambiguous matches to a relevant region or list item. Learn locator strictness and the difference between actionability and assertion retries.

**Lab.** In TodoMVC, add two named items, complete one, filter the list, and clear completed items. Scope the action to the row named in the test. Extend the day-one example so the button or status appears late and the test synchronizes with the UI.

- [ ] **Exit check.** The tests pass with a deliberate UI delay and no fixed sleeps. Introduce a duplicate match, reproduce the strictness error, and fix it by scoping the locator.

[Locators](https://playwright.dev/docs/locators), [Auto-waiting](https://playwright.dev/docs/actionability), [Best practices](https://playwright.dev/docs/best-practices)

## Week 3 · Browser contexts, pages, and debugging

**Learn.** Understand cookies and storage at the browser-context level and the role of the built-in `page` and `context` fixtures. Use Inspector, UI Mode, HTML reports, and Trace Viewer. For a popup, download, or response, register the event wait before the action that triggers it.

**Lab.** Exercise a popup and one iframe or download on a local page. Use two contexts to demonstrate session isolation. Introduce a failed assertion, capture a trace with `npx playwright test --project=chromium --trace on`, and inspect its action log, DOM snapshot, and network activity. Open the HTML report with `npx playwright show-report` when the HTML reporter is enabled.

- [ ] **Exit check.** From a saved trace, identify the failing action and show the evidence for your diagnosis. Demonstrate that your popup or download test passes across repeated runs.

[Pages and popups](https://playwright.dev/docs/pages), [Frames](https://playwright.dev/docs/frames), [Downloads](https://playwright.dev/docs/downloads), [Trace Viewer](https://playwright.dev/docs/trace-viewer)

## Week 4 · Fixtures, page objects, and authentication

**Learn.** Distinguish test-scoped and worker-scoped fixtures. Add a page object when several tests share an interaction. Use a setup project for reusable `storageState`, and keep saved authentication state and credentials out of source control. Use a shared account only for cases that can safely run against it in parallel. Allocate separate accounts or data for state-changing cases.

**Lab.** Extract repeated interactions into one page object and expose it with a typed fixture. Against an app you control, create an authenticated setup project and verify that an authenticated test and a logged-out test can each run alone. Add cleanup for any test-created records.

- [ ] **Exit check.** Run the same files together and independently. Verify that the logged-out case stays logged out, each state-changing case owns its data, and auth state is ignored by Git.

[Fixtures](https://playwright.dev/docs/test-fixtures), [Page objects](https://playwright.dev/docs/pom), [Authentication](https://playwright.dev/docs/auth)

## Week 5 · API setup and network mocking

**Learn.** Use the `request` fixture for HTTP calls and API assertions. Use `page.route()` or `context.route()` before navigation or the triggering action when you need controlled browser responses. For a local app, configure `baseURL` and let `webServer` start it for the suite.

**Lab.** Create a uniquely named task by API, assert its status and payload, verify it in the UI, and clean it up through a fixture or teardown that runs even after an assertion fails. Write a second test that fulfills a route with a `500` response and checks that the app shows its error or recovery UI. Confirm that the targeted request reached the mock.

- [ ] **Exit check.** Demonstrate one test that reaches the real backend and one that exercises a controlled failure. Explain which regressions each test can catch.

[API testing](https://playwright.dev/docs/api-testing), [Mock APIs](https://playwright.dev/docs/mock), [Web server configuration](https://playwright.dev/docs/test-webserver)

## Week 6 · Browser projects, parallelism, and flake triage

**Learn.** Use Chromium, Firefox, and WebKit projects, then consider a mobile emulation project where the product needs it. Understand workers, file-level parallelism, `fullyParallel`, retries, and timeouts. Worker isolation and data isolation are separate concerns. A retry can supply evidence of a flaky test, so investigate the first failure in the report and trace.

**Lab.** Run the smoke suite on all three browser projects. Stress the existing files with the command below. Compare with `--workers=1` if a failure points to shared data. Add `@smoke` tags for cases you want to select with `--grep @smoke`.

```powershell
npx playwright test --project=chromium --workers=2 --repeat-each=5 --retries=0
```

- [ ] **Exit check.** Complete five iterations with zero failures on Chromium and one clean smoke run across the three projects. Explain any intentional browser-specific coverage or known exception.

[Projects](https://playwright.dev/docs/test-projects), [Parallelism](https://playwright.dev/docs/test-parallel), [Retries](https://playwright.dev/docs/test-retries), [Command line](https://playwright.dev/docs/test-cli)

## Week 7 · CI, reports, and sharding

**Learn.** On a supported Linux runner, install dependencies with `npm ci`, install project browsers and OS dependencies with `npx playwright install --with-deps`, then run `npx playwright test`. Commit the lockfile. Configure the HTML reporter and choose when to keep traces, such as `trace: 'retain-on-failure'` for a small suite. Store credentials in the CI secret store and limit access to artifacts that may contain test data.

**Lab.** Add a pull-request job in your CI system. Run the smoke tests on PRs and use a separate job for the broader browser matrix if needed. Upload the HTML report and trace output even when tests fail. Force one assertion failure, download the artifact, diagnose it, then revert the failure. As a stretch exercise, split a growing suite across `--shard=1/2` and `--shard=2/2` in separate jobs and merge their blob reports.

- [ ] **Exit check.** A clean checkout runs in CI, a failed test makes the job fail, and another developer can download the report and locate its trace.

[Continuous integration](https://playwright.dev/docs/ci), [Reporters](https://playwright.dev/docs/test-reporters), [Sharding and merged reports](https://playwright.dev/docs/test-sharding)

## Week 8 · Capstone and Selenium migration

**Build.** Automate a small app you control, such as an authenticated task tracker. Target 10–15 tests covering login, logged-out access, a critical end-to-end workflow, validation, API-assisted setup, and a mocked service failure. Keep a smoke subset, add an auth setup project and selective fixtures, and document the suite and test data.

**Migrate.** Pick three existing Selenium cases: a critical happy path, a timing-sensitive workflow, and a data-heavy case. Record the behavior each proves and its current CI runtime or observed flake history if available. Rewrite each with Playwright locators, assertions, fixtures, and API setup where appropriate. Run the same scenarios through both suites and compare equivalent configurations, coverage, failure evidence, and timing across several runs. Record what your team needs to see before retiring the pilot cases.

- [ ] **Exit check.** A teammate can follow the README from a clean checkout, run the smoke suite, observe it passing in CI, and diagnose a seeded failure from artifacts. Your migration notes cover the three cases and the adoption decision.

[Best practices](https://playwright.dev/docs/best-practices), [Test configuration](https://playwright.dev/docs/test-configuration)

## Capstone acceptance checklist

- [ ] The README gives installation, local run, browser selection, and debugging commands.
- [ ] Every critical test has an assertion that would fail if the expected behavior broke.
- [ ] Tests run independently and in parallel. Data creation and teardown are scoped to the cases that own them.
- [ ] Authentication files are ignored by Git and CI obtains credentials from its secret store.
- [ ] Real integration and mocked failure cases each show which behavior they cover.
- [ ] The smoke suite runs in pull-request CI, with downloadable reports and traces on failures.
- [ ] Migration notes compare equivalent checks and include evidence from the pilot runs.

## After the core path

| Topic | Hands-on extension |
| --- | --- |
| Accessibility | Scan the task editor with axe and pair the results with a manual keyboard check. [Accessibility testing](https://playwright.dev/docs/accessibility-testing) |
| Visual regression | Add one screenshot assertion for a stable view and review the diff in the same environment used to create the baseline. [Visual comparisons](https://playwright.dev/docs/test-snapshots) |
| Time-sensitive UI | Use the Playwright clock to test a reminder or expiry boundary without waiting for wall-clock time. [Clock](https://playwright.dev/docs/clock) |
| Type checking | Add a `tsconfig.json` for your test sources and run the TypeScript compiler separately in CI with `npx tsc --noEmit`. [TypeScript](https://playwright.dev/docs/test-typescript) |
