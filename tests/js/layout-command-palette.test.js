const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '../../src/Zoorce.Web.UI.Layout/wwwroot/js/zoorce-layout.js'), 'utf8');

function createPage(names = ['Orchestrations', 'Runtime artifacts']) {
    const listeners = new Map();
    const nodes = names.map(textContent => ({ textContent, hidden: false }));
    const status = { textContent: '' };
    const input = { value: '', focus() {}, addEventListener(name, callback) { listeners.set(name, callback); } };
    const opener = { addEventListener(name, callback) { listeners.set('open', callback); } };
    const layer = {
        hidden: true, addEventListener() {},
        querySelectorAll: selector => selector === '[data-z-command-item]' ? nodes : [],
        querySelector: selector => selector === '[data-z-command-status]' ? status : null
    };
    const document = {
        documentElement: { dataset: {} }, activeElement: { focus() {} },
        querySelector: selector => selector === '[data-z-command-layer]' ? layer : selector === '[data-z-command-input]' ? input : null,
        querySelectorAll: selector => selector === '[data-z-command-open]' ? [opener] : [],
        addEventListener() {}, dispatchEvent() {}
    };
    const window = { matchMedia: () => ({ matches: true, addEventListener() {} }), addEventListener() {}, location: { pathname: '/', hash: '' } };
    vm.runInNewContext(script, { document, window, localStorage: { getItem: () => null }, CustomEvent: class {} });
    return {
        nodes, status, layer, input,
        open: () => listeners.get('open')(),
        search(value) { input.value = value; listeners.get('input')(); }
    };
}

test('quick search reports an actionable no-match state instead of a blank list', () => {
    const page = createPage();
    page.open();
    page.search('absent');
    assert.equal(page.nodes.every(item => item.hidden), true);
    assert.equal(page.status.textContent, 'No matching pages or actions. Try another search.');
});

test('quick search distinguishes an empty navigation catalog from a failed match', () => {
    const page = createPage([]);
    page.open();
    assert.equal(page.status.textContent, 'No pages or actions are available.');
});

test('quick search restores matching links and status as the query changes', () => {
    const page = createPage();
    page.open();
    page.search('absent');
    page.search('  RUNTIME  ');
    assert.deepEqual(page.nodes.map(item => item.hidden), [true, false]);
    assert.equal(page.status.textContent, '1 matching action.');
    page.search('');
    assert.equal(page.nodes.every(item => !item.hidden), true);
    assert.equal(page.status.textContent, '2 available actions.');
});

test('reopening quick search resets the failed query and empty message', () => {
    const page = createPage();
    page.open();
    page.search('absent');
    page.open();
    assert.equal(page.input.value, '');
    assert.equal(page.status.textContent, '2 available actions.');
    assert.equal(page.nodes.every(item => !item.hidden), true);
});
