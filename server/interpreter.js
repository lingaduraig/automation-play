import ts from 'typescript';

const fixtures = new Set(['page', 'context', 'browser', 'request']);
const blockedNames = new Set(['__proto__', 'constructor', 'prototype']);
const maxSteps = 280;

export class LessonError extends Error {
  constructor(message, line) {
    super(message);
    this.line = line;
  }
}

export function parseTest(code) {
  const file = ts.createSourceFile('exercise.spec.js', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const lineOf = node => file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;
  const fail = (node, message) => { throw new LessonError(message, lineOf(node)); };
  if (file.parseDiagnostics.length) {
    const diagnostic = file.parseDiagnostics[0];
    const line = file.getLineAndCharacterOfPosition(diagnostic.start).line + 1;
    throw new LessonError(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'), line);
  }

  const statements = [...file.statements];
  const importLine = statements.shift();
  const clause = importLine?.importClause;
  if (!importLine || !ts.isImportDeclaration(importLine) || importLine.moduleSpecifier.text !== '@playwright/test'
    || clause?.name || !clause?.namedBindings || !ts.isNamedImports(clause.namedBindings)
    || clause.namedBindings.elements.some(item => item.propertyName || !['test', 'expect'].includes(item.name.text))
    || !clause.namedBindings.elements.some(item => item.name.text === 'test')) {
    throw new LessonError("Start with import { test, expect } from '@playwright/test'.", 1);
  }

  const declaration = statements[0];
  const call = declaration?.expression;
  if (statements.length !== 1 || !ts.isExpressionStatement(declaration) || !call || !ts.isCallExpression(call)
    || !ts.isIdentifier(call.expression) || call.expression.text !== 'test' || call.arguments.length !== 2) {
    throw new LessonError('Write one test(title, async ({ page }) => { … }) in the editor.', 2);
  }

  const [title, callback] = call.arguments;
  const binding = callback.parameters?.[0]?.name;
  if (!ts.isStringLiteral(title) || !title.text.trim() || !ts.isArrowFunction(callback)
    || !callback.modifiers?.some(item => item.kind === ts.SyntaxKind.AsyncKeyword) || !ts.isBlock(callback.body)
    || callback.parameters.length > 1 || (binding && !ts.isObjectBindingPattern(binding))) {
    fail(call, 'Give the test a name and use an async arrow function with fixture names in braces.');
  }

  const names = binding?.elements.map(item => {
    if (item.dotDotDotToken || item.propertyName || item.initializer || !ts.isIdentifier(item.name) || !fixtures.has(item.name.text)) {
      fail(item, 'Use a supported fixture: page, context, browser or request.');
    }
    return item.name.text;
  }) ?? [];

  return { title: title.text.slice(0, 160), body: callback.body, names, lineOf, fail };
}

export function createInterpreter(test, output, deadline) {
  const capabilities = new WeakMap();
  const callbacks = new WeakMap();
  let steps = 0;

  function capability(methods, properties = {}) {
    const handle = Object.create(null);
    capabilities.set(handle, { methods, properties });
    return handle;
  }

  function typeCheckedCallback(handle, argument) {
    const callback = callbacks.get(handle);
    if (!callback) throw new Error('Use an async arrow function for the route handler.');
    return callback(argument);
  }

  async function value(node, scope, allowAsync = false) {
    if (++steps > maxSteps || Date.now() >= deadline) test.fail(node, 'This test exceeded the playground run limit.');
    if (ts.isAwaitExpression(node)) return value(node.expression, scope, true);
    if (ts.isParenthesizedExpression(node)) return value(node.expression, scope, allowAsync);
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
    if (ts.isNumericLiteral(node)) return Number(node.text);
    if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
    if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
    if (node.kind === ts.SyntaxKind.NullKeyword) return null;
    if (ts.isIdentifier(node)) {
      if (!scope.has(node.text)) test.fail(node, 'Unknown name: ' + node.text);
      return scope.get(node.text);
    }
    if (ts.isArrayLiteralExpression(node)) {
      const items = [];
      for (const item of node.elements) items.push(await value(item, scope));
      return items;
    }
    if (ts.isObjectLiteralExpression(node)) {
      const data = Object.create(null);
      for (const item of node.properties) {
        if (!ts.isPropertyAssignment(item) || !(ts.isIdentifier(item.name) || ts.isStringLiteral(item.name)) || blockedNames.has(item.name.text)) {
          test.fail(item, 'Use plain option names and values inside { … }.');
        }
        data[item.name.text] = await value(item.initializer, scope);
      }
      return data;
    }
    if (ts.isArrowFunction(node) && ts.isBlock(node.body) && node.parameters.length === 1
      && node.modifiers?.some(item => item.kind === ts.SyntaxKind.AsyncKeyword)
      && ts.isIdentifier(node.parameters[0].name) && !node.parameters[0].initializer && !node.parameters[0].dotDotDotToken) {
      const handle = Object.create(null);
      callbacks.set(handle, argument => statements(node.body, new Map([...scope, [node.parameters[0].name.text, argument]])));
      return handle;
    }
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const object = await value(node.expression, scope);
      const name = ts.isPropertyAccessExpression(node) ? node.name.text : await value(node.argumentExpression, scope);
      const exposed = capabilities.get(object);
      if (typeof name !== 'string' && typeof name !== 'number') test.fail(node, 'Use a field name or a numeric array index.');
      if (exposed && Object.hasOwn(exposed.properties, name)) return exposed.properties[name]();
      if (object && typeof object === 'object' && !exposed && !callbacks.has(object)
        && !blockedNames.has(String(name)) && Object.hasOwn(object, name)) return object[name];
      test.fail(node, 'This field is unavailable: ' + name);
    }
    if (ts.isCallExpression(node)) {
      let method;
      let name;
      if (ts.isPropertyAccessExpression(node.expression)) {
        const receiver = await value(node.expression.expression, scope);
        name = node.expression.name.text;
        const methods = capabilities.get(receiver)?.methods;
        if (methods && Object.hasOwn(methods, name)) method = methods[name];
      } else if (ts.isIdentifier(node.expression) && node.expression.text === 'expect') {
        name = 'expect';
        method = { call: scope.get('expect') };
      }
      if (!method) test.fail(node, 'This call is unavailable in the playground: ' + (name ?? node.expression.getText()));
      if (method.async && !allowAsync) test.fail(node, 'Add await before ' + name + '().');
      const args = [];
      for (const arg of node.arguments) args.push(await value(arg, scope));
      if (method.async && method.log !== false) {
        try {
          const result = await method.call(...args);
          output.push({ name: name + '()', line: test.lineOf(node), status: 'passed' });
          return result;
        } catch (error) {
          output.push({ name: name + '()', line: test.lineOf(node), status: 'failed' });
          if (error instanceof LessonError) throw error;
          test.fail(node, error.message);
        }
      }
      return method.call(...args);
    }
    test.fail(node, 'This JavaScript expression is unavailable in the playground.');
  }

  async function statements(block, scope) {
    for (const node of block.statements) {
      try {
        if (ts.isExpressionStatement(node)) {
          await value(node.expression, scope);
        } else if (ts.isVariableStatement(node) && (node.declarationList.flags & ts.NodeFlags.Const)) {
          for (const item of node.declarationList.declarations) {
            if (!ts.isIdentifier(item.name) || !item.initializer) test.fail(item, 'Declare a local value with const name = ….');
            scope.set(item.name.text, await value(item.initializer, scope));
          }
        } else {
          test.fail(node, 'Use Playwright calls, assertions or const declarations inside the test.');
        }
      } catch (error) {
        if (error instanceof LessonError) throw error;
        test.fail(node, error.message);
      }
    }
  }

  return {
    capability, typeCheckedCallback,
    run: (values, expect) => statements(test.body, new Map([...test.names.map(name => [name, values[name]]), ['expect', expect]])),
  };
}
