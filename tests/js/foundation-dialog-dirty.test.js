const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../../src/Zoorce.Web.UI.Foundation/wwwroot/js/zoorce-foundation-controls.js'), 'utf8');
const formStateSource = fs.readFileSync(path.join(__dirname, '../../src/Zoorce.Web.UI.Foundation/wwwroot/js/zoorce-foundation-form-state.js'), 'utf8');

function createPage({ guarded = true, confirm = () => false } = {}) {
  const events = [], prompts = [], handlers = new Map();
  const document = { activeElement: null,
    querySelectorAll: selector => selector === '[data-z-component-dialog]' ? [root] : [], addEventListener() {} };
  class Element { focus() { document.activeElement = this; } }
  class Event {
    constructor(type, options = {}) { this.type = type; Object.assign(this, options); this.defaultPrevented = false; }
    preventDefault() { if (this.cancelable) this.defaultPrevented = true; }
  }
  const field = Object.assign(new Element(), { tagName: 'INPUT', type: 'text', name: 'name', value: 'initial' });
  const fields = [field];
  const button = { addEventListener(name, handler) { this[name] = handler; } };
  const panel = Object.assign(new Element(), { querySelectorAll() { return []; }, contains() { return false; } });
  const root = {
    id: 'editor', hidden: true, dataset: { zDialogGuardUnsaved: String(guarded), zDialogBackdrop: 'true' },
    querySelector() { return panel; },
    querySelectorAll(selector) { return selector === '[data-z-dialog-close]' ? [button] : fields; },
    addEventListener(type, handler) { if (!handlers.has(type)) handlers.set(type, []); handlers.get(type).push(handler); },
    dispatchEvent(event) { event.target = root; events.push(event); for (const handler of handlers.get(event.type) || []) handler(event); return !event.defaultPrevented; }
  };
  const window = { confirm(message) { prompts.push({ message }); return confirm({ message }); } };
  vm.runInNewContext(formStateSource + source, { document, window, HTMLElement: Element, CustomEvent: Event, getComputedStyle: () => ({ visibility: 'visible' }) });
  const opener = new Element();
  root.open(opener);
  root.confirmDiscard = options => { prompts.push(options); return confirm(options); };
  return { root, field, fields, opener, document, panel, events, prompts,
    attempt(reason) {
      if (reason === 'programmatic') return root.close();
      if (reason === 'button') button.click();
      if (reason === 'backdrop') handlers.get('click')[0]({ target: root });
      if (reason === 'escape') {
        const event = { key: 'Escape', preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } };
        handlers.get('keydown')[0](event);
        assert.equal(event.prevented, true);
        assert.equal(event.stopped, true);
      }
      return root.close(); // Coalesces with the already-started dirty dismissal.
    }
  };
}

for (const reason of ['programmatic', 'button', 'backdrop', 'escape']) {
  for (const accepted of [false, true]) {
    test(`${reason} dismissal ${accepted ? 'discards only after acceptance' : 'preserves edited values on cancellation'}`, async () => {
      const ui = createPage({ confirm: () => accepted });
      ui.field.value = 'edited';
      ui.field.focus();
      assert.equal(await ui.attempt(reason), accepted);
      assert.equal(ui.root.hidden, accepted);
      assert.equal(ui.field.value, 'edited');
      assert.equal(ui.prompts.length, 1);
      assert.equal(ui.events.find(event => event.type === 'zoorce:dialog:before-close').detail.reason, reason);
      assert.equal(ui.document.activeElement, accepted ? ui.opener : ui.field);
    });
  }
}

test('clean and reverted forms close without prompting', async () => {
  const ui = createPage();
  ui.field.value = 'changed';
  ui.field.value = 'initial';
  assert.equal(ui.root.hasUnsavedChanges(), false);
  assert.equal(await ui.root.close(), true);
  assert.equal(ui.prompts.length, 0);
});

for (const kind of ['checkbox', 'select', 'file', 'contenteditable']) {
  test(`${kind} changes are detected without requiring input events`, async () => {
    const ui = createPage();
    const extra = kind === 'checkbox' ? { type: 'checkbox', name: 'enabled', value: 'on', checked: false }
      : kind === 'select' ? { type: 'select-multiple', name: 'targets', multiple: true, selectedOptions: [{ value: 'a' }] }
      : kind === 'file' ? { type: 'file', name: 'import', files: [] }
      : { tagName: 'DIV', isContentEditable: true, id: 'notes', innerHTML: '<p>Initial</p>' };
    ui.fields.push(extra);
    ui.root.markClean();
    if (kind === 'checkbox') extra.checked = true;
    else if (kind === 'select') extra.selectedOptions = [{ value: 'b' }];
    else if (kind === 'file') extra.files = [{ name: 'sample.json', size: 1, type: 'application/json', lastModified: 10 }];
    else extra.innerHTML = '<strong>Changed</strong>';
    assert.equal(ui.root.hasUnsavedChanges(), true);
    assert.equal(await ui.root.close(), false);
    assert.equal(ui.prompts.length, 1);
  });
}

