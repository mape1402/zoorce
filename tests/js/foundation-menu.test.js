const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../src/Zoorce.Web.UI.Foundation/wwwroot/js/zoorce-foundation-controls.js'), 'utf8');

function createMenu() {
  const handlers = {};
  const attributes = new Map();
  const item = { focus() { item.focused = true; } };
  const popover = { hidden: true, setAttribute(name) { if (name === 'hidden') this.hidden = true; }, querySelectorAll() { return [item]; } };
  const trigger = { addEventListener(name, handler) { handlers[name] = handler; }, setAttribute(name, value) { attributes.set(name, value); } };
  const root = {
    querySelector(selector) { return selector === '[data-z-menu-trigger]' ? trigger : popover; },
    addEventListener() {}
  };
  return { root, popover, attributes, item, click() { handlers.click(); } };
}

function initialize(menus) {
  vm.runInNewContext(source, {
    document: {
      querySelectorAll(selector) { return selector === '[data-z-dropdown-menu]' ? menus.map(menu => menu.root) : []; },
      addEventListener() {}
    }
  });
}

test('opening a menu keeps its accessible expanded state and focuses its first native action', () => {
  const menu = createMenu();
  initialize([menu]);
  menu.click();
  assert.equal(menu.popover.hidden, false);
  assert.equal(menu.attributes.get('aria-expanded'), 'true');
  assert.equal(menu.item.focused, true);
});

test('opening another menu closes the previous menu and preserves the new expanded state', () => {
  const first = createMenu();
  const second = createMenu();
  initialize([first, second]);
  first.click();
  second.click();
  assert.equal(first.popover.hidden, true);
  assert.equal(first.attributes.get('aria-expanded'), 'false');
  assert.equal(second.popover.hidden, false);
  assert.equal(second.attributes.get('aria-expanded'), 'true');
});
