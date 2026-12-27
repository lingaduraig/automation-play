import '@fontsource-variable/inter';
import '@fontsource/jetbrains-mono/latin-400.css';
import './style.css';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { EditorState } from '@codemirror/state';
import { EditorView, drawSelection, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from '@codemirror/view';
import { javascript } from '@codemirror/lang-javascript';
import { bracketMatching, foldGutter, HighlightStyle, indentOnInput, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import {
  createIcons, ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Bug, Cable, ChevronDown,
  ChevronRight, CircleCheck, CircleHelp, CircleX, Code2, Download, FlaskConical, Globe,
  Layers3, LayoutDashboard, Lightbulb, ListTodo, Menu, Monitor, MousePointer2,
  PanelsTopLeft, Play, Radio, RotateCcw, ScanLine, Smartphone, Terminal, Timer, X,
} from 'lucide';
import { groups, lessons, references, sample } from './lessons.js';

const icons = {
  ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Bug, Cable, ChevronDown, ChevronRight,
  CircleCheck, CircleHelp, CircleX, Code2, Download, FlaskConical, Globe, Layers3,
  LayoutDashboard, Lightbulb, ListTodo, Menu, Monitor, MousePointer2, PanelsTopLeft,
  Play, Radio, RotateCcw, ScanLine, Smartphone, Terminal, Timer, X,
};
const icon = (name, className = '') => '<i data-lucide="' + name + '" class="' + className + '" aria-hidden="true"></i>';
const docs = 'https://playwright.dev/docs/';
const app = document.querySelector('#app');
const get = selector => document.querySelector(selector);
const drawIcons = () => createIcons({ icons, attrs: { 'stroke-width': 1.7 } });
function saved(key, fallback) {
  try { return JSON.parse(localStorage.getItem('pwlab-' + key)) ?? fallback; }
  catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem('pwlab-' + key, JSON.stringify(value)); }
  catch { /* The current tab still works with browser storage disabled. */ }
}
const browsers = { chromium: 'Chromium', firefox: 'Firefox', webkit: 'WebKit' };
let engine = saved('browser', 'chromium');
if (!Object.hasOwn(browsers, engine)) engine = 'chromium';
const savedProgress = saved('progress', []);
const completed = new Set(Array.isArray(savedProgress) ? lessons.filter(lesson => savedProgress.includes(lesson.id)).map(lesson => lesson.id) : []);
const runs = new Map();
const inFlight = new Set();
const drafts = new Map();
let key;
let editor;
let traceUrl;

function sidebar() {
  const navLink = (id, name, symbol, ends = false) => {
    const active = id === key;
    return '<a class="nav-link' + (active ? ' active' : '') + '" href="#' + id + '"' +
      (active ? ' aria-current="page"' : '') + '>' + icon(symbol) + '<span>' + name + '</span>' +
      (completed.has(id) ? icon('CircleCheck', 'nav-end nav-done') : ends && active ? icon('ChevronRight', 'nav-end') : '') + '</a>';
  };
  get('#sidebar-content').innerHTML =
    '<nav aria-label="Workspace"><p class="nav-label">Workspace</p>' +
    navLink('overview', 'Overview', 'LayoutDashboard', true) +
    navLink('playground', 'Playground', 'FlaskConical', true) +
    '</nav><nav class="course-nav" aria-label="Learning path"><p class="nav-label">Learning path</p>' +
    groups.map(group => '<section class="nav-group"><h2>' + group.title + '</h2>' +
      group.lessons.map(lesson => navLink(lesson.id, lesson.title, lesson.icon, true)).join('') + '</section>').join('') +
    '</nav>';
  get('#progress').innerHTML =
    '<div class="progress-title">' + icon('BookOpen') + '<span>Course progress</span><strong>' + completed.size + '/' + lessons.length + '</strong></div>' +
    '<progress value="' + completed.size + '" max="' + lessons.length + '" aria-label="Course progress"></progress>' +
    '<p>' + (completed.size === lessons.length ? 'Learning path complete' : completed.size + ' of ' + lessons.length + ' lessons completed') + '</p>';
}

function shell() {
  app.innerHTML = '<a href="#main" class="skip-link">Skip to content</a>' +
    '<aside id="sidebar" class="sidebar"><a class="brand" href="#playground">' +
      '<span class="brand-icon">' + icon('Terminal') + '</span><span>Playwright<span class="brand-accent"> Lab</span></span>' +
      '</a><div id="sidebar-content"></div><div id="progress"></div></aside>' +
    '<button type="button" class="nav-scrim" id="nav-scrim" aria-label="Close navigation" hidden></button>' +
    '<div class="main-shell"><header class="topbar"><div class="breadcrumbs">' +
      '<button type="button" class="icon-button mobile-menu" id="mobile-menu" aria-label="Toggle navigation" aria-expanded="false" aria-controls="sidebar">' + icon('Menu') + '</button>' +
      '<span class="breadcrumb-root">Workspace</span>' + icon('ChevronRight', 'breadcrumb-arrow') + '<span id="breadcrumb-current"></span></div>' +
      '<a class="top-docs" href="' + docs + 'intro" target="_blank" rel="noreferrer">' + icon('BookOpen') +
      '<span>Playwright Docs</span>' + icon('ArrowUpRight', 'external-icon') + '</a></header>' +
    '<main id="main" tabindex="-1"></main></div>';
  get('.skip-link').addEventListener('click', event => {
    event.preventDefault();
    get('#main').focus();
  });
  function setMenu(open) {
    get('#sidebar').classList.toggle('is-open', open);
    get('#mobile-menu').setAttribute('aria-expanded', String(open));
    get('#nav-scrim').hidden = !open;
  }
  get('#mobile-menu').addEventListener('click', () => setMenu(get('#mobile-menu').getAttribute('aria-expanded') === 'false'));
  get('#nav-scrim').addEventListener('click', () => {
    setMenu(false);
    get('#mobile-menu').focus();
  });
  get('#sidebar').addEventListener('click', event => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !get('#nav-scrim').hidden) {
      setMenu(false);
      get('#mobile-menu').focus();
    }
  });
}

