const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../src/Zoorce.Web.UI.Foundation/wwwroot/js/zoorce-foundation-tooltips.js'), 'utf8');

function page() {
  const listeners = new Map(), timers = new Map();
  let timerId = 0, observer, focusCalls = 0;
  class Element {
    constructor() {
      this.dataset = {}; this.attributes = new Map(); this.style = {}; this.children = []; this.isConnected = true;
      this.rect = { left: 200, top: 160, right: 240, bottom: 192, width: 40, height: 32 };
    }
    append(child) { child.parentElement = this; this.children.push(child); }
    remove() { this.parentElement.children = this.parentElement.children.filter(child => child !== this); this.isConnected = false; }
    contains(node) { return this === node || this.children.some(child => child.contains(node)); }
    closest(selector) {
      for (let node = this; node; node = node.parentElement) {
        if (selector === '[data-z-tooltip-text]' && node.dataset.zTooltipText !== undefined) return node;
        if (selector.includes('[hidden]') && (node.hidden || node.inert || node.getAttribute('aria-hidden') === 'true')) return node;
      }
      return null;
    }
    matches(selector) { return selector === ':disabled' && !!this.disabled; }
    getClientRects() { return this.closest('[hidden],[inert],[aria-hidden="true"]') ? [] : [this.rect]; }
    getBoundingClientRect() { return this.dataset.zTooltipFloating !== undefined ? { width: 120, height: 28 } : this.rect; }
    setAttribute(key, value) { this.attributes.set(key, String(value)); }
    getAttribute(key) { return this.attributes.get(key) ?? null; }
    hasAttribute(key) { return this.attributes.has(key); }
    removeAttribute(key) { this.attributes.delete(key); }
    focus() { focusCalls++; }
  }
  const addEventListener = (name, callback, options = {}) => {
    if (!listeners.has(name)) listeners.set(name, []);
    const entry = { callback, options };
    listeners.get(name).push(entry);
    options.signal?.addEventListener('abort', () => listeners.set(name, listeners.get(name).filter(item => item !== entry)), { once: true });
  };
  const body = new Element();
  const findId = (node, id) => node.id === id ? node : node.children.map(child => findId(child, id)).find(Boolean);
  const document = { body, addEventListener, getElementById: id => findId(body, id), createElement: () => new Element() };
  const window = {
    addEventListener, innerWidth: 640, innerHeight: 480, AbortController,
    getComputedStyle: element => ({ visibility: element.visibility || 'visible' }),
    setTimeout(callback) { timers.set(++timerId, callback); return timerId; }, clearTimeout(id) { timers.delete(id); },
    MutationObserver: class { constructor(callback) { observer = this; this.callback = callback; } observe() {} disconnect() { this.disconnected = true; } }
  };
  vm.runInNewContext(source, { document, window });
  return {
    api: window.ZoorceTooltips, body, document, window, focusCalls: () => focusCalls,
    trigger(text = 'Full label') { const target = new Element(); target.dataset.zTooltipText = text; target.setAttribute('aria-label', text); body.append(target); return target; },
    child(parent) { const child = new Element(); parent.append(child); return child; },
    tip: () => body.children.find(element => element.dataset.zTooltipFloating !== undefined),
    event(name, target, extras = {}) {
      const event = { target, relatedTarget: null, defaultPrevented: false, propagationStopped: false,
        preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.propagationStopped = true; }, ...extras };
      for (const entry of [...(listeners.get(name) || [])]) entry.callback(event);
      return event;
    },
    flush() { for (const [id, callback] of [...timers]) { timers.delete(id); callback(); } },
    mutate(target) { observer.callback([{ target }]); },
    observer: () => observer, listeners
  };
}

for (const event of ['pointerover', 'focusin']) {
  test(`${event} reveals the same safe floating label without transferring focus`, () => {
    const ui = page(), trigger = ui.trigger('<img src=x onerror=fixture>');
    ui.event(event, ui.child(trigger));
    assert.equal(ui.tip().hidden, false);
    assert.equal(ui.tip().textContent, '<img src=x onerror=fixture>');
    assert.equal(ui.tip().getAttribute('role'), 'tooltip');
    assert.equal(ui.tip().children.length, 0);
    assert.equal(trigger.getAttribute('aria-describedby'), ui.tip().id);
    assert.equal(ui.focusCalls(), 0);
  });
}

