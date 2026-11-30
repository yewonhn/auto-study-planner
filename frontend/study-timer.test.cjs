const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, 'study-timer.js'), 'utf8');

function setup(hostname = 'localhost', search = '', previous) {
    let now = 0, tick;
    const elements = new Map(), storage = new Map();
    const key = 'focusGrowStudy-1-1';
    if (previous) storage.set(key, JSON.stringify(previous));
    const element = id => {
        if (!elements.has(id)) elements.set(id, {
            value: id === 'studySchedule' ? '1' : '25', style: {},
            addEventListener(name, fn) { this[name] = fn; }
        });
        return elements.get(id);
    };
    const context = vm.createContext({
        URLSearchParams, location: { hostname, search },
        document: { getElementById: element },
        localStorage: {
            getItem: key => storage.get(key) ?? null,
            setItem: (key, value) => storage.set(key, value),
            removeItem: key => storage.delete(key)
        },
        navigator: { locks: { request: async (key, options, callback) => callback({}) } },
        performance: { now: () => now },
        setInterval: fn => { tick = fn; return 1; }, clearInterval: () => { tick = null; },
        window: { addEventListener() {} }, tasks: [{ scheduleId: 1, completed: false }],
        FocusGrowPlanning: { userId: () => 1, showError: error => { throw error; } },
        changeCharacter() {}, showPage() {}, alert() {}, confirm: () => true,
        studyExp: 0, EXP_PER_STUDY: 1, saveStudyExp() {}, updateExperience() {}
    });
    vm.runInContext(source + '\nFocusGrowTimer.initialize(); globalThis.timer = FocusGrowTimer;', context);
    return {
        element, start: () => element('startStudyBtn').click(),
        advance(ms) { now += ms; if (tick) tick(); },
        state: () => JSON.parse(storage.get(key)),
        async complete() {
            let body;
            await context.timer.complete(1, async value => { body = value; });
            return body;
        }
    };
}

test('localhost defaults to 10 seconds and sends only actual measured minutes', async () => {
    const app = setup(); await app.start();
    assert.equal(app.state().durationMs, 10000);
    app.advance(10000);
    assert.equal(app.state().finished, true);
    assert.equal(app.state().totalMs, 10000);
    assert.equal((await app.complete()).studyTime, 0);
});

test('deployed host defaults to selected service duration; invalid override is ignored', async () => {
    for (const search of ['', '?timerMode=invalid']) {
        const app = setup('focusgrow.example', search); await app.start();
        assert.equal(app.state().durationMs, 25 * 60000);
        app.advance(10000);
        assert.equal(app.state().finished, false);
        app.advance(1490000);
        assert.equal(app.state().finished, true);
        assert.equal((await app.complete()).studyTime, 25);
    }
});

test('explicit overrides select service locally and test on a remote host', async () => {
    for (const [host, search, duration] of [
        ['localhost', '?timerMode=service', 1500000],
        ['focusgrow.example', '?timerMode=test', 10000],
        ['127.0.0.1', '', 10000], ['[::1]', '', 10000]
    ]) {
        const app = setup(host, search); await app.start();
        assert.equal(app.state().durationMs, duration);
    }
});

test('pause and stop confirmation exclude idle time; cumulative test sessions retain actual time', async () => {
    const app = setup(); await app.start(); app.advance(4000);
    app.element('pauseTimerBtn').click(); app.advance(120000);
    assert.equal(app.state().totalMs, 4000);
    app.element('pauseTimerBtn').click(); app.advance(3000);
    app.element('endTimerBtn').click();
    assert.equal(app.state().totalMs, 7000);
    await app.start(); app.advance(10000);
    assert.equal(app.state().totalMs, 17000);
    assert.equal((await app.complete()).studyTime, 0);
});

test('switching mode resets only countdown and preserves previously measured time', async () => {
    const app = setup('localhost', '', {
        totalMs: 60000, sessionMs: 60000, durationMs: 1500000, finished: false
    });
    await app.start();
    assert.equal(app.state().durationMs, 10000);
    assert.equal(app.state().sessionMs, 0);
    app.advance(10000);
    assert.equal(app.state().totalMs, 70000);
    assert.equal((await app.complete()).studyTime, 1);
});