function hero() {
  const next = lessons.find(lesson => !completed.has(lesson.id)) ?? lessons[0];
  return '<section class="hero"><div class="hero-art" aria-hidden="true"></div><div class="hero-content">' +
    '<div class="hero-eyebrow"><span></span> INTERACTIVE LEARNING LAB</div>' +
    '<h1>Learn Playwright.<br><em>One test at a time.</em></h1>' +
    '<p>Write, run, and debug real browser tests through short lessons and a hands-on playground.</p>' +
    '<a href="#' + next.id + '" class="hero-action">' + icon('BookOpen') +
    (completed.size ? 'Continue learning' : 'Start learning') + icon('ArrowRight') + '</a></div></section>';
}

function overview() {
  return '<section class="overview-intro"><p class="section-kicker">' + icon('BookOpen') + ' Learning path</p>' +
    '<h1>Learn Playwright by doing</h1><p>Work through 12 exercises on the Task Board, then keep exploring with the Playwright guides.</p>' +
    '<a href="#playground" class="secondary-button">' + icon('FlaskConical') + ' Open playground</a></section>' +
    groups.map(group => '<section class="overview-group"><h2>' + group.title + '</h2><div class="lesson-grid">' +
      group.lessons.map(lesson => '<a class="lesson-tile" href="#' + lesson.id + '"><span class="tile-icon">' + icon(lesson.icon) +
        '</span><h3>' + lesson.title + '</h3><p>' + lesson.goal + '</p>' + icon(completed.has(lesson.id) ? 'CircleCheck' : 'ArrowRight', 'tile-arrow') + '</a>').join('') +
      '</div></section>').join('') +
    '<section class="overview-group"><h2>Keep exploring</h2><div class="reference-grid">' +
      references.map(item => '<a href="' + docs + item.path + '" target="_blank" rel="noreferrer"><strong>' + item.title + '</strong>' +
        icon('ArrowUpRight') + '<span>' + item.detail + '</span></a>').join('') + '</div></section>';
}

