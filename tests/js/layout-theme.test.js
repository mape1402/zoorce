const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '../../src/Zoorce.Web.UI.Layout/wwwroot/js/zoorce-layout.js'), 'utf8');

function createPage(blocked) {
  const events = [];
  const storage = new Map();
  const root = { dataset: { zoorceTheme: 'dark' } };
  const icon = { textContent: '' };
  const label = { textContent: '' };
  const button = { attributes: {}, listeners: {}, setAttribute(name, value) { this.attributes[name] = value; }, querySelector() { return icon; }, addEventListener(name, handler) { this.listeners[name] = handler; } };
  const document = {
    documentElement: root,
    querySelector() { return null; },
    querySelectorAll(selector) { return selector === '[data-z-theme-toggle]' ? [button] : selector === '[data-z-theme-label]' ? [label] : []; },
    addEventListener() {}, dispatchEvent(event) { events.push(event); }
  };
  const window = { matchMedia() { return { matches: true, addEventListener() {} }; }, addEventListener() {}, location: { pathname: '/', hash: '' } };
  const localStorage = {
    getItem(key) { if (blocked) throw new Error('Storage denied'); return storage.get(key) ?? null; },
    setItem(key, value) { if (blocked) throw new Error('Storage denied'); storage.set(key, value); }
  };
  vm.runInNewContext(script, { document, window, localStorage, CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } } });
  return { window, root, events, storage, button, label };
}

test('theme changes persist the canonical mode and notify consumers once', () => {
  const page = createPage(false);
  page.window.Zoorce.setTheme('light');
  assert.equal(page.root.dataset.zoorceTheme, 'light');
  assert.equal(page.storage.get('zoorce-theme'), 'light');
  assert.equal(page.label.textContent, 'Dark');
  assert.equal(page.events.filter(event => event.type === 'zoorce:theme-change').length, 1);
});

test('blocked storage does not interrupt mode controls or lifecycle events', () => {
  const page = createPage(true);
  assert.doesNotThrow(() => page.button.listeners.click());
  assert.equal(page.root.dataset.zoorceTheme, 'light');
  assert.equal(page.button.attributes['aria-pressed'], 'false');
  assert.equal(page.events[0].detail.mode, 'light');
});
