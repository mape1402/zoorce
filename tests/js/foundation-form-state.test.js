const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../../src/Zoorce.Web.UI.Foundation/wwwroot/js/zoorce-foundation-form-state.js'), 'utf8');

function editor() {
  const window = {};
  vm.runInNewContext(source, { window });
  const panel = { contains(field) { return field.parentElement === panel; } };
  const fields = [{ type: 'text', name: 'label', value: 'original', parentElement: panel }];
  const root = { querySelectorAll: () => fields, contains: scope => scope === panel };
  panel.parentElement = root;
  const state = new window.ZoorceFormState({ root, isElement: scope => scope === panel });
  return { state, fields, panel };
}

test('one editor cannot acknowledge or reset another editor baseline', () => {
  const first = editor(), second = editor();
  first.state.markClean(); second.state.markClean();
  first.fields[0].value = 'unsaved';
  second.state.markClean(); second.state.reset();
  assert.equal(first.state.hasUnsavedChanges(), true);
  assert.equal(second.state.hasUnsavedChanges(), false);
});

test('a checkpoint detects value changes without DOM input events', () => {
  const ui = editor(); ui.state.markClean();
  const unchanged = ui.state.checkpoint();
  assert.equal(unchanged(), true);
  ui.fields[0].value = 'newer';
  assert.equal(unchanged(), false);
});

test('equivalent values in replacement controls cannot reuse a confirmation', () => {
  const ui = editor(); ui.state.markClean();
  const unchanged = ui.state.checkpoint();
  ui.fields[0] = { ...ui.fields[0] };
  assert.equal(unchanged(), false);
  assert.equal(ui.state.hasUnsavedChanges(), true);
});

test('acknowledgement invalidates an outstanding checkpoint even without value changes', () => {
  const ui = editor(); ui.state.markClean();
  const unchanged = ui.state.checkpoint();
  ui.state.markClean();
  assert.equal(unchanged(), false);
});

test('reset releases the baseline and invalidates previous checkpoints without changing inputs', () => {
  const ui = editor(); ui.state.markClean();
  const unchanged = ui.state.checkpoint();
  ui.fields[0].value = 'retained'; ui.state.reset();
  assert.equal(unchanged(), false);
  assert.equal(ui.state.hasUnsavedChanges(), false);
  assert.equal(ui.fields[0].value, 'retained');
});

test('a first panel acknowledgement cannot establish an unrelated whole-editor baseline', () => {
  const ui = editor();
  assert.equal(ui.state.markClean(ui.panel), false);
  ui.state.markClean(); ui.fields[0].value = 'saved panel';
  assert.equal(ui.state.markClean(ui.panel), true);
  assert.equal(ui.state.hasUnsavedChanges(), false);
});

test('partial acknowledgement preserves edits outside the persisted panel', () => {
  const ui = editor();
  const other = { type: 'text', name: 'other', value: 'original' };
  ui.fields.push(other); ui.state.markClean();
  ui.fields[0].value = 'persisted'; other.value = 'unsaved';
  assert.equal(ui.state.markClean(ui.panel), true);
  assert.equal(ui.state.hasUnsavedChanges(), true);
  other.value = 'original';
  assert.equal(ui.state.hasUnsavedChanges(), false);
});

test('tracker instances and checkpoint results expose no serialized form values', () => {
  const ui = editor(); ui.fields[0].value = 'private-value-canary'; ui.state.markClean();
  const unchanged = ui.state.checkpoint();
  assert.equal(JSON.stringify(ui.state), '{}');
  assert.equal(JSON.stringify(unchanged()), 'true');
  assert.equal(Object.keys(unchanged).length, 0);
});
