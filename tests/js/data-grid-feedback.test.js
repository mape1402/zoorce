const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '../../src/Zoorce.Web.UI.DataGrid/wwwroot/js/zoorce-data-grid.js'), 'utf8');

function createGrid(binding = {}, loadMode = 'Pagination') {
    const requests = [];
    const handlers = new Map();
    const timers = new Map();
    const attributes = new Map();
    let nextTimer = 0;
    const element = () => ({ hidden: false, textContent: '', children: [], append(child) { this.children.push(child); }, dataset: {}, addEventListener() {} });
    const search = element();
    search.addEventListener = (name, callback) => handlers.set(name, callback);
    const body = { ...element(), replaceChildren(fragment) { this.rows = fragment; } };
    const advance = element();
    advance.addEventListener = (name, callback) => handlers.set('advance', callback);
    const nodes = {
        [loadMode === 'Pagination' ? '[data-z-grid-next]' : '[data-z-grid-load-more]']: advance,
        '[data-z-grid-config]': { textContent: JSON.stringify({ columns: [], loadMode, rowKeyField: 'id', pageSize: 2, binding }) },
        '[data-z-grid-body]': body,
        '[data-z-grid-search]': search,
        '[data-z-grid-loading]': element(),
        '[data-z-grid-state]': element(),
        '[data-z-grid-empty]': element(),
        '[data-z-grid-summary]': element()
    };
    const root = {
        matches: () => true,
        querySelector: selector => nodes[selector] ?? null,
        querySelectorAll: () => [],
        addEventListener() {},
        dispatchEvent() {},
        setAttribute: (key, value) => attributes.set(key, value)
    };
    const window = {
        ZoorceData: { request(options) {
            return new Promise((resolve, reject) => requests.push({ options, resolve, reject }));
        } },
        setTimeout(callback) { const id = ++nextTimer; timers.set(id, callback); return id; },
        clearTimeout: id => timers.delete(id)
    };
    vm.runInNewContext(script, {
        window, AbortController, CustomEvent: class {},
        document: { querySelectorAll: () => [], createDocumentFragment: element, createElement: element }
    });
    window.ZoorceDataGrid.mount(root);
    return {
        nodes, requests, attributes, body, advance,
        nextPage: () => handlers.get('advance')(),
        search(value) { handlers.get('input')({ currentTarget: { value } }); },
        runDebounce() { const callbacks = [...timers.values()]; timers.clear(); callbacks.forEach(callback => callback()); },
        dispose: () => window.ZoorceDataGrid.dispose(root)
    };
}

const settle = () => new Promise(resolve => setImmediate(resolve));

test('pending first load shows progress without a false empty result', async () => {
    const grid = createGrid();
    assert.equal(grid.attributes.get('aria-busy'), 'true');
    assert.equal(grid.nodes['[data-z-grid-loading]'].hidden, false);
    assert.equal(grid.nodes['[data-z-grid-empty]'].hidden, true);
    grid.requests[0].resolve({ items: [], hasMore: false });
    await settle();
    assert.equal(grid.attributes.get('aria-busy'), 'false');
    assert.equal(grid.nodes['[data-z-grid-loading]'].hidden, true);
    assert.equal(grid.nodes['[data-z-grid-empty]'].textContent, 'No records yet.');
    assert.equal(grid.nodes['[data-z-grid-empty]'].hidden, false);
});

test('search shows progress during debounce and distinguishes no matching results', async () => {
    const grid = createGrid();
    grid.requests[0].resolve({ items: [] });
    await settle();
    grid.search('missing');
    assert.equal(grid.requests.length, 1);
    assert.equal(grid.nodes['[data-z-grid-state]'].textContent, 'Searching…');
    assert.equal(grid.nodes['[data-z-grid-empty]'].hidden, true);
    grid.runDebounce();
    assert.equal(grid.requests[1].options.query.search, 'missing');
    grid.requests[1].resolve({ items: [] });
    await settle();
    assert.equal(grid.nodes['[data-z-grid-empty]'].textContent, 'No matching records. Try another search.');
});

test('superseded adapter results cannot replace the current search or clear its progress', async () => {
    const grid = createGrid();
    grid.search('latest');
    assert.equal(grid.requests[0].options.signal.aborted, true);
    grid.runDebounce();
    // A custom adapter may ignore AbortSignal; the controller must still fence it.
    grid.requests[0].resolve({ items: [{ id: 'stale' }] });
    await settle();
    assert.equal(grid.body.rows, undefined);
    assert.equal(grid.attributes.get('aria-busy'), 'true');
    assert.equal(grid.nodes['[data-z-grid-loading]'].hidden, false);
    grid.requests[1].resolve({ items: [] });
    await settle();
    assert.equal(grid.nodes['[data-z-grid-empty]'].textContent, 'No matching records. Try another search.');
    assert.equal(grid.attributes.get('aria-busy'), 'false');
});

