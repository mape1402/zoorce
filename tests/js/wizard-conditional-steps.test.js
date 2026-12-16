const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function wizardPage() {
  const requests = [];
  const button = () => ({ handlers: {}, addEventListener(name, fn) { this.handlers[name] = fn; }, setAttribute() {}, removeAttribute() {}, focus() {} });
  const steps = ['basic', 'credentials', 'verify'].map(id => {
    const trigger = button();
    const classes = new Set();
    return { hidden: false, dataset: { zStepId: id, zStepState: 'Pending', zStepNavigable: 'true' },
      classList: { add: value => classes.add(value), remove: value => classes.delete(value), toggle() {} },
      querySelector: selector => selector === '[data-z-wizard-step-trigger]' ? trigger : null };
  });
  const panels = steps.map(item => ({ dataset: { zStepId: item.dataset.zStepId }, hidden: false, value: 'Retained input', querySelector: () => null, focus() {} }));
  const next = Object.assign(button(), { dataset: { zWizardNextLabel: 'Next', zWizardFinishLabel: 'Done' } });
  const previous = button();
  const configuration = { executionMode: 'Manual', allowFutureNavigation: true, allowCompletedNavigation: true };
  const root = {
    id: 'conditional', dataset: { zWizardCurrent: 'basic' },
    querySelectorAll: selector => selector === '[data-z-wizard-step]' ? steps : selector === '[data-z-wizard-panel]' ? panels : [],
    querySelector: selector => selector === '[data-z-wizard-config]' ? { textContent: JSON.stringify(configuration) } : selector === '[data-z-wizard-next]' ? next : selector === '[data-z-wizard-previous]' ? previous : null,
    dispatchEvent(event) { requests.push(event); return true; }
  };
  const context = vm.createContext({ window: {}, document: { querySelectorAll: () => [root] }, AbortController,
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } } });
  for (const name of ['zoorce-workflow-core.js', 'zoorce-wizard.js'])
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../../src/Zoorce.Web.UI.Navigation/wwwroot/js', name), 'utf8'), context);
  return { controller: context.window.ZoorceWizards.get(root), root, steps, panels, next, requests };
}

test('next skips a hidden conditional credential step', () => {
  const page = wizardPage();
  page.controller.applySnapshot({ steps: [{ id: 'credentials', isVisible: false }] });
  page.next.handlers.click();
  assert.equal(page.requests.find(event => event.type === 'zoorce:wizard:request-action').detail.targetStepId, 'verify');
  assert.equal(page.controller.commit('verify'), true);
  assert.equal(page.next.textContent, 'Done');
});

test('the last eligible step requests finish when verification is absent', () => {
  const page = wizardPage();
  page.controller.applySnapshot({ currentStepId: 'credentials', steps: [{ id: 'verify', isVisible: false }] });
  page.next.handlers.click();
  assert.equal(page.requests.find(event => event.type === 'zoorce:wizard:request-action').detail.action, 'finish');
  assert.equal(page.next.textContent, 'Done');
});

test('policy changes restore hidden steps without replacing form content', () => {
  const page = wizardPage();
  const original = page.panels[1];
  page.controller.applySnapshot({ steps: [{ id: 'credentials', isVisible: false }] });
  page.controller.applySnapshot({ steps: [{ id: 'credentials', isVisible: true }] });
  page.next.handlers.click();
  assert.equal(page.requests.find(event => event.type === 'zoorce:wizard:request-action').detail.targetStepId, 'credentials');
  assert.equal(page.panels[1], original);
  assert.equal(original.value, 'Retained input');
});

test('an empty conditional flow is rejected before changing visibility', () => {
  const page = wizardPage();
  assert.equal(page.controller.applySnapshot({ steps: page.steps.map(item => ({ id: item.dataset.zStepId, isVisible: false })) }), false);
  assert.equal(page.steps.every(item => !item.hidden), true);
  assert.equal(page.root.dataset.zWizardCurrent, 'basic');
});
