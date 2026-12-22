const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '../../src/Zoorce.Web.UI.Layout/wwwroot/js/zoorce-layout.js'), 'utf8');

function createPage(blocked, initialMode = 'dark', withIcon = true) {
  const events = [];
  const storage = new Map();
  const root = { dataset: { zoorceTheme: initialMode } };
  const icon = { textContent: '' };
  const label = { textContent: '' };
  const button = { attributes: {}, listeners: {}, setAttribute(name, value) { this.attributes[name] = value; }, querySelector() { return withIcon ? icon : null; }, addEventListener(name, handler) { this.listeners[name] = handler; } };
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
  return { window, root, events, storage, button, label, icon };
}

test('theme changes persist the canonical mode and notify consumers once', () => {
  const page = createPage(false);
  page.window.Zoorce.setTheme('light');
  assert.equal(page.root.dataset.zoorceTheme, 'light');
  assert.equal(page.storage.get('zoorce-theme'), 'light');
  assert.equal(page.label.textContent, 'Theme: Light');
  assert.equal(page.button.attributes['aria-label'], 'Switch to dark mode');
  assert.equal(page.events.filter(event => event.type === 'zoorce:theme-change').length, 1);
});

test('blocked storage does not interrupt mode controls or lifecycle events', () => {
  const page = createPage(true);
  assert.doesNotThrow(() => page.button.listeners.click());
  assert.equal(page.root.dataset.zoorceTheme, 'light');
  assert.equal(page.button.attributes['aria-pressed'], 'false');
  assert.equal(page.events[0].detail.mode, 'light');
});

for (const initialMode of ['dark', 'light']) {
  test(`theme control identifies current ${initialMode} mode and its separate action before interaction`, () => {
    const page = createPage(false, initialMode);
    assert.equal(page.label.textContent, initialMode === 'dark' ? 'Theme: Dark' : 'Theme: Light');
    assert.equal(page.button.attributes['aria-pressed'], String(initialMode === 'dark'));
    const action = initialMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    assert.equal(page.button.attributes['aria-label'], action);
    assert.equal(page.button.attributes.title, action);
    assert.equal(page.button.attributes['data-z-tooltip-text'], action);
    assert.equal(page.icon.textContent, initialMode === 'dark' ? '◐' : '☼');
    assert.equal(page.events.length, 0);
  });
}

test('repeated theme changes keep visible current mode and action synchronized without an optional icon', () => {
  const page = createPage(false, 'light', false);
  page.button.listeners.click();
  assert.equal(page.label.textContent, 'Theme: Dark');
  assert.equal(page.button.attributes.title, 'Switch to light mode');
  assert.equal(page.button.attributes['data-z-tooltip-text'], 'Switch to light mode');
  page.button.listeners.click();
  assert.equal(page.label.textContent, 'Theme: Light');
  assert.equal(page.button.attributes.title, 'Switch to dark mode');
  assert.equal(page.button.attributes['data-z-tooltip-text'], 'Switch to dark mode');
  assert.equal(page.events.filter(event => event.type === 'zoorce:theme-change').length, 2);
});