function lessonHeader(lesson) {
  const index = lessons.indexOf(lesson);
  const prev = lessons[index - 1];
  const next = lessons[index + 1];
  return '<section class="lesson-brief"><div class="lesson-meta"><span class="tile-icon">' + icon(lesson.icon) +
    '</span><span>Lesson ' + (index + 1) + ' of ' + lessons.length + '</span><div class="lesson-pager">' +
    (prev ? '<a class="icon-button" aria-label="Previous lesson" title="Previous lesson" href="#' + prev.id + '">' + icon('ArrowLeft') + '</a>' : '') +
    (next ? '<a class="icon-button" aria-label="Next lesson" title="Next lesson" href="#' + next.id + '">' + icon('ArrowRight') + '</a>' : '') +
    '</div></div><h1>' + lesson.title + '</h1><p>' + lesson.summary + '</p>' +
    '<div class="lesson-goal"><strong>Try it</strong><span>' + lesson.goal + '</span></div>' +
    '<div class="lesson-actions"><button type="button" class="secondary-button" id="hint-button" aria-expanded="false" aria-controls="lesson-hint">' +
      icon('Lightbulb') + ' Hint</button><button type="button" class="secondary-button" id="solution-button">' + icon('Code2') + ' Load solution</button>' +
      '<a class="lesson-docs" href="' + docs + lesson.docs + '" target="_blank" rel="noreferrer">Read the guide ' +
      icon('ArrowUpRight') + '</a></div><p class="lesson-hint" id="lesson-hint" hidden>' + lesson.hint + '</p></section>';
}

function workspace(lesson) {
  const lessonTitle = lesson ? 'Exercise' : 'Playground';
  return '<section class="work-section" aria-labelledby="workspace-heading"><div class="section-bar">' +
    '<div class="section-heading"><div class="section-icon">' + icon('FlaskConical') + '</div><div>' +
    '<h2 id="workspace-heading">' + lessonTitle + '</h2><p>Edit a test and run it in a real browser.</p></div></div>' +
    '<div class="toolbar"><label class="engine-select" title="Browser engine">' + icon('Globe') +
    '<select id="browser" aria-label="Browser engine">' + Object.entries(browsers).map(([value, label]) =>
      '<option value="' + value + '"' + (value === engine ? ' selected' : '') + '>' + label + '</option>').join('') +
    '</select>' + icon('ChevronDown', 'select-chevron') + '</label>' +
    '<button id="run" type="button" class="run-button">' + icon('Play') + '<span>Run test</span></button></div></div>' +
    '<div class="workbench"><section class="editor-pane" aria-label="Test editor"><header class="pane-header">' +
    '<div class="file-tab"><span class="js-icon">JS</span><span>exercise.spec.js</span></div>' +
    '<button class="icon-button editor-reset" type="button" id="reset-code" title="Reset editor" aria-label="Reset editor">' +
    icon('RotateCcw') + '</button></header><div id="editor"></div><footer class="editor-footer"><span>JavaScript</span>' +
    '<label class="trace-check"><input type="checkbox" id="trace"' + (lesson?.trace ? ' checked' : '') + '> Record trace</label></footer></section>' +
    '<section class="preview-pane" aria-label="Practice browser"><header class="pane-header preview-header">' +
    '<div class="preview-switch"><button type="button" aria-pressed="true" id="live-tab">' + icon('Monitor') + ' Live preview</button>' +
    '<button type="button" aria-pressed="false" id="shot-tab" disabled>Last run</button></div>' +
    '<button class="icon-button" id="reload-preview" type="button" title="Reload practice board" aria-label="Reload practice board">' + icon('RotateCcw') + '</button></header>' +
    '<div class="preview-browser"><div class="browser-bar"><span class="browser-dots" aria-hidden="true"><i></i><i></i><i></i></span>' +
    '<span class="browser-address">' + icon('Globe') + ' /practice.html</span><span class="browser-spacer"></span></div>' +
    '<iframe id="practice" src="/practice.html" title="Interactive Task Board"></iframe>' +
    '<div class="screenshot" id="screenshot" hidden><img alt="Screenshot from the last Playwright test run"></div></div></section></div>' +
    '<section class="results" aria-labelledby="results-heading"><header><h3 id="results-heading">' + icon('Terminal') +
    ' Test output</h3><span id="result-state" role="status"></span></header><div id="run-result"></div></section>' +
    '<details class="playground-help"><summary>' + icon('CircleHelp') + ' What can I run here?</summary>' +
    '<p>Run one JavaScript test against the Task Board. The lab supports the Playwright methods used in the lessons, including locators, assertions, contexts, frames, API requests, and local network mocks. Use the full Playwright runner for other sites, npm packages, advanced JavaScript, and larger suites.</p></details></section>';
}

