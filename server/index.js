import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { engines, runTest } from './runner.js';

const project = fileURLToPath(new URL('../', import.meta.url));
const build = resolve(project, 'dist');
const args = process.argv.slice(2);
const dev = args.includes('--dev');
const flag = name => args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
const host = flag('--host') ?? process.env.HOST ?? '127.0.0.1';
const port = Number(flag('--port') ?? process.env.PORT ?? 5173);
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Choose a valid port.');

const tasks = [
  { name: 'Review the test report', done: false },
  { name: 'Explore API testing', done: false },
];
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.svg': 'image/svg+xml',
};
const limit = 12_000;
let active = 0;
let vite;

function json(response, status, data) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(JSON.stringify(data));
}

function body(request) {
  return new Promise((resolveBody, rejectBody) => {
    let size = 0;
    const chunks = [];
    request.on('data', chunk => {
      size += chunk.length;
      if (size <= limit) chunks.push(chunk);
      else rejectBody(new Error('Keep a playground test under 12 KB.'));
    });
    request.on('error', rejectBody);
    request.on('end', () => {
      if (size > limit) return;
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        rejectBody(new Error('Send valid JSON.'));
      }
    });
  });
}

async function api(request, response, path) {
  if (path === '/api/tasks' && request.method === 'GET') return json(response, 200, tasks);
  if (path !== '/api/run') return json(response, 404, { error: 'Unknown API route.' });
  if (request.method !== 'POST') return json(response, 405, { error: 'Use POST to run a test.' });

  const from = request.headers.origin;
  if (from) {
    let isSameSite = false;
    try {
      isSameSite = new URL(from).host === request.headers.host;
    } catch {
      isSameSite = false;
    }
    if (!isSameSite) return json(response, 403, { error: 'Open the playground directly to run a test.' });
  }
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] ?? '')) {
    return json(response, 415, { error: 'Use application/json to run a test.' });
  }
  if (active >= 2) return json(response, 429, { error: 'The browsers are busy. Try running again in a moment.' });

  active++;
  try {
    let data;
    try {
      data = await body(request);
    } catch (error) {
      return json(response, 400, { error: error.message });
    }
    if (typeof data?.code !== 'string' || !data.code.trim() || !Object.hasOwn(engines, data.engine)) {
      return json(response, 400, { error: 'Choose a browser and enter a Playwright test.' });
    }
    const actualPort = server.address().port;
    const localHost = host === '0.0.0.0' || host === 'localhost' ? '127.0.0.1' : host === '::' ? '[::1]' : host.includes(':') ? '[' + host + ']' : host;
    const result = await runTest({
      code: data.code,
      engine: data.engine,
      captureTrace: data.trace === true,
      origin: 'http://' + localHost + ':' + actualPort,
    });
    return json(response, 200, result);
  } finally {
    active--;
  }
}

async function serveBuild(request, response, path) {
  const relative = path === '/' ? 'index.html' : decodeURIComponent(path).slice(1);
  const file = resolve(build, relative);
  if (!file.startsWith(build + sep) || !['GET', 'HEAD'].includes(request.method)) {
    return json(response, 404, { error: 'Page not found.' });
  }
  try {
    if (!(await stat(file)).isFile()) return json(response, 404, { error: 'Page not found.' });
  } catch {
    return json(response, 404, { error: path === '/' ? 'Build the app first with npm run build.' : 'Page not found.' });
  }
  response.writeHead(200, {
    'Content-Type': contentTypes[extname(file)] ?? 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
  });
  if (request.method === 'HEAD') return response.end();
  createReadStream(file).on('error', () => response.destroy()).pipe(response);
}

const server = createServer(async (request, response) => {
  try {
    const path = new URL(request.url, 'http://localhost').pathname;
    if (path.startsWith('/api/')) return await api(request, response, path);
    if (vite) return vite.middlewares(request, response);
    return await serveBuild(request, response, path);
  } catch (error) {
    if (!response.headersSent) json(response, error instanceof URIError ? 400 : 500, { error: 'The lab could not process this request.' });
    else response.end();
    if (!(error instanceof URIError)) console.error(error);
  }
});

if (dev) {
  const { createServer: createVite } = await import('vite');
  vite = await createVite({ root: project, server: { middlewareMode: true, hmr: { server } }, appType: 'spa' });
}
server.listen(port, host, () => {
  const label = host === '0.0.0.0' || host === '::' ? 'localhost' : host.includes(':') ? '[' + host + ']' : host;
  console.log('Playwright Lab running at http://' + label + ':' + server.address().port);
});