test('hidden tokens and action buttons do not make a form dirty', async () => {
  const ui = createPage();
  const hidden = { type: 'hidden', name: 'token', value: 'first' };
  ui.fields.push(hidden, { type: 'submit', value: 'Save' });
  ui.root.markClean();
  hidden.value = 'rotated';
  assert.equal(await ui.root.close(), true);
  assert.equal(ui.prompts.length, 0);
});

test('opting out preserves ordinary dismissal behavior', async () => {
  const ui = createPage({ guarded: false });
  ui.field.value = 'edited';
  assert.equal(await ui.root.close(), true);
  assert.equal(ui.prompts.length, 0);
});

test('before-close can cancel even an unguarded programmatic dismissal', async () => {
  const ui = createPage({ guarded: false });
  ui.root.addEventListener('zoorce:dialog:before-close', event => event.preventDefault());
  assert.equal(await ui.root.close(), false);
  assert.equal(ui.root.hidden, false);
  assert.equal(ui.prompts.length, 0);
});

test('repeated requests share one outstanding confirmation', async () => {
  let decide;
  const ui = createPage({ confirm: () => new Promise(resolve => { decide = resolve; }) });
  ui.field.value = 'edited';
  const first = ui.root.close();
  const second = ui.root.close();
  assert.equal(first, second);
  await Promise.resolve();
  assert.equal(ui.prompts.length, 1);
  decide(false);
  assert.equal(await first, false);
});

test('edits made during confirmation are never discarded by the older acceptance', async () => {
  let decide;
  const ui = createPage({ confirm: () => new Promise(resolve => { decide = resolve; }) });
  ui.field.value = 'first edit';
  const request = ui.root.close();
  await Promise.resolve();
  ui.field.value = 'newer edit';
  decide(true);
  assert.equal(await request, false);
  assert.equal(ui.root.hidden, false);
});

test('an old confirmation cannot close a reopened dialog after a successful commit', async () => {
  let decide;
  const ui = createPage({ confirm: () => new Promise(resolve => { decide = resolve; }) });
  ui.field.value = 'edited';
  const request = ui.root.close();
  await Promise.resolve();
  ui.root.markClean();
  assert.equal(await ui.root.close(), true);
  ui.root.open(ui.opener);
  decide(true);
  assert.equal(await request, false);
  assert.equal(ui.root.hidden, false);
});

test('markClean acknowledges persisted state without resetting form content', async () => {
  const ui = createPage();
  ui.field.value = 'persisted';
  ui.root.markClean();
  assert.equal(await ui.root.close(), true);
  assert.equal(ui.field.value, 'persisted');
  assert.equal(ui.prompts.length, 0);
});

test('reopening a guarded visible dialog does not erase its dirty baseline', async () => {
  const ui = createPage();
  ui.field.value = 'edited';
  ui.root.open(ui.opener);
  assert.equal(await ui.root.close(), false);
  assert.equal(ui.prompts.length, 1);
});

test('values populated by the open lifecycle become the initial clean baseline', async () => {
  const ui = createPage();
  await ui.root.close();
  ui.root.addEventListener('zoorce:dialog:open', () => { ui.field.value = 'loaded record'; });
  ui.root.open(ui.opener);
  assert.equal(await ui.root.close(), true);
  assert.equal(ui.prompts.length, 0);
});

test('standalone dialogs use the browser confirmation when no host callback is supplied', async () => {
  const ui = createPage();
  delete ui.root.confirmDiscard;
  ui.field.value = 'edited';
  assert.equal(await ui.root.close(), false);
  assert.equal(ui.prompts[0].message, 'Discard unsaved changes?');
});

test('confirmation failure preserves data and never exposes form values or error details in events', async () => {
  const ui = createPage({ confirm: () => Promise.reject(new Error('private-error-canary')) });
  ui.field.value = 'private-form-canary';
  assert.equal(await ui.root.close('private-reason-canary'), false);
  assert.equal(ui.root.hidden, false);
  const details = JSON.stringify(ui.events.map(event => ({ type: event.type, detail: event.detail })));
  assert.equal(details.includes('private-'), false);
  assert.ok(ui.events.some(event => event.type === 'zoorce:dialog:discard-error'));
});

test('acknowledging one persisted wizard panel preserves unsaved values in other panels', async () => {
  const ui = createPage();
  const panel = Object.create(Object.getPrototypeOf(ui.panel));
  panel.contains = field => field === ui.field;
  ui.root.contains = candidate => candidate === panel;
  ui.field.parentElement = panel;
  const other = { type: 'text', name: 'other', value: 'initial' };
  ui.fields.push(other);
  ui.root.markClean();
  ui.field.value = 'persisted first panel';
  other.value = 'unsaved other panel';
  assert.equal(ui.root.markClean(panel), true);
  assert.equal(await ui.root.close(), false);
  other.value = 'initial';
  assert.equal(ui.root.hasUnsavedChanges(), false);
});