const editorTheme = EditorView.theme({
  '&': { height: '100%', backgroundColor: '#15181e', color: '#d5dfec', fontSize: '13px' },
  '.cm-scroller': { fontFamily: '"JetBrains Mono", monospace', lineHeight: '1.72' },
  '.cm-content': { padding: '12px 0 17px', caretColor: '#78e6b4' },
  '.cm-line': { padding: '0 13px' },
  '.cm-gutters': { background: '#15181e', color: '#737e8e', border: 'none' },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 8px 0 12px' },
  '.cm-foldGutter': { width: '14px', color: '#7d8797' },
  '.cm-activeLine, .cm-activeLineGutter': { background: '#1c222b' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': { background: '#2c4a52' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#78e6b4' },
  '&.cm-focused': { outline: 'none' },
}, { dark: true });
const syntax = HighlightStyle.define([
  { tag: [tags.keyword, tags.definitionKeyword, tags.moduleKeyword], color: '#c4a6f7' },
  { tag: [tags.string, tags.special(tags.string)], color: '#a5d6a9' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: '#8dc4ff' },
  { tag: [tags.number, tags.bool, tags.null], color: '#eac899' },
  { tag: [tags.comment], color: '#8a94a6', fontStyle: 'italic' },
  { tag: [tags.brace, tags.paren, tags.squareBracket, tags.punctuation], color: '#9faaba' },
]);

function draft(id, starter) {
  if (!drafts.has(id)) {
    const value = saved('draft-' + id, starter);
    drafts.set(id, typeof value === 'string' ? value : starter);
  }
  return drafts.get(id);
}

function editCode(code) {
  editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: code }, selection: { anchor: 0 } });
  editor.focus();
}

function selectPreview(shot) {
  const available = Boolean(get('#screenshot img').getAttribute('src'));
  const showShot = shot && available;
  get('#practice').hidden = showShot;
  get('#screenshot').hidden = !showShot;
  get('#live-tab').setAttribute('aria-pressed', String(!showShot));
  get('#shot-tab').setAttribute('aria-pressed', String(showShot));
}

function updateRun() {
  const result = runs.get(key);
  const running = inFlight.has(key);
  const run = get('#run');
  const resultBox = get('#run-result');
  const state = get('#result-state');
  run.disabled = running;
  run.querySelector('span').textContent = running ? 'Running…' : 'Run test';
  state.className = '';
  resultBox.replaceChildren();
  if (traceUrl) {
    URL.revokeObjectURL(traceUrl);
    traceUrl = undefined;
  }
  const image = get('#screenshot img');
  if (result?.screenshot) image.src = result.screenshot;
  else image.removeAttribute('src');
  get('#shot-tab').disabled = !result?.screenshot;
  selectPreview(Boolean(!running && result?.screenshot));
  if (running || !result) {
    state.textContent = running ? 'Running in ' + browsers[engine] : 'Ready';
    resultBox.innerHTML = '<p class="result-empty">' +
      (running ? 'Launching the browser and running your test…' : 'Run the test to see results here.') + '</p>';
    return;
  }
  const passed = result.status === 'passed';
  state.className = passed ? 'passed' : 'failed';
  state.textContent = (passed ? 'Passed' : 'Failed') + (result.duration ? ' · ' + (result.duration / 1000).toFixed(1) + 's' : '');
  const top = document.createElement('div');
  top.className = 'result-summary ' + state.className;
  top.innerHTML = icon(passed ? 'CircleCheck' : 'CircleX');
  const title = document.createElement('strong');
  title.textContent = result.title || 'Playground test';
  top.append(title);
  if (result.engine) {
    const browser = document.createElement('span');
    browser.className = 'result-browser';
    browser.textContent = browsers[result.engine];
    top.append(browser);
  }
  if (result.trace) {
    const bytes = Uint8Array.from(atob(result.trace), char => char.charCodeAt(0));
    traceUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
    const download = document.createElement('a');
    download.className = 'trace-download';
    download.href = traceUrl;
    download.download = 'trace.zip';
    download.innerHTML = icon('Download') + ' Download trace';
    top.append(download);
  }
  resultBox.append(top);
  if (result.error) {
    const error = document.createElement('pre');
    error.className = 'run-error';
    error.textContent = (result.line ? 'Line ' + result.line + ' — ' : '') + result.error;
    resultBox.append(error);
  }
  if (result.traceError) {
    const error = document.createElement('p');
    error.className = 'run-error';
    error.textContent = result.traceError;
    resultBox.append(error);
  }
  if (result.lessonFeedback) {
    const feedback = document.createElement('p');
    feedback.className = 'result-empty';
    feedback.textContent = result.lessonFeedback;
    resultBox.append(feedback);
  }
  if (result.steps?.length) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = result.steps.length + (result.steps.length === 1 ? ' recorded step' : ' recorded steps');
    details.className = 'run-steps';
    const list = document.createElement('ol');
    for (const step of result.steps) {
      const row = document.createElement('li');
      row.className = step.status;
      row.innerHTML = icon(step.status === 'passed' ? 'CircleCheck' : 'CircleX');
      row.append('Line ' + step.line + ' · ' + step.name);
      list.append(row);
    }
    details.append(summary, list);
    resultBox.append(details);
  }
  drawIcons();
}

