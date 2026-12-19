const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../src/Zoorce.Web.UI.Foundation/wwwroot/js/zoorce-foundation-controls.js'), 'utf8');

function createMenu(itemCount = 1) {
  const handlers = {};
  const rootHandlers = {};
  const attributes = new Map();
  const items = Array.from({ length: itemCount }, () => {
    const item = { focus() { item.focused = true; }, click() { item.clicks = (item.clicks || 0) + 1; },
      closest(selector) { return selector === '[hidden]' ? null : item; }, getAttribute() { return null; } };
    return item;
  });
  const popover = { hidden: true, setAttribute(name) { if (name === 'hidden') this.hidden = true; }, querySelectorAll() { return items; } };
  const trigger = { focus() { trigger.focused = true; }, addEventListener(name, handler) { handlers[name] = handler; }, setAttribute(name, value) { attributes.set(name, value); } };
  const root = {
    querySelector(selector) { return selector === '[data-z-menu-trigger]' ? trigger : popover; },
    addEventListener(name, handler) { rootHandlers[name] = handler; }
  };
  return { root, popover, attributes, item: items[0], items, trigger, click() { handlers.click(); },
    key(key, target = items[0]) {
      let prevented = false;
      rootHandlers.keydown({ key, target, preventDefault() { prevented = true; } });
      return prevented;
    } };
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

for (const key of ['Enter', ' ']) {
  test(`${key} activates the focused native menu action exactly once`, () => {
    const menu = createMenu();
    initialize([menu]);
    menu.click();
    assert.equal(menu.key(key), true);
    assert.equal(menu.item.clicks, 1);
  });
}

test('arrow and boundary keys move through available menu entries', () => {
  const menu = createMenu(3);
  initialize([menu]);
  menu.click();
  assert.equal(menu.key('ArrowDown', menu.items[0]), true);
  assert.equal(menu.items[1].focused, true);
  menu.key('ArrowUp', menu.items[0]);
  assert.equal(menu.items[2].focused, true);
  menu.key('Home', menu.items[2]);
  assert.equal(menu.items[0].focused, true);
  menu.key('End', menu.items[0]);
  assert.equal(menu.items[2].focused, true);
});

test('Escape closes the menu and returns focus to its trigger', () => {
  const menu = createMenu();
  initialize([menu]);
  menu.click();
  assert.equal(menu.key('Escape'), true);
  assert.equal(menu.popover.hidden, true);
  assert.equal(menu.trigger.focused, true);
});

test('hidden and aria-disabled entries are skipped when focusing a menu', () => {
  const menu = createMenu(3);
  menu.items[0].closest = selector => selector === '[hidden]' ? {} : menu.items[0];
  menu.items[1].getAttribute = name => name === 'aria-disabled' ? 'true' : null;
  initialize([menu]);
  menu.click();
  assert.equal(menu.items[0].focused, undefined);
  assert.equal(menu.items[1].focused, undefined);
  assert.equal(menu.items[2].focused, true);
});