test('scoped acknowledgement accounts for controls replaced inside a persisted panel', () => {
  const ui = createPage();
  const panel = Object.create(Object.getPrototypeOf(ui.panel));
  panel.contains = field => field.parentElement === panel;
  ui.root.contains = candidate => candidate === panel;
  ui.field.parentElement = panel;
  ui.root.markClean();
  ui.fields.splice(0, 1, { type: 'text', name: 'replacement', value: 'saved', parentElement: panel });
  assert.equal(ui.root.hasUnsavedChanges(), true);
  assert.equal(ui.root.markClean(panel), true);
  assert.equal(ui.root.hasUnsavedChanges(), false);
});

test('unrelated scopes cannot acknowledge unsaved dialog data', () => {
  const ui = createPage();
  ui.field.value = 'unsaved';
  ui.root.contains = () => false;
  assert.equal(ui.root.markClean(ui.opener), false);
  assert.equal(ui.root.hasUnsavedChanges(), true);
});

test('a host prerequisite that changes during discard confirmation prevents dismissal', async () => {
  let decide, pending = false;
  const ui = createPage({ confirm: () => new Promise(resolve => { decide = resolve; }) });
  ui.root.canClose = () => !pending;
  ui.field.value = 'edited';
  const closing = ui.root.close(); await Promise.resolve();
  pending = true; decide(true);
  assert.equal(await closing, false);
  assert.equal(ui.root.hidden, false);
  assert.equal(ui.field.value, 'edited');
});

test('the Dialog persistence callback cannot acknowledge newer edits made during a save', async () => {
  const ui = createPage(); ui.field.value = 'submitted';
  assert.equal(ui.root.dialogCapabilities.capturedPersistence, true);
  const acknowledge = ui.root.capturePersistence();
  ui.field.value = 'newer';
  assert.equal(acknowledge(), true);
  assert.equal(await ui.root.close(), false);
  assert.equal(ui.root.hidden, false);
  assert.equal(ui.field.value, 'newer');
  assert.equal(ui.prompts.length, 1);
});

for (const gate of [() => false, () => { throw new Error('private-gate-canary'); }, () => Promise.resolve(true)]) {
  test('a non-synchronous or unconfirmed host prerequisite keeps even a clean dialog open', async () => {
    const ui = createPage(); ui.root.canClose = gate;
    assert.equal(await ui.root.close(), false);
    assert.equal(ui.root.hidden, false);
    assert.equal(ui.events.some(event => event.type === 'zoorce:dialog:close'), false);
  });
}

test('a metadata-equal file replacement requires discard confirmation in the actual dialog', async () => {
  const ui = createPage();
  assert.equal(ui.root.dialogCapabilities.fileSelectionIdentity, true);
  const file = { name: 'sample.json', size: 2, type: 'application/json', lastModified: 10 };
  const input = { type: 'file', name: 'package', files: [file] };
  ui.fields.push(input); ui.root.markClean(); input.files = [{ ...file }];
  assert.equal(ui.root.hasUnsavedChanges(), true);
  assert.equal(await ui.root.close(), false);
  assert.equal(ui.root.hidden, false);
  assert.equal(ui.prompts.length, 1);
});

test('replacing a file during discard confirmation cannot reuse approval for the older selection', async () => {
  let decide;
  const ui = createPage({ confirm: () => new Promise(resolve => { decide = resolve; }) });
  const file = { name: 'sample.json', size: 2, type: 'application/json', lastModified: 10 };
  const input = { type: 'file', name: 'package', files: [] };
  ui.fields.push(input); ui.root.markClean(); input.files = [file];
  const closing = ui.root.close(); await Promise.resolve();
  const newer = { ...file }; input.files = [newer]; decide(true);
  assert.equal(await closing, false);
  assert.equal(ui.root.hidden, false);
  assert.equal(input.files[0], newer);
  assert.equal(ui.root.hasUnsavedChanges(), true);
});

test('a marked hidden selection requires shared discard confirmation even when visible text is unchanged', async () => {
  const ui = createPage();
  assert.equal(ui.root.dialogCapabilities.trackedHiddenFields, true);
  const hidden = { type: 'hidden', name: 'tags', value: 'first',
    hasAttribute: name => name === 'data-z-form-state-track-hidden' };
  ui.fields.push(hidden); ui.root.markClean(); hidden.value = 'second';
  assert.equal(await ui.root.close(), false); assert.equal(ui.prompts.length, 1);
  assert.equal(hidden.value, 'second'); assert.equal(ui.root.hidden, false);
});

test('a newer hidden selection cannot reuse an older shared discard approval', async () => {
  let decide;
  const ui = createPage({ confirm: () => new Promise(resolve => { decide = resolve; }) });
  const hidden = { type: 'hidden', name: 'domainId', value: 'initial',
    hasAttribute: name => name === 'data-z-form-state-track-hidden' };
  ui.fields.push(hidden); ui.root.markClean(); hidden.value = 'selected';
  const closing = ui.root.close(); await Promise.resolve(); hidden.value = 'newer'; decide(true);
  assert.equal(await closing, false); assert.equal(ui.root.hidden, false); assert.equal(hidden.value, 'newer');
});