test('failed load reports an error without claiming the dataset is empty', async () => {
    const grid = createGrid();
    grid.requests[0].reject(new Error('offline'));
    await settle();
    assert.equal(grid.nodes['[data-z-grid-state]'].textContent, 'Unable to load records.');
    assert.equal(grid.nodes['[data-z-grid-empty]'].hidden, true);
    assert.equal(grid.nodes['[data-z-grid-loading]'].hidden, true);
});

for (const reason of [Object.assign(new Error('adapter timeout'), { name: 'AbortError' }), null, 'adapter failed']) {
    test(`an active adapter failure always produces visible error feedback: ${String(reason)}`, async () => {
        const grid = createGrid();
        grid.requests[0].reject(reason);
        await settle();
        assert.equal(grid.nodes['[data-z-grid-state]'].textContent, 'Unable to load records.');
        assert.equal(grid.nodes['[data-z-grid-empty]'].hidden, true);
        assert.equal(grid.attributes.get('aria-busy'), 'false');
    });
}

test('an aborted superseded adapter cannot replace current search feedback with an error', async () => {
    const grid = createGrid();
    grid.search('latest');
    grid.requests[0].reject(null);
    await settle();
    assert.equal(grid.nodes['[data-z-grid-state]'].textContent, 'Searching…');
    assert.equal(grid.attributes.get('aria-busy'), 'true');
    grid.runDebounce();
    grid.requests[1].resolve({ items: [] });
    await settle();
    assert.equal(grid.nodes['[data-z-grid-state]'].textContent, '');
});

test('explicit loading configuration can hide previous rows and disable visual feedback', async () => {
    const grid = createGrid({ loading: { enabled: false, keepPreviousContent: false } });
    assert.equal(grid.body.hidden, true);
    assert.equal(grid.nodes['[data-z-grid-loading]'].hidden, true);
    assert.equal(grid.attributes.get('aria-busy'), 'true');
    grid.requests[0].resolve({ items: [] });
    await settle();
    assert.equal(grid.body.hidden, false);
});

test('dispose prevents a late adapter response from touching the grid', async () => {
    const grid = createGrid();
    grid.dispose();
    grid.requests[0].resolve({ items: [{ id: 'late' }] });
    await settle();
    assert.equal(grid.body.rows, undefined);
});

for (const mode of ['Pagination', 'InfiniteScroll']) {
    test(mode + ' leaves prerendered rows uncounted until the first successful response', async () => {
        const grid = createGrid({}, mode);
        const summary = grid.nodes['[data-z-grid-summary]'];
        grid.body.rows = ['a', 'b', 'c'];
        grid.requests[0].reject(new Error('503'));
        await settle();
        assert.deepEqual(grid.body.rows, ['a', 'b', 'c']);
        assert.equal(summary.textContent, '');
        grid.search('red');
        grid.runDebounce();
        grid.requests[1].resolve({ items: [{ id: 1 }, { id: 2 }], totalCount: null });
        await settle();
        assert.equal(summary.textContent, 'Showing 2 records');
    });

    test(mode + ' requires a successful first page after a query change and allows same-page retry', async () => {
        const grid = createGrid({}, mode);
        const search = value => { grid.search(value); grid.runDebounce(); };
        const rows = () => grid.body.rows.children.map(row => row.dataset.zGridKey);
        search('red');
        grid.requests[1].resolve({ items: [{ id: 'red1' }, { id: 'red2' }], hasMore: true });
        await settle();
        search('blue');
        grid.requests[2].reject(new Error('503'));
        await settle();
        assert.deepEqual(rows(), ['red1', 'red2']);
        assert.ok(grid.advance.disabled || grid.advance.hidden);
        grid.nextPage();
        assert.equal(grid.requests.length, 3);
        search('blue');
        assert.equal(grid.requests[3].options.query.page, 1);
        grid.requests[3].resolve({ items: [{ id: 'blue1' }, { id: 'blue2' }], hasMore: true });
        await settle();
        assert.equal(grid.advance.disabled || grid.advance.hidden, false);
        grid.nextPage();
        grid.requests[4].reject(new Error('503'));
        await settle();
        assert.equal(grid.advance.disabled || grid.advance.hidden, false);
        grid.nextPage();
        assert.equal(grid.requests[4].options.query.page, 2);
        assert.equal(grid.requests[5].options.query.page, 2);
        grid.requests[5].resolve({ items: [{ id: 'blue3' }], totalCount: 3 });
        await settle();
        assert.deepEqual(rows(), mode === 'Pagination' ? ['blue3'] : ['blue1', 'blue2', 'blue3']);
        assert.equal(grid.nodes['[data-z-grid-summary]'].textContent,
            mode === 'Pagination' ? 'Showing 1 of 3' : 'Showing 3 loaded of 3');
    });
}