async function runTest(lesson) {
  const id = key;
  if (inFlight.has(id)) return;
  const selected = engine;
  const code = editor.state.doc.toString();
  const trace = get('#trace').checked;
  inFlight.add(id);
  updateRun();
  let result;
  try {
    const response = await fetch('/api/run', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, engine: selected, trace }),
    });
    result = await response.json();
    if (!response.ok) result.status = 'failed';
  } catch {
    result = { status: 'failed', error: 'Could not reach the local test runner. Check that the lab server is running and try again.' };
  } finally {
    inFlight.delete(id);
  }
  result.engine = selected;
  runs.set(id, result);
  if (result.status === 'passed' && lesson) {
    if (result.steps.some(step => /^to[A-Z]/.test(step.name))) {
      completed.add(lesson.id);
      save('progress', [...completed]);
      sidebar();
    } else if (!completed.has(lesson.id)) {
      result.lessonFeedback = 'Add a passing assertion to complete the lesson.';
    }
  }
  if (key === id) updateRun();
  drawIcons();
}

function attachWorkbench(lesson) {
  const id = key;
  const starter = lesson?.starter ?? sample;
  editor = new EditorView({
    parent: get('#editor'),
    state: EditorState.create({
      doc: draft(id, starter),
      extensions: [
        lineNumbers(), foldGutter(), drawSelection(), highlightActiveLine(), highlightActiveLineGutter(), EditorView.lineWrapping,
        history(), bracketMatching(), indentOnInput(), keymap.of([...defaultKeymap, ...historyKeymap]),
        javascript(), editorTheme, syntaxHighlighting(syntax),
        EditorView.contentAttributes.of({ 'aria-label': 'JavaScript test code', spellcheck: 'false' }),
        EditorView.updateListener.of(update => {
          if (!update.docChanged) return;
          const value = update.state.doc.toString();
          drafts.set(id, value);
          save('draft-' + id, value);
        }),
      ],
    }),
  });
  get('#run').addEventListener('click', () => runTest(lesson));
  get('#browser').addEventListener('change', event => {
    engine = event.target.value;
    save('browser', engine);
  });
  get('#reset-code').addEventListener('click', () => editCode(starter));
  get('#live-tab').addEventListener('click', () => selectPreview(false));
  get('#shot-tab').addEventListener('click', () => selectPreview(true));
  get('#reload-preview').addEventListener('click', () => {
    selectPreview(false);
    get('#practice').src = '/practice.html';
  });
  if (lesson) {
    get('#hint-button').addEventListener('click', event => {
      const hint = get('#lesson-hint');
      hint.hidden = !hint.hidden;
      event.currentTarget.setAttribute('aria-expanded', String(!hint.hidden));
    });
    get('#solution-button').addEventListener('click', () => editCode(lesson.solution));
  }
  updateRun();
}

function render() {
  const hash = location.hash.slice(1);
  const lesson = lessons.find(item => item.id === hash);
  key = lesson?.id ?? (hash === 'overview' ? 'overview' : 'playground');
  const label = lesson?.title ?? (key === 'overview' ? 'Overview' : 'Playground');
  get('#breadcrumb-current').textContent = label;
  document.title = label + ' · Playwright Lab';
  sidebar();
  editor?.destroy();
  editor = undefined;
  if (traceUrl) {
    URL.revokeObjectURL(traceUrl);
    traceUrl = undefined;
  }
  get('#main').innerHTML = key === 'overview' ? overview() : (lesson ? lessonHeader(lesson) : hero()) + workspace(lesson);
  if (key !== 'overview') attachWorkbench(lesson);
  drawIcons();
}

shell();
render();
window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
  get('#main').focus({ preventScroll: true });
});
document.addEventListener('keydown', event => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && editor) {
    event.preventDefault();
    get('#run').click();
  }
});
