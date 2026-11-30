const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const timerSource = fs.readFileSync(path.join(__dirname, "study-timer.js"), "utf8");
const adultGoalsSource = fs.readFileSync(path.join(__dirname, "adult-goals.js"), "utf8");
const script = fs.readFileSync(path.join(__dirname, "script.js"), "utf8").replaceAll("\r\n", "\n");
const renderStart = script.indexOf("function updateExperience(");
const renderEnd = script.indexOf("\n}\n", renderStart) + 3;
const experienceSource = script.slice(renderStart, renderEnd);
const pageStart = script.indexOf("function showPage(");
const pageSource = script.slice(pageStart, script.indexOf("\n}\n", pageStart) + 3);
const profileStart = script.indexOf('profileBtn.addEventListener("click", function() {');
const profileSource = script.slice(profileStart, script.indexOf("\n});", profileStart) + 4);

function setup({ hostname = "localhost", search = "", storage = new Map(), grade = "CHILD" } = {}) {
    let now = 0;
    let tick = null;
    const elements = new Map();
    const events = new Map();
    const key = "focusGrowStudy-1-1";
    const element = id => {
        if (!elements.has(id)) elements.set(id, {
            value: id === "studySchedule" ? "1" : "",
            textContent: "", style: {}, classList: { add() {}, remove() {} },
            addEventListener(name, callback) { this[name] = callback; }
        });
        return elements.get(id);
    };
    const context = vm.createContext({
        URLSearchParams, location: { hostname, search },
        document: {
            getElementById: element,
            querySelector: selector => selector.startsWith(".menu-item") ? null : element(selector),
            querySelectorAll: () => [".header", ".top-menu", "home", "goalPage", "timerPage", "recordPage", "boardPage"].map(element)
        },
        localStorage: {
            getItem: key => storage.get(key) ?? null,
            setItem: (key, value) => storage.set(key, value),
            removeItem: key => storage.delete(key)
        },
        navigator: { locks: { request: async (key, options, callback) => callback({}) } },
        performance: { now: () => now },
        setInterval: callback => { tick = callback; return 1; },
        clearInterval: () => { tick = null; },
        window: { addEventListener: (name, callback) => events.set(name, callback), scrollTo() {} },
        tasks: [{ scheduleId: 1, completed: false }],
        FocusGrowPlanning: {
            userId: () => 1, grade: () => grade,
            openAdultGoals: () => { element("adultGoalPage").hidden = false; },
            showError: error => { throw error; }
        },
        changeCharacter() {}, renderStudyRecords() {}, updateMyPage() {}, alert() {}, confirm: () => true,
        homeSections: [element("home")], menuItems: [],
        goalPage: element("goalPage"), timerPage: element("timerPage"), recordPage: element("recordPage"),
        boardPage: element("boardPage"), myPage: element("myPage"), profileBtn: element("profileBtn"),
        maxExp: 100, completedScheduleCount: 0, EXP_PER_TASK: 20, previousLevel: 1
    });
    vm.runInContext(adultGoalsSource + "\n" + timerSource + "\n" + experienceSource + "\n" + pageSource + "\n" + profileSource +
        "\nFocusGrowTimer.initialize(); globalThis.timer = FocusGrowTimer;", context);
    return {
        element, storage,
        start: () => element("startStudyBtn").click(),
        stop: () => element("endTimerBtn").click(),
        pause: () => element("pauseTimerBtn").click(),
        hide: () => events.get("pagehide")(),
        openPage: name => context.showPage(name),
        openMyPage: () => element("profileBtn").click(),
        advance(ms) { now += ms; if (tick) tick(); },
        state: () => JSON.parse(storage.get(key)),
        level: () => element("roomLevel").textContent,
        experience: () => context.timer.experience(),
        completeTasks(count) {
            context.completedScheduleCount = count;
            context.updateExperience();
        },
        async complete() {
            let body;
            await context.timer.complete(1, async value => { body = value; });
            return body;
        }
    };
}

test("test-mode stopwatch counts up and the actual gauge levels up at one minute", async () => {
    const app = setup();
    await app.start();
    assert.equal(app.element("timerDisplay").textContent, "00:00:00");
    app.advance(30000);
    assert.equal(app.element("timerDisplay").textContent, "00:00:30");
    assert.equal(app.element("timerProgressBar").style.width, "50%");
    assert.equal(app.element("expProgressBar").style.width, "50%");
    app.advance(29999);
    assert.equal(app.level(), "Lv.1");
    app.advance(1);
    assert.equal(app.level(), "Lv.2");
    assert.equal(app.element("timerProgressBar").style.width, "0%");
    assert.match(app.element("timerLevelNotice").textContent, /Lv\.2/);
    app.advance(15000);
    assert.equal(app.element("timerDisplay").textContent, "00:01:15");
    assert.equal(app.element("timerProgressBar").style.width, "25%");
    assert.equal(app.state().finished, false);
    app.stop();
    assert.equal((await app.complete()).studyTime, 1);
});

test("goal navigation uses the server account grade", () => {
    const adult = setup({ grade: "ADULT" });
    adult.openPage("goal");
    assert.equal(adult.element("goalPage").hidden, true);
    assert.equal(adult.element("adultGoalPage").hidden, false);

    for (const grade of ["CHILD", "BABY"]) {
        const app = setup({ grade });
        app.openPage("goal");
        assert.equal(app.element("goalPage").hidden, false);
    }
});

