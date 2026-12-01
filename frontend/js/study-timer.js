/* 내부 시간은 밀리초, 완료 API와 DB study_time은 누적 시간을 내림한 정수 분이다. */
const FocusGrowTimer = (() => {
    // Explicit overrides apply to this URL only; deployment defaults to service mode.
    const requestedMode = new URLSearchParams(location.search).get("timerMode");
    const localHost = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(location.hostname);
    const mode = ["test", "service"].includes(requestedMode)
        ? requestedMode : (localHost ? "test" : "service");
    const levelIntervalMs = mode === "test" ? 60_000 : 3_600_000;
    const progressSuffix = mode === "test" ? "-test" : "";
    const activeStatus = mode === "test"
        ? "🧪 테스트 모드 · 누적 1분마다 레벨업" : "🌱 집중하고 있어요!";
    let running = null;
    let interval = null;
    let heartbeat = null;
    let stopping = false;
    let releaseLock = null;
    let savingCompletion = false;
    const byId = id => document.getElementById(id);

    function storageKey(scheduleId, userId = FocusGrowPlanning.userId()) {
        return `focusGrowStudy-${userId}-${scheduleId}`;
    }

    function lockKey(userId) {
        return `focusGrowStudyTimer-${userId}`;
    }

    function progressKey(userId) {
        return `focusGrowStudyProgress-${userId}${progressSuffix}`;
    }

    function readProgress(key) {
        const value = Number(localStorage.getItem(key));
        return Number.isFinite(value) && value >= 0 ? value : 0;
    }

    function experience() {
        const userId = FocusGrowPlanning.userId();
        if (!userId) return 0;
        const previousExp = mode === "service" ? readProgress(`focusGrowStudyExp-${userId}`) : 0;
        return previousExp + readProgress(progressKey(userId)) * maxExp / levelIntervalMs;
    }

    function read(scheduleId) {
        try {
            const value = JSON.parse(localStorage.getItem(storageKey(scheduleId)));
            if (value && Number.isFinite(value.totalMs) && value.totalMs >= 0
                && Number.isFinite(value.sessionMs) && value.sessionMs >= 0) return value;
        } catch { /* 손상된 임시 데이터는 사용하지 않는다. */ }
        return { totalMs: 0, sessionMs: 0, finished: true };
    }

    function persist() {
        if (running && !running.server && !running.scheduleCompleted) {
            localStorage.setItem(storageKey(running.id, running.userId), JSON.stringify(running.state));
        }
    }

    function updateDisplay() {
        if (!running) return;
        const seconds = Math.floor(running.state.sessionMs / 1000);
        const time = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
        byId("timerDisplay").textContent = time.map(part => String(part).padStart(2, "0")).join(":");
    }

    function syncControls() {
        const active = Boolean(running);
        byId("startStudyBtn").textContent = active ? "타이머로 돌아가기" : "▶ 공부 시작하기";
        byId("headerTimerBtn").hidden = !active || !byId("timerPage").hidden;
        byId("myTimerBtn").hidden = !active;
    }

    function returnToTimer() {
        if (!running) return;
        checkpoint();
        showPage("timer");
        updateDisplay();
    }

    function checkpoint() {
        if (!running || running.startedAt === null) return;
        const now = performance.now();
        const elapsed = Math.floor(now - running.startedAt);
        if (elapsed <= 0) return;
        running.state.totalMs += elapsed;
        running.state.sessionMs += elapsed;
        running.startedAt += elapsed;
        if (!running.server) {
            const key = progressKey(running.userId);
            localStorage.setItem(key, String(readProgress(key) + elapsed));
        }
        persist();
        updateDisplay();
        if (!running.server) updateExperience("timer");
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

    function finish() {
        checkpoint();
        stopInterval();
        const scheduleCompleted = running.scheduleCompleted;
        const server = running.server;
        running.state.finished = true;
        persist();
        unlock();
        running = null;
        clearInterval(heartbeat);
        heartbeat = null;
        byId("startStudyBtn").disabled = false;
        changeCharacter("idle");
        showPage("home");
        updateHint();
        if (server) return;
        alert(scheduleCompleted ? "공부를 종료했습니다. 추가 공부는 경험치에 반영됐습니다."
            : "학습 시간을 이 브라우저에 임시 저장했습니다. 일정 완료 시 서버에 함께 저장됩니다.");
    }

    function updateHint() {
        if (FocusGrowPlanning.studySessionRequest) {
            byId("studyPendingHint").textContent = "공부 종료 시 서버에 학습 시간과 경험치가 저장됩니다.";
            return;
        }
        const id = Number(byId("studySchedule").value);
        const minutes = id ? Math.floor(read(id).totalMs / 60000) : 0;
        byId("studyPendingHint").textContent = `미전송 학습 시간 ${minutes}분 · 일정 완료 시 서버 저장`;
    }

    async function start() {
        if (running) {
            returnToTimer();
            return;
        }
        if (savingCompletion || byId("startStudyBtn").disabled) return;
        const id = Number(byId("studySchedule").value);
        if (!tasks.some(task => task.scheduleId === id && !task.completed)) {
            alert("먼저 공부할 미완료 일정을 선택해 주세요.");
            return;
        }
        if (!navigator.locks) {
            alert("안전한 타이머 실행을 위해 localhost의 최신 브라우저를 사용해 주세요.");
            return;
        }
        byId("startStudyBtn").disabled = true;
        const userId = FocusGrowPlanning.userId();
        try {
            await new Promise((resolve, reject) => {
                navigator.locks.request(lockKey(userId), { ifAvailable: true }, async lock => {
                    if (!lock) throw new Error("다른 탭에서 공부 시간을 측정 중입니다.");
                    if (FocusGrowPlanning.userId() !== userId) throw new Error("다시 로그인해 주세요.");
                    const server = Boolean(FocusGrowPlanning.studySessionRequest);
                    const session = server ? await FocusGrowPlanning.studySessionRequest("start", { scheduleId: id }) : null;
                    if (FocusGrowPlanning.userId() !== userId) throw new Error("다시 로그인해 주세요.");
                    const previous = server ? { totalMs: 0, sessionMs: 0, finished: true } : read(id);
                    const resume = !previous.finished && previous.mode === mode && previous.durationMs === undefined;
                    const serverElapsed = server ? Math.max(0, Date.parse(session.serverTime) - Date.parse(session.startedAt)) : 0;
                    const state = { totalMs: previous.totalMs, sessionMs: server ? serverElapsed : (resume ? previous.sessionMs : 0), finished: false, mode };
                    running = { id: server ? session.scheduleId : id, userId, state, server, startedAt: performance.now() };
                    persist();
                    byId("pauseTimerBtn").textContent = "⏸ 일시정지";
                    byId("pauseTimerBtn").disabled = server;
                    byId("timerStatus").textContent = server ? "공부 종료 시 서버에서 경험치를 반영합니다." : activeStatus;
                    byId("timerLevelNotice").textContent = "";
                    showPage("timer");
                    byId("startStudyBtn").disabled = false;
                    changeCharacter("study");
                    updateDisplay();
                    updateExperience();
                    interval = setInterval(checkpoint, 250);
                    if (server) {
                        heartbeat = setInterval(() => {
                            FocusGrowPlanning.studySessionRequest("heartbeat").catch(error => {
                                if (error.status === 404 && !stopping && running?.server) {
                                    finish();
                                    FocusGrowPlanning.showError(error);
                                }
                            });
                        }, 30_000);
                    }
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
        if (!running || running.server) return;
        if (running.startedAt === null) {
            running.startedAt = performance.now();
            interval = setInterval(checkpoint, 250);
            byId("pauseTimerBtn").textContent = "⏸ 일시정지";
            byId("timerStatus").textContent = activeStatus;
            changeCharacter("study");
        } else {
            checkpoint();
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
        if (savingCompletion) throw new Error("일정 완료를 저장 중입니다.");
        savingCompletion = true;
        try {
            if (running) {
                if (running.id !== id) throw new Error("현재 공부 중인 일정만 완료할 수 있습니다.");
                const active = running;
                checkpoint();
                const result = await send(active.server ? undefined : { studyTime: Math.floor(active.state.totalMs / 60000) });
                active.scheduleCompleted = true;
                localStorage.removeItem(storageKey(id, active.userId));
                updateHint();
                return result;
            }
            // 다른 탭의 실행·완료와 같은 잠금을 사용한다.
            return await navigator.locks.request(lockKey(FocusGrowPlanning.userId()), { ifAvailable: true }, async lock => {
                if (!lock) throw new Error("다른 탭에서 공부 시간을 측정 중입니다.");
                const state = read(id);
                const hasMeasurement = localStorage.getItem(storageKey(id)) !== null;
                const body = hasMeasurement && !FocusGrowPlanning.studySessionRequest
                    ? { studyTime: Math.floor(state.totalMs / 60000) } : undefined;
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
        clearInterval(heartbeat);
        heartbeat = null;
        syncControls();
        refreshOptions();
    }

    async function finishBeforeLogout() {
        if (!running?.server) return true;
        if (stopping || !confirm("공부를 종료하고 기록을 저장할까요?")) return false;
        stopping = true;
        try {
            await FocusGrowPlanning.studySessionRequest("stop");
        } catch (error) {
            if (error.status !== 404) {
                FocusGrowPlanning.showError(error);
                return false;
            }
        } finally {
            stopping = false;
        }
        if (running) finish();
        try {
            await FocusGrowPlanning.refreshCharacter("timer");
            await FocusGrowPlanning.refresh();
        } catch (error) {
            FocusGrowPlanning.showError(error);
        }
        return true;
    }

    function initialize() {
        byId("startStudyBtn").addEventListener("click", start);
        byId("headerTimerBtn").addEventListener("click", returnToTimer);
        byId("myTimerBtn").addEventListener("click", returnToTimer);
        byId("pauseTimerBtn").addEventListener("click", pause);
        byId("endTimerBtn").addEventListener("click", () => {
            if (!running) return;
            if (running.server) {
                void finishBeforeLogout();
                return;
            }
            const wasRunning = running.startedAt !== null;
            checkpoint();
            stopInterval();
            const message = running.scheduleCompleted ? "공부를 종료할까요?"
                : "공부를 중지하고 지금까지의 시간을 임시 저장할까요?";
            if (confirm(message)) finish();
            else if (wasRunning) {
                running.startedAt = performance.now();
                interval = setInterval(checkpoint, 250);
            }
        });
        byId("studySchedule").addEventListener("change", updateHint);
        window.addEventListener("pagehide", () => { checkpoint(); stopInterval(); persist(); clearInterval(heartbeat); unlock(); });
        window.addEventListener("pageshow", () => {
            if (running && running.startedAt === null) { running = null; resetUser(); showPage("home"); }
        });
    }

    return { initialize, refreshOptions, complete, resetUser, syncControls, experience, progressSuffix, finishBeforeLogout };
})();
