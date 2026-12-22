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

function twoPanels() {
  const ui = editor();
  const otherPanel = { contains(field) { return field.parentElement === otherPanel; } };
  const root = ui.panel.parentElement;
  otherPanel.parentElement = root;
  root.contains = candidate => candidate === ui.panel || candidate === otherPanel;
  // Each root explicitly supplies the accepted DOM identity predicate.
  const window = {}; vm.runInNewContext(source, { window });
  ui.state = new window.ZoorceFormState({ root, isElement: scope => scope === ui.panel || scope === otherPanel });
  const other = { type: 'text', name: 'policy', value: 'original policy', parentElement: otherPanel };
  ui.fields.push(other);
  return { ...ui, other, otherPanel };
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

test('captured persistence acknowledges submitted values while newer edits stay dirty', () => {
  const ui = editor(); ui.state.markClean(); ui.fields[0].value = 'submitted';
  const acknowledge = ui.state.capturePersistence(); ui.fields[0].value = 'newer';
  assert.equal(acknowledge(), true);
  assert.equal(ui.fields[0].value, 'newer');
  assert.equal(ui.state.hasUnsavedChanges(), true);
  ui.fields[0].value = 'submitted';
  assert.equal(ui.state.hasUnsavedChanges(), false);
});

test('a captured panel cannot acknowledge another panel edits', () => {
  const ui = twoPanels(); ui.state.markClean();
  ui.fields[0].value = 'submitted basic'; ui.other.value = 'unsaved policy';
  const acknowledge = ui.state.capturePersistence(ui.panel);
  assert.equal(acknowledge(), true);
  assert.equal(ui.state.hasUnsavedChanges(), true);
  ui.other.value = 'original policy';
  assert.equal(ui.state.hasUnsavedChanges(), false);
});

test('one multi-panel acknowledgement captures a complete persistence scope atomically', () => {
  const ui = twoPanels(); ui.state.markClean();
  ui.fields[0].value = 'submitted basic'; ui.other.value = 'submitted policy';
  const scopes = [ui.panel, ui.otherPanel];
  const acknowledge = ui.state.capturePersistence(scopes); scopes.length = 0;
  ui.other.value = 'newer policy';
  assert.equal(acknowledge(), true);
  assert.equal(ui.state.hasUnsavedChanges(), true);
  ui.other.value = 'submitted policy';
  assert.equal(ui.state.hasUnsavedChanges(), false);
});

test('uninitialized capture cannot establish a baseline after a later open', () => {
  const ui = editor();
  const acknowledge = ui.state.capturePersistence(ui.panel); ui.state.markClean(); ui.fields[0].value = 'edited';
  assert.equal(acknowledge(), false);
  assert.equal(ui.state.hasUnsavedChanges(), true);
});

for (const [name, selection] of [['empty', ui => []], ['foreign', ui => [{}]], ['partly foreign', ui => [ui.panel, {}]]]) {
  test(`${name} scope selection cannot acknowledge any fields`, () => {
    const ui = editor(); ui.state.markClean(); ui.fields[0].value = 'unsaved';
    assert.equal(ui.state.capturePersistence(selection(ui))(), false);
    assert.equal(ui.state.hasUnsavedChanges(), true);
  });
}

test('detached selected panels invalidate a persistence acknowledgement', () => {
  const ui = editor(); ui.state.markClean(); ui.fields[0].value = 'submitted';
  const acknowledge = ui.state.capturePersistence(ui.panel);
  ui.panel.parentElement.contains = () => false;
  assert.equal(acknowledge(), false);
  assert.equal(ui.state.hasUnsavedChanges(), true);
});

for (const [name, invalidate] of [['another acknowledgement', state => state.markClean()], ['close/reopen', state => { state.reset(); state.markClean(); }]]) {
  test(`${name} invalidates older submitted state`, () => {
    const ui = editor(); ui.state.markClean(); ui.fields[0].value = 'old submitted';
    const acknowledge = ui.state.capturePersistence(); invalidate(ui.state); ui.fields[0].value = 'newer edit';
    assert.equal(acknowledge(), false);
    assert.equal(ui.state.hasUnsavedChanges(), true);
  });
}

test('a successful capture is consumed once and invalidates older discard checkpoints', () => {
  const ui = editor(); ui.state.markClean(); ui.fields[0].value = 'submitted';
  const unchanged = ui.state.checkpoint(), acknowledge = ui.state.capturePersistence();
  assert.equal(acknowledge(), true); assert.equal(unchanged(), false);
  ui.fields[0].value = 'newer'; assert.equal(acknowledge(), false);
  assert.equal(ui.state.hasUnsavedChanges(), true);
});

test('replacement controls after submit remain dirty even when their values match', () => {
  const ui = editor(); ui.state.markClean(); ui.fields[0].value = 'submitted';
  const acknowledge = ui.state.capturePersistence(ui.panel); ui.fields[0] = { ...ui.fields[0] };
  assert.equal(acknowledge(), true);
  assert.equal(ui.state.hasUnsavedChanges(), true);
});

test('controls added or removed while saving are not silently acknowledged', () => {
  const ui = editor(); ui.state.markClean();
  const acknowledge = ui.state.capturePersistence(); ui.fields.splice(0, 1, { type: 'text', name: 'new', value: 'unsaved' });
  assert.equal(acknowledge(), true);
  assert.equal(ui.state.hasUnsavedChanges(), true);
});

test('a captured control moved into another owner cannot acknowledge that owner', () => {
  const ui = twoPanels(); ui.state.markClean(); ui.fields[0].value = 'submitted';
  const acknowledge = ui.state.capturePersistence(ui.panel); ui.fields[0].parentElement = ui.otherPanel;
  assert.equal(acknowledge(), false);
  assert.equal(ui.state.hasUnsavedChanges(), true);
});

test('persistence callbacks expose only a Boolean and never serialize submitted fields', () => {
  const ui = editor(); ui.state.markClean(); ui.fields[0].value = 'private-submission-canary';
  const acknowledge = ui.state.capturePersistence();
  assert.equal(Object.keys(acknowledge).length, 0);
  assert.equal(JSON.stringify(acknowledge()), 'true');
  assert.equal(JSON.stringify(ui.state), '{}');
});

test('explicitly ignored nonpersisted helpers do not become dirty when their search text changes', () => {
  const ui = editor();
  const helper = { type: 'search', value: '', hasAttribute: name => name === 'data-z-form-state-ignore' };
  ui.fields.push(helper); ui.state.markClean(); helper.value = 'query only';
  assert.equal(ui.state.hasUnsavedChanges(), false);
  ui.fields[0].value = 'real unsaved data';
  assert.equal(ui.state.hasUnsavedChanges(), true);
});

function fileEditor(files) {
  const ui = editor();
  const field = { type: 'file', name: 'package', files, parentElement: ui.panel };
  ui.fields.splice(0, 1, field);
  return { ...ui, field };
}

test('metadata-equal replacement files remain dirty and invalidate a checkpoint', () => {
  const file = Object.freeze({ name: 'sample.json', size: 2, type: 'application/json', lastModified: 10 });
  const ui = fileEditor([file]); ui.state.markClean();
  const unchanged = ui.state.checkpoint();
  ui.field.files = [{ ...file }];
  assert.equal(ui.state.hasUnsavedChanges(), true);
  assert.equal(unchanged(), false);
});

test('fresh file lists containing the same file objects preserve the baseline', () => {
  const file = Object.freeze({ name: 'sample.json', size: 2, type: 'application/json', lastModified: 10 });
  const ui = fileEditor([file]); ui.state.markClean();
  const unchanged = ui.state.checkpoint(); ui.field.files = [file];
  assert.equal(ui.state.hasUnsavedChanges(), false);
  assert.equal(unchanged(), true);
});

test('reordering selected file objects changes the tracked form state', () => {
  const first = {}, second = {};
  const ui = fileEditor([first, second]); ui.state.markClean();
  ui.field.files = [second, first];
  assert.equal(ui.state.hasUnsavedChanges(), true);
});

test('removing a selected file remains dirty even when the other file is unchanged', () => {
  const first = {}, second = {};
  const ui = fileEditor([first, second]); ui.state.markClean();
  ui.field.files = [first];
  assert.equal(ui.state.hasUnsavedChanges(), true);
});

test('captured file persistence acknowledges only submitted objects while replacements remain selected', () => {
  const ui = fileEditor([]); ui.state.markClean();
  const submitted = { name: 'sample.json', size: 2, type: 'application/json', lastModified: 10 };
  ui.field.files = [submitted];
  const acknowledge = ui.state.capturePersistence(ui.panel);
  const replacement = { ...submitted }; ui.field.files = [replacement];
  assert.equal(acknowledge(), true);
  assert.equal(ui.field.files[0], replacement);
  assert.equal(ui.state.hasUnsavedChanges(), true);
  ui.field.files = [submitted];
  assert.equal(ui.state.hasUnsavedChanges(), false);
});

test('file tracking reads no file metadata or bytes and exposes no selected objects', () => {
  const file = {};
  for (const name of ['name', 'size', 'type', 'lastModified', 'text', 'arrayBuffer', 'stream'])
    Object.defineProperty(file, name, { get() { throw new Error('File data must stay unread.'); } });
  const ui = fileEditor([file]); ui.state.markClean();
  assert.equal(ui.state.hasUnsavedChanges(), false);
  const unchanged = ui.state.checkpoint(), acknowledge = ui.state.capturePersistence();
  assert.equal(JSON.stringify(ui.state), '{}');
  assert.equal(Object.keys(unchanged).length, 0);
  assert.equal(Object.keys(acknowledge).length, 0);
  assert.equal(unchanged(), true); assert.equal(acknowledge(), true);
  ui.state.reset();
  assert.equal(unchanged(), false);
  assert.equal(ui.field.files[0], file);
});

test('explicitly tracked hidden persistence values make the editor dirty without input events', () => {
  const ui = editor();
  const hidden = { type: 'hidden', name: 'tags', value: 'first', parentElement: ui.panel,
    hasAttribute: name => name === 'data-z-form-state-track-hidden' };
  ui.fields.push(hidden); ui.state.markClean(); const unchanged = ui.state.checkpoint();
  hidden.value = 'second';
  assert.equal(ui.state.hasUnsavedChanges(), true); assert.equal(unchanged(), false);
});

test('unmarked hidden tokens and metadata remain outside form baselines', () => {
  const ui = editor();
  const token = { type: 'hidden', name: 'token', value: 'original', parentElement: ui.panel };
  ui.fields.push(token); ui.state.markClean(); token.value = 'rotated';
  assert.equal(ui.state.hasUnsavedChanges(), false);
});

test('captured hidden persistence acknowledges submitted values while newer selections stay dirty', () => {
  const ui = editor();
  const hidden = { type: 'hidden', name: 'domainId', value: 'initial', parentElement: ui.panel,
    hasAttribute: name => name === 'data-z-form-state-track-hidden' };
  ui.fields.push(hidden); ui.state.markClean(); hidden.value = 'submitted';
  const acknowledge = ui.state.capturePersistence(ui.panel); hidden.value = 'newer';
  assert.equal(acknowledge(), true); assert.equal(hidden.value, 'newer');
  assert.equal(ui.state.hasUnsavedChanges(), true); hidden.value = 'submitted';
  assert.equal(ui.state.hasUnsavedChanges(), false);
});

test('a scoped acknowledgement cannot clear tracked hidden selections in another panel', () => {
  const ui = twoPanels();
  const hidden = { type: 'hidden', name: 'ownerId', value: 'initial', parentElement: ui.otherPanel,
    hasAttribute: name => name === 'data-z-form-state-track-hidden' };
  ui.fields.push(hidden); ui.state.markClean(); hidden.value = 'newer';
  assert.equal(ui.state.markClean(ui.panel), true); assert.equal(ui.state.hasUnsavedChanges(), true);
});