test("service mode awards one level for each full hour and continues counting", async () => {
    for (const options of [
        { hostname: "focusgrow.example" },
        { hostname: "focusgrow.example", search: "?timerMode=invalid" },
        { search: "?timerMode=service" }
    ]) {
        const app = setup(options);
        await app.start();
        app.advance(3599999);
        assert.equal(app.level(), "Lv.1");
        app.advance(1);
        assert.equal(app.level(), "Lv.2");
        assert.equal(app.element("timerDisplay").textContent, "01:00:00");
        app.advance(3600000);
        assert.equal(app.level(), "Lv.3");
        assert.equal(app.state().finished, false);
        app.stop();
        assert.equal((await app.complete()).studyTime, 120);
    }
});

test("paused time earns no EXP and separate sessions for one schedule accumulate", async () => {
    const app = setup({ hostname: "focusgrow.example", search: "?timerMode=test" });
    await app.start();
    app.advance(35000);
    app.pause();
    app.advance(120000);
    assert.equal(app.state().totalMs, 35000);
    app.pause();
    app.advance(10000);
    app.stop();
    await app.start();
    assert.equal(app.element("timerDisplay").textContent, "00:00:00");
    app.advance(15000);
    assert.equal(app.level(), "Lv.2");
    assert.equal(app.state().totalMs, 60000);
    app.stop();
    assert.equal((await app.complete()).studyTime, 1);
    assert.equal(app.experience(), 100);
});

test("test EXP is isolated and older measured time survives conversion", async () => {
    const storage = new Map([
        ["focusGrowStudyExp-1", "20"],
        ["focusGrowStudy-1-1", JSON.stringify({
            totalMs: 60000, sessionMs: 60000, durationMs: 1500000, finished: false
        })]
    ]);
    const testMode = setup({ storage });
    await testMode.start();
    assert.equal(testMode.experience(), 0);
    assert.equal(testMode.element("timerDisplay").textContent, "00:00:00");
    testMode.advance(60000);
    testMode.stop();
    assert.equal(testMode.experience(), 100);
    assert.equal(storage.get("focusGrowUnlocked-windowItem-test"), "true");
    assert.equal(storage.has("focusGrowUnlocked-windowItem"), false);

    const service = setup({ search: "?timerMode=service", storage });
    await service.start();
    assert.equal(service.experience(), 20);
    assert.equal(service.level(), "Lv.1");
    assert.equal(service.state().totalMs, 120000);
    service.stop();
    assert.equal((await service.complete()).studyTime, 2);
});

test("two 30-second sessions count as one minute and EXP continues after schedule completion", async () => {
    const app = setup();
    await app.start();
    app.advance(30000);
    app.stop();
    await app.start();
    app.advance(30000);
    assert.equal((await app.complete()).studyTime, 1);
    app.advance(60000);
    assert.equal(app.level(), "Lv.3");
    assert.equal(app.element("timerDisplay").textContent, "00:01:30");
    app.stop();
    assert.equal(app.storage.has("focusGrowStudy-1-1"), false);
});

test("opening the same unfinished session restores its count without adding time while away", async () => {
    const before = setup();
    await before.start();
    before.advance(15000);
    before.hide();

    const after = setup({ storage: before.storage });
    await after.start();
    assert.equal(after.element("timerDisplay").textContent, "00:00:15");
    assert.equal(after.element("timerProgressBar").style.width, "25%");
    after.advance(45000);
    assert.equal(after.level(), "Lv.2");
    after.stop();
});

test("existing completed-task EXP still contributes to the shared level", async () => {
    const storage = new Map([["focusGrowStudyExp-1", "20"]]);
    const app = setup({ search: "?timerMode=service", storage });
    await app.start();
    assert.equal(app.element("timerExp").textContent, "Lv.1 · 20 / 100 EXP");
    app.completeTasks(1);
    assert.equal(app.element("timerExp").textContent, "Lv.1 · 40 / 100 EXP");
    app.stop();
});

test("returning from records or MY keeps the active or paused stopwatch and permits stopping", async () => {
    const app = setup();
    await app.start();
    app.advance(20000);
    app.openPage("record");
    assert.equal(app.element("timerPage").hidden, true);
    assert.equal(app.element("headerTimerBtn").hidden, false);
    app.advance(20000);
    app.element("headerTimerBtn").click();
    assert.equal(app.element("timerPage").hidden, false);
    assert.equal(app.element("timerDisplay").textContent, "00:00:40");

    app.pause();
    app.openMyPage();
    assert.equal(app.element("myPage").hidden, false);
    assert.equal(app.element("myTimerBtn").hidden, false);
    app.advance(60000);
    app.element("myTimerBtn").click();
    assert.equal(app.element("myPage").hidden, true);
    assert.equal(app.element(".header").hidden, false);
    assert.equal(app.element("timerPage").hidden, false);
    assert.equal(app.element("timerDisplay").textContent, "00:00:40");
    assert.match(app.element("pauseTimerBtn").textContent, /다시 시작/);

    app.pause();
    app.openPage("home");
    assert.equal(app.element("startStudyBtn").textContent, "타이머로 돌아가기");
    await app.start();
    app.advance(20000);
    app.stop();
    assert.equal(app.element("headerTimerBtn").hidden, true);
    assert.equal(app.element("myTimerBtn").hidden, true);
    assert.equal(app.element("startStudyBtn").textContent, "▶ 공부 시작하기");
    assert.equal((await app.complete()).studyTime, 1);
});
