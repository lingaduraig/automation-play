# Playwright Lab

Learn Playwright with 12 short JavaScript exercises and a playground that runs against a local Task Board. Each exercise has a starter test, a hint, and a runnable solution. The lab saves edits and completed lessons in your browser.

## Start the lab

On Windows, double-click `start.bat` to check the local setup and start the server.

Use Node.js 22.12 or later. On Windows PowerShell, use `npm.cmd` and `npx.cmd` if script execution blocks `npm` or `npx`.

```sh
npm ci
npx playwright install chromium firefox webkit
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). Choose **Start learning** for the guided path, or click **Run test** to try the sample. `Ctrl+Enter` or `Cmd+Enter` also runs the current test.

## Use the playground

- **Live preview** is a Task Board you can click and edit by hand. Each automated run starts with fresh browser state. **Last run** shows the captured browser screenshot.
- Change the browser menu to run the same test in Chromium, Firefox, or WebKit. To start with just one browser, install it with `npx playwright install chromium`.
- **Test output** shows the assertion error and source line when a test fails. Expand the recorded steps to inspect the actions and assertions.
- Enable **Record trace** before a run. Save the ZIP using **Download trace** and open it with `npx playwright show-trace trace.zip`.

The playground runs a supported subset of the Playwright JavaScript API against the local Task Board. Use the [Playwright Test runner](https://playwright.dev/docs/intro) to run full test suites, visit other sites, or import additional packages. The Overview links to guides for topics such as fixtures, authentication, visual testing, reporting, and CI.

For a production build, run `npm run build` and then `npm start`. The local server accepts `--port` or the `PORT` environment variable.

## Dashboard artwork

The built-in ImageGen tool created `public/hero.png` from the following prompt.

> Use case: stylized-concept. Asset: decorative right-hand artwork for a dark, modern developer dashboard hero banner about interactive browser test automation. Wide 3:2 landscape composition. Render an elegant, precision 3D isometric browser window tile, tilted back in perspective, with three tiny titlebar dots and minimal softly glowing UI lines, overlapping a second small translucent test-results tile bearing one prominent mint green checkmark. Subtle layered technical grid plane, a few tiny floating mint square pixels, fine bloom and restrained reflections. Premium studio 3D product render, dark forest green glass and charcoal materials, mint green #7ff2b6 highlights. Mostly near-black green #0d2019 backdrop with subject mostly in the right two-thirds. Keep outer edges and left third uniformly near dark forest so the image can blend with an adjacent charcoal-green UI gradient. Zoom out so artwork has room on all sides. No people, no text, no letters, no numbers, no logo, no watermark. Crisp intentional geometry, not busy.