test('hiding preserves other descriptions and restores the native title fallback', () => {
  const ui = page(), trigger = ui.trigger();
  trigger.setAttribute('title', 'Native fallback'); trigger.setAttribute('aria-describedby', 'existing-help');
  ui.event('focusin', trigger);
  assert.equal(trigger.hasAttribute('title'), false);
  trigger.setAttribute('aria-describedby', `${trigger.getAttribute('aria-describedby')} later-help`);
  ui.api.hide();
  assert.equal(trigger.getAttribute('aria-describedby'), 'existing-help later-help');
  assert.equal(trigger.getAttribute('title'), 'Native fallback');
});

test('a title-only control retains its accessible-name fallback while visible', () => {
  const ui = page(), trigger = ui.trigger();
  trigger.removeAttribute('aria-label'); trigger.setAttribute('title', 'Only control name');
  ui.event('focusin', trigger);
  assert.equal(ui.tip().hidden, false);
  assert.equal(trigger.getAttribute('title'), 'Only control name');
});

test('newly inserted triggers work without per-control initialization', () => {
  const ui = page(), first = ui.trigger();
  ui.event('pointerover', first);
  const later = ui.trigger('Later item');
  ui.event('focusin', later);
  assert.equal(ui.tip().textContent, 'Later item');
  assert.equal(first.hasAttribute('aria-describedby'), false);
  assert.equal(ui.body.children.filter(item => item.dataset.zTooltipFloating !== undefined).length, 1);
});

test('Escape dismisses before a parent dialog and stays dismissed until leaving the trigger', () => {
  const ui = page(), trigger = ui.trigger();
  ui.event('focusin', trigger);
  const key = ui.event('keydown', trigger, { key: 'Escape' });
  assert.equal(key.defaultPrevented, true);
  assert.equal(key.propagationStopped, true);
  assert.equal(ui.listeners.get('keydown')[0].options.capture, true);
  ui.event('pointerover', trigger);
  assert.equal(ui.tip().hidden, true);
  ui.event('pointerout', trigger); ui.event('focusout', trigger); ui.flush();
  ui.event('focusin', trigger);
  assert.equal(ui.tip().hidden, false);
  ui.api.hide();
  assert.equal(ui.event('keydown', trigger, { key: 'Escape' }).defaultPrevented, false);
});

for (const key of ['Enter', ' ']) {
  test(`${JSON.stringify(key)} activation dismisses the popup without swallowing the action`, () => {
    const ui = page(), trigger = ui.trigger();
    ui.event('focusin', trigger);
    assert.equal(ui.event('keydown', trigger, { key }).defaultPrevented, false);
    assert.equal(ui.tip().hidden, true);
  });
}

test('the pointer can cross the gap, enter the popup and leave it without flicker', () => {
  const ui = page(), trigger = ui.trigger();
  ui.event('pointerover', trigger); ui.event('pointerout', trigger);
  ui.event('pointerover', ui.tip()); ui.flush();
  assert.equal(ui.tip().hidden, false);
  ui.event('pointerout', ui.tip()); ui.flush();
  assert.equal(ui.tip().hidden, true);
});

test('moving through unrelated content still completes the pending hide', () => {
  const ui = page(), trigger = ui.trigger();
  ui.event('pointerover', trigger); ui.event('pointerout', trigger);
  ui.event('pointerover', ui.body); ui.flush();
  assert.equal(ui.tip().hidden, true);
});

test('leaving hover retains a keyboard-focused popup until focus also leaves', () => {
  const ui = page(), trigger = ui.trigger();
  ui.event('pointerover', trigger); ui.event('focusin', trigger); ui.event('pointerout', trigger); ui.flush();
  assert.equal(ui.tip().hidden, false);
  ui.event('focusout', trigger); ui.flush();
  assert.equal(ui.tip().hidden, true);
});

test('virtualized content changes update text and preserve a changed native fallback', () => {
  const ui = page(), trigger = ui.trigger('Row A');
  trigger.setAttribute('title', 'Fallback A'); ui.event('focusin', trigger);
  trigger.dataset.zTooltipText = 'Row B'; trigger.setAttribute('title', 'Fallback B'); ui.mutate(trigger);
  assert.equal(ui.tip().textContent, 'Row B');
  ui.api.hide();
  assert.equal(trigger.getAttribute('title'), 'Fallback B');
});

