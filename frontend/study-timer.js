/* 내부 시간은 밀리초, 완료 API와 DB study_time은 누적 시간을 내림한 정수 분이다. */
const FocusGrowTimer = (() => {
    // Explicit overrides apply to this URL only; deployment defaults to service mode.
    const requestedMode = new URLSearchParams(location.search).get("timerMode");
    const localHost = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(location.hostname);
    const mode = ["test", "service"].includes(requestedMode)
        ? requestedMode : (localHost ? "test" : "service");
    const activeStatus = mode === "test"
        ? "🧪 테스트 모드 · 실제 10초 집중 중" : "🌱 집중하고 있어요!";
    let running = null;
    let interval = null;
    let releaseLock = null;
    let savingCompletion = false;
    const byId = id => document.getElementById(id);

    function storageKey(scheduleId) {
        return `focusGrowStudy-${FocusGrowPlanning.userId()}-${scheduleId}`;
    }

    function read(scheduleId) {
        try {
            const value = JSON.parse(localStorage.getItem(storageKey(scheduleId)));
            if (value && Number.isFinite(value.totalMs) && value.totalMs >= 0
                && Number.isFinite(value.sessionMs) && value.sessionMs >= 0
                && Number.isFinite(value.durationMs) && value.durationMs > 0) return value;
        } catch { /* 손상된 임시 데이터는 사용하지 않는다. */ }
        return { totalMs: 0, sessionMs: 0, durationMs: 0, finished: true };
    }

    function persist() {
        if (running) localStorage.setItem(storageKey(running.id), JSON.stringify(running.state));
    }

    function updateDisplay() {
        if (!running) return;
        const remaining = Math.max(0, running.state.durationMs - running.state.sessionMs);
        byId("timerDisplay").textContent = `${Math.ceil(remaining / 60000)}분`;
        byId("timerProgressBar").style.width = `${remaining / running.state.durationMs * 100}%`;
    }

    function checkpoint() {
        if (!running || running.startedAt === null) return;
        const now = performance.now();
        const elapsed = Math.min(Math.max(0, now - running.startedAt),
            running.state.durationMs - running.state.sessionMs);
        running.state.totalMs += elapsed;
        running.state.sessionMs += elapsed;
        running.startedAt = now;
        persist();
        updateDisplay();
    }

    function stopInterval() {
        clearInterval(interval);
        interval = null;
        if (running) running.startedAt = null;
    }

    function unlock() {
        if (releaseLock) releaseLock();
        releaseLock = null;
    }

    function finish(completed) {
        checkpoint();
        stopInterval();
        running.state.finished = true;
        // 알림 전에 상태를 확정하므로 새로고침으로 완료 알림을 재생하지 않는다.
        persist();
        unlock();
        running = null;
        byId("startStudyBtn").disabled = false;
        changeCharacter(completed ? "happy" : "idle");
        showPage("home");
        updateHint();
        if (completed) {
            studyExp += EXP_PER_STUDY;
            saveStudyExp();
            updateExperience(true);
        }
        alert(completed
            ? "집중 시간을 채웠습니다. 할 일을 끝냈다면 일정의 완료 체크를 눌러 주세요."
            : "학습 시간을 이 브라우저에 임시 저장했습니다. 일정 완료 시 서버에 함께 저장됩니다.");
    }

    function tick() {
        checkpoint();
        if (running && running.state.sessionMs >= running.state.durationMs) finish(true);
    }

    function updateHint() {
        const id = Number(byId("studySchedule").value);
        const minutes = id ? Math.floor(read(id).totalMs / 60000) : 0;
        byId("studyPendingHint").textContent = `미전송 학습 시간 ${minutes}분 · 일정 완료 시 서버 저장`;
    }

    async function start() {
        if (running || savingCompletion) return;
        const id = Number(byId("studySchedule").value);
        if (!tasks.some(task => task.scheduleId === id && !task.completed)) {
            alert("먼저 공부할 미완료 일정을 선택해 주세요.");
            return;
        }
        const minutes = Number(byId("studyMinutes").value);
        if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) {
            alert("집중 시간은 1~600분으로 입력해 주세요.");
            return;
        }
        if (!navigator.locks) {
            alert("안전한 타이머 실행을 위해 localhost의 최신 브라우저를 사용해 주세요.");
            return;
        }
        byId("startStudyBtn").disabled = true;
        try {
            await new Promise((resolve, reject) => {
                navigator.locks.request(storageKey(id), { ifAvailable: true }, async lock => {
                    if (!lock) throw new Error("다른 탭에서 이 일정을 공부 중입니다.");
                    const state = read(id);
                    if (state.finished || state.sessionMs >= state.durationMs
                        || (state.mode || "service") !== mode) {
                        state.durationMs = mode === "test" ? 10000 : minutes * 60000;
                        state.sessionMs = 0;
                        state.finished = false;
                    }
                    state.mode = mode;
                    localStorage.setItem(`focusGrowStudyMinutes-${FocusGrowPlanning.userId()}`, String(minutes));
                    running = { id, state, startedAt: performance.now() };
                    persist();
                    byId("pauseTimerBtn").textContent = "⏸ 일시정지";
                    byId("timerStatus").textContent = activeStatus;
                    showPage("timer");
                    byId("timerPage").hidden = false;
                    changeCharacter("study");
                    updateDisplay();
                    interval = setInterval(tick, 250);
                    resolve();
                    await new Promise(release => { releaseLock = release; });
                }).catch(reject);
            });
        } catch (error) {
            byId("startStudyBtn").disabled = false;
            FocusGrowPlanning.showError(error);
        }
    }

    function pause() {
        if (!running) return;
        if (running.startedAt === null) {
            running.startedAt = performance.now();
            interval = setInterval(tick, 250);
            byId("pauseTimerBtn").textContent = "⏸ 일시정지";
            byId("timerStatus").textContent = activeStatus;
            changeCharacter("study");
        } else {
            checkpoint();
            if (running.state.sessionMs >= running.state.durationMs) { finish(true); return; }
            stopInterval();
            persist();
            byId("pauseTimerBtn").textContent = "▶ 다시 시작";
            byId("timerStatus").textContent = "☕ 잠시 쉬고 있어요!";
            changeCharacter("tired");
        }
    }

    function refreshOptions() {
        const select = byId("studySchedule");
        const selected = select.value;
        select.replaceChildren();
        for (const task of tasks.filter(task => !task.completed)) {
            const option = document.createElement("option");
            option.value = task.scheduleId;
            option.textContent = `${task.title} · 배정량 ${task.amount}`;
            select.append(option);
        }
        if ([...select.options].some(option => option.value === selected)) select.value = selected;
        updateHint();
    }

    async function complete(id, send) {
        if (running || savingCompletion) throw new Error("타이머를 중지한 뒤 일정을 완료해 주세요.");
        savingCompletion = true;
        try {
            // 다른 탭의 실행·완료와 같은 잠금을 사용한다.
            return await navigator.locks.request(storageKey(id), { ifAvailable: true }, async lock => {
                if (!lock) throw new Error("다른 탭에서 이 일정을 공부 중입니다.");
                const state = read(id);
                const hasMeasurement = localStorage.getItem(storageKey(id)) !== null;
                const body = hasMeasurement ? { studyTime: Math.floor(state.totalMs / 60000) } : undefined;
                const result = await send(body);
                localStorage.removeItem(storageKey(id));
                updateHint();
                return result;
            });
        } finally { savingCompletion = false; }
    }

    function resetUser() {
        if (running) { checkpoint(); stopInterval(); persist(); unlock(); running = null; }
        byId("startStudyBtn").disabled = false;
        byId("studyMinutes").value = localStorage.getItem(`focusGrowStudyMinutes-${FocusGrowPlanning.userId()}`) || "25";
        refreshOptions();
    }

    function initialize() {
        byId("startStudyBtn").addEventListener("click", start);
        byId("pauseTimerBtn").addEventListener("click", pause);
        byId("endTimerBtn").addEventListener("click", () => {
            if (!running) return;
            const wasRunning = running.startedAt !== null;
            checkpoint();
            stopInterval();
            if (confirm("공부를 중지하고 지금까지의 시간을 임시 저장할까요?")) finish(false);
            else if (wasRunning) {
                running.startedAt = performance.now();
                interval = setInterval(tick, 250);
            }
        });
        byId("studySchedule").addEventListener("change", updateHint);
        window.addEventListener("pagehide", () => { checkpoint(); stopInterval(); persist(); unlock(); });
        window.addEventListener("pageshow", () => {
            if (running && running.startedAt === null) { running = null; resetUser(); showPage("home"); }
        });
    }

    return { initialize, refreshOptions, complete, resetUser };
})();
