const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../../src/Zoorce.Web.UI.Foundation/wwwroot/js/zoorce-foundation-controls.js'), 'utf8');

function page(interactive) {
  const handlers = {}, events = [];
  const card = { getAttribute: () => interactive ? 'button' : null,
    addEventListener: (type, callback) => { handlers[type] = callback; },
    dispatchEvent: event => { events.push(event); }, closest() { return card; } };
  const document = { querySelectorAll: selector => selector === '[data-z-card]' ? [card] : [], addEventListener() {} };
  vm.runInNewContext(source, { document, CustomEvent: class { constructor(type) { this.type = type; } } });
  return { card, events,
    key(target, key, defaultPrevented = false) { let prevented = false; handlers.keydown?.({ target, key, defaultPrevented, preventDefault() { prevented = true; } }); return prevented; },
    click(target) { handlers.click?.({ target }); }
  };
}

for (const key of ['Enter', ' ']) {
  test(`a display card cannot intercept native ${key} controls`, () => {
    const p = page(false), button = { closest() { return this; } };
    assert.equal(p.key(button, key), false);
    assert.equal(p.events.length, 0);
  });
  test(`an interactive card activates once with its own ${key}`, () => {
    const p = page(true);
    assert.equal(p.key(p.card, key), true);
    assert.equal(p.events.length, 1);
  });
  test(`a nested control retains its native ${key} action`, () => {
    const p = page(true), input = { closest() { return this; } };
    assert.equal(p.key(input, key), false);
    assert.equal(p.events.length, 0);
  });
}

test('a nested button click does not activate its interactive parent', () => {
  const p = page(true), button = { closest() { return this; } };
  p.click(button);
  assert.equal(p.events.length, 0);
  p.click(p.card);
  assert.equal(p.events.length, 1);
});

test('a handled keyboard event cannot activate its parent again', () => {
  const p = page(true);
  assert.equal(p.key(p.card, 'Enter', true), false);
  assert.equal(p.events.length, 0);
});
