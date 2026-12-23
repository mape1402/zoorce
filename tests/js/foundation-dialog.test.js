const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../../src/Zoorce.Web.UI.Foundation/wwwroot/js/zoorce-foundation-controls.js'), 'utf8');
const formStateSource = fs.readFileSync(path.join(__dirname, '../../src/Zoorce.Web.UI.Foundation/wwwroot/js/zoorce-foundation-form-state.js'), 'utf8');

function dialogPage() {
  const document = { activeElement: null, querySelectorAll: selector => selector === '[data-z-component-dialog]' ? [root] : [], addEventListener() {} };
  class Element { focus() { document.activeElement = this; } }
  const make = (kind, visible = true) => Object.assign(new Element(), { kind, tabIndex: 0, closest() { return null; }, getClientRects() { return visible ? [{}] : []; } });
  const input = make('input'), hiddenStep = make('button', false), last = make('textarea');
  const panel = Object.assign(new Element(), {
    querySelectorAll(selector) { return [input, hiddenStep, last].filter(item => selector.includes(item.kind)); },
    contains(element) { return [input, hiddenStep, last].includes(element); }
  });
  const handlers = {};
  const root = { id: 'test', hidden: true, dataset: {}, querySelector() { return panel; }, querySelectorAll() { return []; }, addEventListener(name, callback) { handlers[name] = callback; }, dispatchEvent() {} };
  vm.runInNewContext(formStateSource + source, { document, window: {}, HTMLElement: Element, CustomEvent: class {}, getComputedStyle: () => ({ visibility: 'visible' }) });
  const opener = make('button');
  root.open(opener);
  return { root, panel, input, last, opener, document, key(key, shiftKey = false) { let prevented = false; handlers.keydown({ key, shiftKey, preventDefault() { prevented = true; }, stopPropagation() {} }); return prevented; } };
}

for (const reverse of [false, true]) {
  test(`initial ${reverse ? 'reverse' : 'forward'} tab stays inside a form dialog`, () => {
    const p = dialogPage();
    assert.equal(p.document.activeElement, p.panel);
    assert.equal(p.key('Tab', reverse), true);
    assert.equal(p.document.activeElement, reverse ? p.last : p.input);
  });
}

test('input and textarea boundary navigation wraps past hidden wizard steps', () => {
  const p = dialogPage();
  p.input.focus();
  assert.equal(p.key('Tab', true), true);
  assert.equal(p.document.activeElement, p.last);
  assert.equal(p.key('Tab'), true);
  assert.equal(p.document.activeElement, p.input);
});

test('Escape dismisses the workflow and returns focus to its opener', () => {
  const p = dialogPage();
  p.key('Escape');
  assert.equal(p.root.hidden, true);
  assert.equal(p.document.activeElement, p.opener);
});

test('closing an already hidden workflow does not steal focus from another control', () => {
  const p = dialogPage();
  p.root.close();
  p.input.focus();
  p.root.close();
  assert.equal(p.document.activeElement, p.input);
});
