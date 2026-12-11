
// ========================================
// FocusGrow 스톱워치 및 서버 세션 관리
// ========================================

(function () {
    "use strict";

    const FG = window.FocusGrow;
    const $ = FG.$;

    let initialized = false;

    let timerInterval = null;
    let heartbeatInterval = null;

    let heartbeatPending = null;
    let heartbeatController = null;

    let requestInProgress = false;


    // ========================================
    // 1. 서버 연결 설정
    // ========================================

    const serverConfig = {

        enabled: false,

        apiBaseUrl: "",

        getAccessToken: () => null,

        heartbeatInterval: 30000

    };


    // 외부 서버 설정 연결

    FG.configureTimerServer = function (options = {}) {

        if (FG.isTimerActive() || requestInProgress) {
            return false;
        }

        Object.assign(serverConfig, options);

        FG.updateTimerStatus();

        return true;

    };


    // ========================================
    // 2. 스톱워치 상태 관리
    // ========================================

    FG.timerState = {

        startedAt: null,

        elapsedTime: 0,

        active: false,

        earnedExp: 0,

        sessionId: null,

        serverOffset: 0,

        serverConnected: false,

        // 간편 집중 모드
        focusTargetSeconds: 0,

        focusTargetReached: false,

    };


    // ========================================
    // 3. 홈 화면 캐릭터 이미지
    // ========================================

    // 획득한 캐릭터의 GIF를 사용한다. 캐릭터 미획득 시 아무 동작도 하지 않는다.
    FG.changeCharacter = function (state) {
        window.setRoomCharacterState?.(state);
    };


    // ========================================
    // 4. 서버 API 요청
    // ========================================

    async function requestApi(path, options = {}) {

        const token = serverConfig.getAccessToken();

        if (!serverConfig.apiBaseUrl) {

            throw new Error(
                "서버 주소가 설정되지 않았습니다."
            );

        }

        if (!token) {

            throw new Error(
                "서버 인증 토큰이 없습니다."
            );

        }


        const baseUrl =
            serverConfig.apiBaseUrl.replace(/\/+$/, "");


        const response = await fetch(

            baseUrl + path,

            {
                ...options,

                headers: {

                    "Content-Type": "application/json",

                    ...options.headers,

                    "Authorization": `Bearer ${token}`

                }

            }

        );


        if (!response.ok) {

            const error = new Error(
                `서버 요청 실패: ${response.status}`
            );

            error.status = response.status;

            throw error;

        }


        if (response.status === 204) {
            return null;
        }

        return response.json();

    }


    // ========================================
    // 5. 서버 공부 시작
    // ========================================

    async function startServerSession(scheduleId) {

        const requestedAt = Date.now();

        const data = await requestApi(

            "/api/study-sessions/start",

            {
                method: "POST",
                body: JSON.stringify({ scheduleId })
            }

        );


        const startedAt =
            new Date(data?.startedAt).getTime();

        const serverTime =
            new Date(data?.serverTime).getTime();


        if (
            !data?.sessionId ||
            !Number.isFinite(startedAt) ||
            !Number.isFinite(serverTime)
        ) {

            throw new Error(
                "서버 시작 응답이 올바르지 않습니다."
            );

        }


        const midpoint =
            (requestedAt + Date.now()) / 2;


        FG.timerState.sessionId =
            data.sessionId;

        FG.timerState.serverOffset =
            serverTime - midpoint;

        FG.timerState.startedAt =
            startedAt;

        FG.timerState.serverConnected = true;

    }


    // ========================================
    // 6. 서버 공부 종료
    // ========================================

    // 공부 끝낸 뒤 얻은 경험치를 안내하려고, 종료 전후의 누적 경험치를 서버에서 읽어 비교한다.
    async function readTotalExp() {
        try {
            const character = await FG.apiRequest("/character");
            const value = Number(character?.experience);
            return Number.isFinite(value) ? value : null;
        } catch (error) {
            return null;
        }
    }

    async function announceEarnedExp(before) {
        if (before === null) return;
        const after = await readTotalExp();
        if (after === null || after <= before) return;
        FG.showToast(`✨ 경험치 +${after - before} EXP 획득!`);
    }

    async function stopServerSession() {

        return requestApi(

            "/api/study-sessions/stop",

            {
                method: "POST"
            }

        );

    }


    // ========================================
    // 7. Heartbeat 전송
    // ========================================

    function sendHeartbeat() {

        const state = FG.timerState;

        if (
            !serverConfig.enabled ||
            !state.active ||
            !state.sessionId ||
            requestInProgress
        ) {

            return Promise.resolve();

        }


        if (heartbeatPending) {
            return heartbeatPending;
        }


        const currentSessionId = state.sessionId;

        const controller = new AbortController();

        heartbeatController = controller;


        heartbeatPending = (async () => {

            try {

                await requestApi(

                    "/api/study-sessions/heartbeat",

                    {
                        method: "POST",

                        signal: controller.signal
                    }

                );


                if (
                    state.active &&
                    state.sessionId === currentSessionId
                ) {

                    state.serverConnected = true;

                    FG.updateTimerStatus();

                }

            } catch (error) {

                if (error.name === "AbortError") {
                    return;
                }

                if (
                    !state.active ||
                    state.sessionId !== currentSessionId
                ) {

                    return;

                }


                state.serverConnected = false;

                FG.updateTimerStatus();


                console.error(

                    "[FocusGrow] Heartbeat 실패:",

                    error

                );


                // 서버 세션이 만료되었거나
                // 인증이 실패한 경우

                if (
                    error.status === 404 ||
                    error.status === 401 ||
                    error.status === 403
                ) {

                    stopHeartbeatInterval();

                    resetTimerState();

                    FG.showToast(
                        "서버 공부 세션을 유지하지 못했어요. 다시 시작해 주세요."
                    );

                }

            } finally {

                heartbeatPending = null;

                heartbeatController = null;

            }

        })();


        return heartbeatPending;

    }


    // ========================================
    // 8. Heartbeat 주기 관리
    // ========================================

    function startHeartbeatInterval() {

        stopHeartbeatInterval();

        if (!serverConfig.enabled) return;


        heartbeatInterval = setInterval(

            sendHeartbeat,

            serverConfig.heartbeatInterval

        );

    }


    function stopHeartbeatInterval() {

        clearInterval(heartbeatInterval);

        heartbeatInterval = null;

    }


    // ========================================
    // 9. 스톱워치 실행 여부
    // ========================================

    FG.isTimerActive = function () {

        return FG.timerState.active;

    };


    // ========================================
    // 10. 일시정지 여부
    // ========================================

    FG.isTimerPaused = function () {

        return (

            FG.timerState.active &&

            FG.timerState.startedAt === null

        );

    };


    // ========================================
    // 11. 누적 공부 시간 계산
    // ========================================

    FG.getElapsedSeconds = function () {

        const state = FG.timerState;

        const currentTime =

            Date.now() + state.serverOffset;


        const runningTime =

            state.startedAt === null

                ? 0

                : currentTime - state.startedAt;


        return Math.max(

            0,

            Math.floor(

                (state.elapsedTime + runningTime) / 1000

            )

        );

    };


    // ========================================
    // 12. 추천 집중 시간
    // ========================================

    FG.getRecommendedFocusMinutes = function () {

        const setting =
            FG.getCurrentGradeSetting();

        return setting?.focusMinutes || 25;

    };


    // ========================================
    // 13. 스톱워치 화면 갱신
    // ========================================

    // 간편 집중 모드 안내 갱신
    function updateQuickFocusNotice(seconds) {

    const state = FG.timerState;
    const notice = $("quickFocusNotice");
    const message = $("quickFocusMessage");
    const actions = $("quickFocusActions");

    if (!notice || !message || !actions) return;

    const target = state.focusTargetSeconds;

    notice.hidden = !state.active || target <= 0;

    if (notice.hidden) return;

    const reached = seconds >= target;
    const minutes = target / 60;

    const nextMessage = reached

        ? `${minutes}분 집중에 성공했어요! ` +
          "조금 쉬어도 좋고, 계속 공부해도 좋아요."

        : `${minutes}분 집중 퀘스트 진행 중`;

    // 안내 문구가 달라졌을 때만 화면 갱신
    if (message.textContent !== nextMessage) {
        message.textContent = nextMessage;
    }

    actions.hidden = !reached;

    // 집중 시간 달성 알림은 한 번만 표시
    if (reached && !state.focusTargetReached) {

        state.focusTargetReached = true;

        FG.showToast(
            `${minutes}분 집중에 성공했어요!`
        );

    }
}

    // 시간 제한 없이 계속 공부하기
    function continueQuickFocus() {

        if (
            !FG.isTimerActive() ||
            requestInProgress ||
            !FG.timerState.focusTargetReached
        ) return;

        // 실제 서버 세션과 경과 시간은 유지
        FG.timerState.focusTargetSeconds = 0;

        FG.timerState.focusTargetReached = false;

        FG.renderTimer();

        FG.updateTimerStatus();

    }

    FG.renderTimer = function () {

    // 실제 공부한 시간
    const seconds = FG.getElapsedSeconds();

    const state = FG.timerState;

    const target = state.focusTargetSeconds;

    const isQuickFocus =
        state.active && target > 0;


    // 타이머 표시 시간
    const timerDisplay = $("timerDisplay");

    if (timerDisplay) {

        const displaySeconds = isQuickFocus

            ? Math.max(0, target - seconds)

            : seconds;

        timerDisplay.textContent =
            FG.formatTimer(displaySeconds);

    }


    // 집중 시간 진행률
    const focusSeconds = isQuickFocus

        ? target

        : FG.getRecommendedFocusMinutes() * 60;

    const progress = Math.min(

        100,

        seconds / focusSeconds * 100

    );

    const progressBar = $("timerProgressBar");

    if (progressBar) {

        progressBar.style.width =
            `${progress}%`;

    }


    // 기존 경험치 표시 유지
    const earnedExp = $("timerEarnedExp");

    if (earnedExp) {

        earnedExp.textContent =
            `+${state.earnedExp} EXP`;

    }


    // 간편 집중 모드 안내
    updateQuickFocusNotice(seconds);

};



    // ========================================
    // 14. 스톱워치 상태 문구 변경
    // ========================================

    FG.updateTimerStatus = function () {
        const state = FG.timerState;
        const status = $("timerStatus");
        const startBtn = $("startStudyBtn");
        const endBtn = $("endTimerBtn");

        // 아기 계급 간편 공부 버튼 관리
        const quickFocus = $("babyQuickFocus");

        if (quickFocus) {

            quickFocus.hidden =

                !FG.state.isLoggedIn ||

                FG.state.currentGrade !== "BABY" ||

                state.active;

            quickFocus.querySelectorAll(
                "button[data-focus-minutes]"
            ).forEach(button => {

                button.disabled = requestInProgress;

            });

        }

        // 집중 종료 선택 버튼 상태 관리
        const quickActions = $("quickFocusActions");

        if (quickActions) {

            quickActions.querySelectorAll("button")
                .forEach(button => {
                    button.disabled = requestInProgress;
                });

        }
        if (!status || !startBtn || !endBtn) return;

        if (requestInProgress) {
            status.textContent = "공부 상태를 처리하고 있어요.";
            startBtn.disabled = true;
            endBtn.disabled = true;
            return;
        }
        startBtn.disabled = false;
        if (!state.active) {
            status.textContent = "공부를 시작해 보세요!";
            startBtn.textContent =
            FG.state.currentGrade === "BABY"

                ? "▶ 시간 제한 없이 공부하기"

                : "▶ 공부 시작하기";
            endBtn.disabled = true;
            return;
        }
        startBtn.textContent = "공부 화면으로 돌아가기";
        endBtn.disabled = false;
        if (serverConfig.enabled) {
            status.textContent = state.serverConnected
                ? "집중 공부 중 🌱" : "서버 연결 확인 중";
        } else {
            status.textContent = FG.isTimerPaused()
                ? "잠시 쉬는 중" : "집중 공부 중 (로컬 테스트)";
        }
    };


    // ========================================
    // 15. 화면 갱신 인터벌 관리
    // ========================================

    function startTimerInterval() {

        clearInterval(timerInterval);

        timerInterval = setInterval(

            FG.renderTimer,

            250

        );

    }


    function stopTimerInterval() {

        clearInterval(timerInterval);

        timerInterval = null;

    }


    // ========================================
    // 16. 타이머 상태 초기화
    // ========================================

    function resetTimerState() {

        stopTimerInterval();

        stopHeartbeatInterval();


        if (heartbeatController) {

            heartbeatController.abort();

        }


        Object.assign(

            FG.timerState,

            {
                startedAt: null,

                elapsedTime: 0,

                active: false,

                earnedExp: 0,

                sessionId: null,

                serverOffset: 0,

                serverConnected: false,

                focusTargetSeconds: 0,

                focusTargetReached: false
            }

        );


        FG.changeCharacter("idle");

        FG.updateTimerStatus();

        FG.renderTimer();

    }


    // 서버 요청 없이 일정 선택 UI만 표시. 취소하면 null 반환.
    FG.chooseStudySchedule = function (tasks) {
        const valid = Array.isArray(tasks) ? tasks.filter(task =>
            task && !task.completed && task.scheduleId != null &&
            String(task.scheduleId).trim() !== ""
        ) : [];
        if (!valid.length) return Promise.resolve(null);
        if (document.getElementById("fgSchedulePicker") || document.getElementById("fgConfirmDialog")) return Promise.resolve(null);

        return new Promise(resolve => {
            const previousFocus = document.activeElement;
            const panel = document.createElement("section");
            panel.id = "fgSchedulePicker";
            panel.setAttribute("role", "dialog");
            panel.setAttribute("aria-labelledby", "fgScheduleTitle");
            panel.innerHTML = `
                <div class="fg-picker-header">
                    <strong id="fgScheduleTitle">오늘 공부할 목표를 선택해 주세요.</strong>
                    <button type="button" class="fg-picker-close" aria-label="일정 선택 닫기">×</button>
                </div>
                <div class="fg-picker-body">
                    <fieldset class="fg-picker-list" aria-label="오늘의 미완료 학습 일정"></fieldset>
                </div>
                <div class="fg-picker-footer">
                    <button type="button" class="fg-picker-cancel">취소</button>
                    <button type="button" class="fg-picker-start" disabled>공부 시작</button>
                </div>`;
            const list = panel.querySelector(".fg-picker-list");
            const start = panel.querySelector(".fg-picker-start");
            let selected = null;
            let closed = false;

            function position() {
                const nav = [...document.querySelectorAll(".top-menu:not([hidden])")]
                    .find(el => el.getBoundingClientRect().height > 0 && getComputedStyle(el).visibility !== "hidden");
                const rect = nav?.getBoundingClientRect();
                const offset = rect ? Math.max(0, window.innerHeight - rect.top) : 0;
                panel.style.setProperty("--fg-picker-bottom", offset > 0 ? `${Math.ceil(offset) + 12}px` : "calc(16px + env(safe-area-inset-bottom, 0px))");
            }
            function finish(value) {
                if (closed) return;
                closed = true;
                document.removeEventListener("keydown", onKey, true);
                document.removeEventListener("click", onNavigation, true);
                window.removeEventListener("resize", position);
                panel.remove();
                if (previousFocus?.isConnected && !previousFocus.disabled) previousFocus.focus();
                resolve(value);
            }
            function onKey(event) {
                if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                    finish(null);
                }
            }
            function onNavigation(event) {
                if (event.target.closest?.(".top-menu .menu-item")) finish(null);
            }
            valid.forEach((task, index) => {
                const row = document.createElement("label");
                row.className = "fg-picker-option";
                const input = document.createElement("input");
                input.type = "radio";
                input.name = "fg-study-schedule";
                input.value = String(index);
                const details = document.createElement("span");
                details.className = "fg-picker-details";
                const title = document.createElement("strong");
                title.textContent = task.title || task.goalName || task.name || task.subject || "학습 일정";
                details.append(title);
                const meta = [task.subject, task.date].filter(value => value && value !== title.textContent);
                if (meta.length) {
                    const sub = document.createElement("small");
                    sub.textContent = meta.join(" · ");
                    details.append(sub);
                }
                row.append(input, details);
                if (task.amount != null) {
                    const amount = document.createElement("span");
                    amount.className = "fg-picker-amount";
                    amount.textContent = `${task.amount}${task.unit ?? ""}`;
                    row.append(amount);
                }
                input.addEventListener("change", () => {
                    selected = task;
                    start.disabled = false;
                    list.querySelectorAll(".fg-picker-option").forEach(el =>
                        el.classList.toggle("is-selected", el === row));
                });
                list.append(row);
            });
            panel.querySelector(".fg-picker-close").addEventListener("click", () => finish(null));
            panel.querySelector(".fg-picker-cancel").addEventListener("click", () => finish(null));
            start.addEventListener("click", () => { if (selected) finish(selected); });
            document.body.append(panel);
            position();
            window.addEventListener("resize", position);
            document.addEventListener("keydown", onKey, true);
            document.addEventListener("click", onNavigation, true);
            list.querySelector("input")?.focus({preventScroll: true});
        });
    };

    // ========================================
    // 17. 공부 시작
    // ========================================

    FG.startTimer = async function (focusMinutes = 0) {

        if (
            !FG.state.isLoggedIn ||
            requestInProgress
        ) {

            return false;

        }


        const state = FG.timerState;


        // 이미 공부 중이면 화면만 이동

        if (state.active) {

            FG.showPage("timer");

            return true;

        }

        // 아기 계급에서만 간편 집중 시간 허용
        const quickMinutes =

            FG.state.currentGrade === "BABY" &&

            [5, 10, 15].includes(focusMinutes)

                ? focusMinutes

                : 0;


        requestInProgress = true;

        FG.updateTimerStatus();

        // 공부하는 목표(자료 화면을 열 때 쓴다)
        let startedGoalId = null;

        try {

            // 실제 서버 연동

            if (serverConfig.enabled) {

                const ownerToken = FG.getAccessToken?.();
                const schedules = await FG.goalApi.getToday();
                if (!FG.state.isLoggedIn || ownerToken !== FG.getAccessToken?.()) return false;

                const tasks = (Array.isArray(schedules)
                    ? schedules : schedules?.schedules || []
                ).filter(task => task && !task.completed && task.scheduleId != null && String(task.scheduleId).trim() !== "");

                if (!tasks.length) {
                    FG.showToast("오늘 공부할 미완료 일정이 없습니다.", "warning");
                    return false;
                }

                const selected = tasks.length > 1
                    ? await FG.chooseStudySchedule(tasks)
                    : tasks[0];

                if (!selected) return false;

                startedGoalId = selected?.goalId ?? null;

                if (!selected || !FG.state.isLoggedIn || ownerToken !== FG.getAccessToken?.()) return false;

                await startServerSession(selected.scheduleId);
            } else {

                // 로컬 테스트

                state.startedAt = Date.now();

                state.serverOffset = 0;

                state.serverConnected = false;

            }


            state.active = true;

            state.elapsedTime = 0;

            state.earnedExp = 0;

            // 서버 공부 시작 성공 이후에만
            // 간편 집중 모드 적용
            state.focusTargetSeconds = quickMinutes * 60;

            state.focusTargetReached = false;


            FG.changeCharacter("study");

            startTimerInterval();

            startHeartbeatInterval();


            FG.renderTimer();

            FG.showPage("timer");

            // 목표에 올려 둔 학습 자료가 있으면 옆 화면에 연다(없으면 아무 일도 없다)
            window.FocusGrowStudyDocs?.open?.({ goalId: startedGoalId });

            return true;


        } catch (error) {

            console.error(

                "[FocusGrow] 공부 시작 실패:",

                error

            );


            resetTimerState();


            FG.showToast(

                "공부를 시작하지 못했어요. 서버 연결을 확인해 주세요.", "error"

            );


            return false;


        } finally {

            requestInProgress = false;

            FG.updateTimerStatus();

        }

    };


    // ========================================
    // 18. 공부 일시정지
    // 로컬 테스트 모드 전용
    // ========================================

    FG.pauseTimer = function () {

        if (serverConfig.enabled) {
            return;
        }


        const state = FG.timerState;


        if (
            !state.active ||
            state.startedAt === null ||
            requestInProgress
        ) {

            return;

        }


        state.elapsedTime +=

            Date.now() - state.startedAt;


        state.startedAt = null;


        stopTimerInterval();

        FG.changeCharacter("idle");

        FG.updateTimerStatus();

        FG.renderTimer();

    };


    // ========================================
    // 19. 공부 다시 시작
    // 로컬 테스트 모드 전용
    // ========================================

    FG.resumeTimer = function () {

        if (
            serverConfig.enabled ||
            requestInProgress ||
            !FG.isTimerPaused()
        ) {

            return;

        }


        FG.timerState.startedAt = Date.now();


        startTimerInterval();

        FG.changeCharacter("study");

        FG.updateTimerStatus();

        FG.renderTimer();

    };


    // ========================================
    // 20. 일시정지 버튼
    // ========================================

    FG.toggleTimerPause = function () {

        if (
            serverConfig.enabled ||
            !FG.isTimerActive() ||
            requestInProgress
        ) {

            return;

        }


        if (FG.isTimerPaused()) {

            FG.resumeTimer();

        } else {

            FG.pauseTimer();

        }

    };


    // ========================================
    // 21. 공부 종료 및 기록 저장
    // ========================================

    FG.stopTimer = async function (save = true) {

        if (requestInProgress) {
            return false;
        }

        if (!FG.isTimerActive()) {
            return 0;
        }


        requestInProgress = true;

        FG.updateTimerStatus();


        let seconds = FG.getElapsedSeconds();

        let recordSaved = false;

        let expBefore = null;


        try {

            if (serverConfig.enabled) {

                // Heartbeat와 종료 요청의 충돌 방지

                stopHeartbeatInterval();


                if (heartbeatPending) {

                    await heartbeatPending;

                }


                // Heartbeat 처리 중 세션이 만료된 경우

                if (!FG.isTimerActive()) {
                    return false;
                }


                // 서버가 공부 시간 확정 및 기록 저장

                expBefore = await readTotalExp();

                const data = await stopServerSession();


                if (

                    typeof data?.studySeconds !== "number" ||

                    !Number.isFinite(data.studySeconds) ||

                    data.studySeconds < 0

                ) {

                    throw new Error(
                        "서버 종료 응답이 올바르지 않습니다."
                    );

                }


                seconds = data.studySeconds;

                recordSaved = true;


            } else if (save && seconds > 0) {

                // 로컬 테스트 기록만 로컬 저장소에 저장

                recordSaved =

                    FG.saveStudyRecord(seconds) !== false;

            }


            resetTimerState();


            if (recordSaved) {

                FG.changeCharacter("happy");

                FG.showToast(

                    serverConfig.enabled

                        ? "🌱 공부 기록을 서버에 저장하도록 요청했어요!"

                        : "🌱 공부 기록을 저장했어요!"

                );

                announceEarnedExp(expBefore);

            } else if (save && seconds > 0) {

                FG.showToast(

                    "공부 기록을 저장하지 못했어요."

                );

            }


            return seconds;


        } catch (error) {

            console.error(

                "[FocusGrow] 공부 종료 실패:",

                error

            );


            // 이미 서버 세션이 종료되었거나
            // 만료된 경우

            if (error.status === 404) {

                resetTimerState();

                FG.showToast(

                    "서버에 진행 중인 공부 세션이 없어요. 기록을 확인해 주세요."

                );

                return false;

            }


            // 일시적인 오류이면 기존 타이머 유지

            if (serverConfig.enabled && FG.isTimerActive()) {

                startHeartbeatInterval();

            }


            FG.showToast(

                "공부 종료에 실패했어요. 다시 시도해 주세요."

            );


            return false;


        } finally {

            requestInProgress = false;

            FG.updateTimerStatus();

        }

    };


    // ========================================
    // 22. 스톱워치 이벤트 초기화
    // ========================================

    FG.initTimer = function () {

        if (initialized) return;


        // 공부 시작 버튼

        // 기존 시간 제한 없는 공부 시작
        $("startStudyBtn").addEventListener(

            "click",

            () => FG.startTimer()

        );


        // 아기 계급 간편 공부 시작
        const quickFocus = $("babyQuickFocus");

        quickFocus?.querySelectorAll(
            "button[data-focus-minutes]"
        ).forEach(button => {

            button.addEventListener("click", () => {

                if (
                    FG.state.currentGrade !== "BABY" ||
                    FG.isTimerActive() ||
                    requestInProgress
                ) return;

                const minutes = Number(
                    button.dataset.focusMinutes
                );

                if (![5, 10, 15].includes(minutes)) {
                    return;
                }

                FG.startTimer(minutes);

            });

        });


        // 집중 시간 완료 안내 영역
        const timerDisplay = $("timerDisplay");

        if (timerDisplay && !$("quickFocusNotice")) {

            const notice = document.createElement("div");

            notice.id = "quickFocusNotice";

            notice.className = "quick-focus-notice";

            notice.hidden = true;

            notice.innerHTML = `
                <p id="quickFocusMessage"
                aria-live="polite"></p>

                <div id="quickFocusActions"
                    class="quick-focus-actions"
                    hidden>

                    <button type="button"
                            id="quickFocusContinueBtn">
                        계속 공부하기
                    </button>

                    <button type="button"
                            id="quickFocusEndBtn">
                        공부 종료
                    </button>

                </div>
            `;

            const clockWindow = timerDisplay.closest(
                ".timer-clock-window"
            ) || timerDisplay;

            clockWindow.after(notice);


            $("quickFocusContinueBtn").addEventListener(

                "click",

                continueQuickFocus

            );


            $("quickFocusEndBtn").addEventListener(

                "click",

                () => $("endTimerBtn").click()

            );

        }


        // 로그인 및 계급 변경 시 버튼 표시 갱신
        window.addEventListener(

            "focusgrow:rank-changed",

            () => FG.updateTimerStatus()

        );


        // 공부 종료 버튼

        $("endTimerBtn").addEventListener(

            "click",

            async () => {

                const result = await FG.stopTimer(true);


                // 서버 종료 성공 시에만 홈으로 이동

                if (result !== false) {

                    FG.showPage("home");

                }

            }

        );


        // 브라우저 탭 복귀 시 시간 갱신

        document.addEventListener(

            "visibilitychange",

            () => {

                if (!document.hidden) {

                    FG.renderTimer();


                    if (

                        serverConfig.enabled &&

                        FG.isTimerActive()

                    ) {

                        void sendHeartbeat();

                    }

                }

            }

        );


        FG.updateTimerStatus();

        FG.renderTimer();


        initialized = true;


        console.log(

            "[FocusGrow] timer.js 초기화 완료"

        );

    };

})();
