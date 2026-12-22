const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../src/Zoorce.Web.UI.Layout/wwwroot/js/zoorce-layout.js'), 'utf8');
const start = source.indexOf('const updateSidebarControls = () => {');
const end = source.indexOf('const setSidebarCollapsed =', start);
assert.ok(start > 0 && end > start);

for (const [desktop, collapsed, mobileOpen, label, expanded] of [
  [true, false, false, 'Collapse navigation', true],
  [true, true, false, 'Expand navigation', false],
  [false, false, false, 'Open navigation', false],
  [false, false, true, 'Close navigation', true]
]) {
  test(`sidebar ${label} keeps action, tooltip, native title and expanded state together`, () => {
    const button = { attributes: {}, setAttribute(key, value) { this.attributes[key] = value; } };
    const context = {
      shell: { dataset: {} }, sidebar: { toggleAttribute() {}, setAttribute() {} }, sidebarBackdrop: {},
      desktopSidebarQuery: { matches: desktop }, sidebarCollapsed: collapsed, mobileSidebarOpen: mobileOpen,
      canCollapseSidebar: () => true, document: { querySelectorAll: () => [button] }
    };
    vm.runInNewContext(`${source.slice(start, end)}; updateSidebarControls();`, context);
    assert.equal(button.attributes['aria-label'], label);
    assert.equal(button.attributes.title, label);
    assert.equal(button.attributes['data-z-tooltip-text'], label);
    assert.equal(button.attributes['aria-expanded'], String(expanded));
  });
}