for (const [name, change] of [
  ['disabled', target => { target.disabled = true; }], ['hidden', target => { target.hidden = true; }],
  ['inert', target => { target.inert = true; }], ['invisible', target => { target.visibility = 'hidden'; }],
  ['disconnected', target => { target.isConnected = false; }], ['empty', target => { target.dataset.zTooltipText = ' '; }]
]) {
  test(`a ${name} trigger cannot retain a stale surface`, () => {
    const ui = page(), trigger = ui.trigger();
    ui.event('focusin', trigger); change(trigger); ui.mutate(trigger);
    assert.equal(ui.tip().hidden, true);
    assert.equal(trigger.hasAttribute('aria-describedby'), false);
  });
}

for (const [placement, rect, expected] of [
  ['top', { left: 200, right: 240, top: 2, bottom: 34, width: 40, height: 32 }, 'bottom'],
  ['bottom', { left: 200, right: 240, top: 450, bottom: 482, width: 40, height: 32 }, 'top'],
  ['left', { left: 2, right: 42, top: 160, bottom: 192, width: 40, height: 32 }, 'right'],
  ['right', { left: 600, right: 640, top: 160, bottom: 192, width: 40, height: 32 }, 'left']
]) {
  test(`${placement} placement flips away from the viewport edge`, () => {
    const ui = page(), trigger = ui.trigger(); trigger.dataset.zTooltipPlacement = placement; trigger.rect = rect;
    ui.event('focusin', trigger);
    assert.equal(ui.tip().dataset.zTooltipPlacement, expected);
    assert.ok(parseInt(ui.tip().style.left) >= 8);
    assert.ok(parseInt(ui.tip().style.top) >= 8);
  });
}

test('scroll and resize reposition the popup and hide off-screen anchors', () => {
  const ui = page(), trigger = ui.trigger(); ui.event('focusin', trigger);
  const previous = ui.tip().style.left;
  trigger.rect = { ...trigger.rect, left: 300, right: 340 }; ui.event('scroll', trigger);
  assert.notEqual(ui.tip().style.left, previous);
  ui.window.innerWidth = 200; ui.event('resize', ui.window);
  assert.equal(ui.tip().hidden, true);
});

test('click dismissal leaves the control action and focus unchanged', () => {
  const ui = page(), trigger = ui.trigger(); ui.event('focusin', trigger);
  const event = ui.event('click', trigger);
  assert.equal(event.defaultPrevented, false); assert.equal(event.propagationStopped, false);
  assert.equal(ui.tip().hidden, true); assert.equal(ui.focusCalls(), 0);
});

test('disposal restores descriptions, removes the portal and allows explicit restart', () => {
  const ui = page(), trigger = ui.trigger(); ui.event('focusin', trigger);
  const observer = ui.observer(); ui.api.dispose();
  assert.equal(ui.tip(), undefined); assert.equal(observer.disconnected, true);
  assert.equal(trigger.hasAttribute('aria-describedby'), false);
  assert.equal(ui.listeners.get('focusin').length, 0);
  ui.api.start(); ui.event('focusin', trigger); assert.equal(ui.tip().hidden, false);
});

test('starting twice does not duplicate event handling or the portal', () => {
  const ui = page(), trigger = ui.trigger(); ui.api.start(); ui.api.start(); ui.event('focusin', trigger);
  assert.equal(ui.listeners.get('focusin').length, 1);
  assert.equal(ui.body.children.filter(item => item.dataset.zTooltipFloating !== undefined).length, 1);
});

test('the dynamic contract does not consume diagram tooltip attributes or read input values', () => {
  const ui = page(), trigger = ui.trigger();
  delete trigger.dataset.zTooltipText; trigger.dataset.zTooltip = 'Existing diagram contract';
  ui.event('focusin', trigger); assert.equal(ui.tip(), undefined);
  trigger.dataset.zTooltipText = 'Explicit safe label';
  Object.defineProperty(trigger, 'value', { get() { throw new Error('Form values must not be read'); } });
  ui.event('focusin', trigger); assert.equal(ui.tip().textContent, 'Explicit safe label');
});
