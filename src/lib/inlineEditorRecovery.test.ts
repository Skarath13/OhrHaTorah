import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const component = readFileSync(new URL('../components/admin/InlineEditor.astro', import.meta.url), 'utf8');
const script = component.match(/<script is:inline>([\s\S]*?)<\/script>/)?.[1];
assert.ok(script, 'the inline editor has a browser script');

function field(key: string) {
    const classes = new Set<string>();
    return {
        dataset: { editable: key },
        classList: {
            add: (name: string) => classes.add(name),
            remove: (name: string) => classes.delete(name),
            toggle: (name: string, enabled: boolean) => enabled ? classes.add(name) : classes.delete(name),
            contains: (name: string) => classes.has(name),
        },
        hasAttribute: (name: string) => name === 'data-editable',
        innerHTML: '<strong>Initial text</strong>',
    };
}

const response = (status = 200) => ({ status, ok: status === 200, json: async () => ({ success: status === 200 }) });

// Exercise the actual closure. Substitute the DOM startup and the two visual
// renderers so these tests never mount an editor or contact a remote service.
function editor(fetch: (url: string, init: RequestInit) => Promise<unknown>) {
    const start = script!.indexOf("if (document.readyState === 'loading')");
    assert.ok(start > 0);
    const feedback: string[] = [];
    const ui = vm.runInNewContext(script!.slice(0, start) + `
        isEditMode = true;
        updateUI = () => {};
        showToast = message => feedback.push(message);
        return {
            pendingChanges, saveAllChanges, changeCount, previewImage, restoreOriginals,
            discardAllChanges, handleBeforeUnload,
            busy: () => pendingAction !== null,
            setActive: el => { currentlyEditing = el; }
        };
    })();`, {
        document: { getElementById() {}, cookie: 'oht_csrf=sample' },
        fetch, feedback, confirm: () => true,
    });
    function edit(key: string, final: string) {
        const element = { ...field(key), _ohtSession: { finish: () => final } };
        ui.pendingChanges.set(key, { type: 'rich', element, original: 'initial', current: 'initial', originalHTML: element.innerHTML });
        ui.setActive(element);
        return element;
    }
    return { ...ui, edit, feedback };
}

test('Save finishes an active editor before posting and ignores a second activation in flight', async () => {
    const requests: RequestInit[] = [];
    let resolve!: (value: unknown) => void;
    const ui = editor(async (_url, init) => {
        requests.push(init);
        return new Promise(done => { resolve = done; });
    });
    const value = JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] });
    const element = ui.edit('about.intro', value);
    const first = ui.saveAllChanges();
    assert.equal(ui.busy(), true);
    await ui.saveAllChanges();
    assert.equal(requests.length, 1);
    assert.deepEqual(JSON.parse(String(requests[0].body)), { key: 'about.intro', value, contentType: 'json' });
    assert.equal(new Headers(requests[0].headers).get('X-CSRF-Token'), 'sample');
    resolve(response());
    await first;
    assert.equal(ui.busy(), false);
    assert.equal(ui.changeCount(), 0);
    assert.equal(element.classList.contains('modified'), false);
});

test('opening an editor without changing it neither posts nor warns on navigation', async () => {
    let sent = 0;
    const ui = editor(async () => { sent++; return response(); });
    const element = ui.edit('about.intro', 'initial');
    ui.handleBeforeUnload({ preventDefault: () => assert.fail('no change') });
    await ui.saveAllChanges();
    assert.equal(sent, 0);
    assert.equal(ui.pendingChanges.size, 0);
    assert.equal(element.innerHTML, '<strong>Initial text</strong>');
});

test('only unconfirmed fields survive a partial save, including a network failure', async () => {
    const keys: string[] = [];
    const ui = editor(async (_url, init) => {
        keys.push(JSON.parse(String(init.body)).key);
        if (keys.length === 1) throw new TypeError('Offline');
        return response(keys.length === 3 ? 500 : 200);
    });
    for (const key of ['intro', 'about', 'visit']) {
        ui.pendingChanges.set(key, { element: field(key), type: 'rich', original: 'before', current: 'after' });
    }
    await ui.saveAllChanges();
    assert.deepEqual([...ui.pendingChanges.keys()], ['intro', 'visit']);
    assert.match(ui.feedback.at(-1), /1 saved, 2 unconfirmed/);
    await ui.saveAllChanges();
    assert.deepEqual(keys, ['intro', 'about', 'visit', 'intro', 'visit']);
    assert.equal(ui.changeCount(), 0);
});

test('an expired session stops the batch and Discard restores unsaved markup', async () => {
    let sent = 0;
    const ui = editor(async () => { sent++; return response(403); });
    const title = field('title');
    ui.pendingChanges.set('title', { element: title, type: 'rich', original: 'a', current: 'b', originalHTML: title.innerHTML });
    title.innerHTML = 'Edited title';
    ui.edit('intro', 'also changed');
    await ui.saveAllChanges();
    assert.equal(sent, 1);
    assert.equal(ui.changeCount(), 2);
    assert.match(ui.feedback.at(-1), /session expired/);
    ui.discardAllChanges();
    assert.equal(ui.changeCount(), 0);
    assert.equal(title.innerHTML, '<strong>Initial text</strong>');
});

test('replacing a photo twice and discarding restores the original responsive image', () => {
    const ui = editor(async () => { throw new Error('no network expected'); });
    const original = { src: '/images/cover.webp', srcset: '/images/small.webp 480w', sizes: '45vw' };
    const attrs = new Map(Object.entries(original));
    const photo = {
        ...field('cover'), dataset: { editableImage: 'cover' },
        set src(value: string) { attrs.set('src', value); },
        getAttribute: (name: string) => attrs.get(name) ?? null,
        setAttribute: (name: string, value: string) => attrs.set(name, value),
        removeAttribute: (name: string) => attrs.delete(name),
    };
    ui.previewImage(photo, 'https://example.com/example.jpg');
    assert.equal(ui.changeCount(), 0);
    ui.previewImage(photo, '/api/images/serve/one.webp');
    ui.previewImage(photo, '/api/images/serve/two.webp');
    assert.deepEqual(Object.fromEntries(attrs), { src: '/api/images/serve/two.webp' });
    assert.equal(ui.changeCount(), 1);
    ui.discardAllChanges();
    assert.deepEqual(Object.fromEntries(attrs), original);
    assert.equal(ui.changeCount(), 0);
});
