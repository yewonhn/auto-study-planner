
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

        serverConnected: false

    };


    // ========================================
    // 3. 홈 화면 캐릭터 이미지
    // ========================================

    const characterImages = {

        idle: "assets/pixel/character_idle.png",

        study: "assets/pixel/character_study.png",

        happy: "assets/pixel/character_happy.png",

        tired: "assets/pixel/character_tired.png"

    };


    FG.changeCharacter = function (state) {

        const imagePath = characterImages[state];

        if (!imagePath) return;


        // 홈 화면 캐릭터만 변경

        const characterImage = $("characterImage");

        if (characterImage) {

            characterImage.src = imagePath;

        }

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

    FG.renderTimer = function () {

        const seconds = FG.getElapsedSeconds();


        // 공부 경과 시간

        const timerDisplay = $("timerDisplay");

        if (timerDisplay) {

            timerDisplay.textContent =

                FG.formatTimer(seconds);

        }


        // 추천 공부 시간 진행률

        const focusMinutes =

            FG.getRecommendedFocusMinutes();

        const progress = Math.min(

            100,

            seconds / (focusMinutes * 60) * 100

        );


        const progressBar = $("timerProgressBar");

        if (progressBar) {

            progressBar.style.width =

                `${progress}%`;

        }


        // 경험치 표시

        const earnedExp = $("timerEarnedExp");

        if (earnedExp) {

            earnedExp.textContent =

                `+${FG.timerState.earnedExp} EXP`;

        }

    };


    // ========================================
    // 14. 스톱워치 상태 문구 변경
    // ========================================

    FG.updateTimerStatus = function () {

        const state = FG.timerState;

        const status = $("timerStatus");
        const pauseBtn = $("pauseTimerBtn");
        const startBtn = $("startStudyBtn");
        const endBtn = $("endTimerBtn");


        if (
            !status ||
            !pauseBtn ||
            !startBtn ||
            !endBtn
        ) {

            return;

        }


        // 서버 요청 처리 중

        if (requestInProgress) {

            status.textContent =

                "공부 상태를 처리하고 있어요.";

            startBtn.disabled = true;
            pauseBtn.disabled = true;
            endBtn.disabled = true;

            return;

        }


        startBtn.disabled = false;


        // 공부 시작 전

        if (!state.active) {

            status.textContent =

                "공부를 시작해 보세요!";

            pauseBtn.textContent =

                "⏸ 일시정지";

            startBtn.textContent =

                "▶ 공부 시작하기";

            pauseBtn.disabled = true;
            endBtn.disabled = true;

            return;

        }


        // 공부 진행 중

        startBtn.textContent =

            "공부 화면으로 돌아가기";

        endBtn.disabled = false;


        // 서버 연동 모드

        if (serverConfig.enabled) {

            pauseBtn.disabled = true;

            pauseBtn.textContent =

                "⏸ 일시정지 미지원";


            status.textContent =

                state.serverConnected

                    ? "집중 공부 중 🌱"

                    : "서버 연결 확인 중";


            return;

        }


        // 로컬 테스트 모드

        pauseBtn.disabled = false;


        if (FG.isTimerPaused()) {

            status.textContent =

                "잠시 쉬는 중";

            pauseBtn.textContent =

                "▶ 계속 공부하기";

        } else {

            status.textContent =

                "집중 공부 중 (로컬 테스트)";

            pauseBtn.textContent =

                "⏸ 일시정지";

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

                serverConnected: false
            }

        );


        FG.changeCharacter("idle");

        FG.updateTimerStatus();

        FG.renderTimer();

    }


    // ========================================
    // 17. 공부 시작
    // ========================================

    FG.startTimer = async function () {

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


        requestInProgress = true;

        FG.updateTimerStatus();


        try {

            // 실제 서버 연동

            if (serverConfig.enabled) {

            const schedules = await FG.goalApi.getToday();

            const tasks = (
                Array.isArray(schedules)
                    ? schedules
                    : schedules.schedules || []
            ).filter(task => !task.completed);

            if (!tasks.length) {
                throw new Error(
                    "오늘 공부할 미완료 일정이 없습니다."
                );
            }

            const choices = tasks.map((task, index) =>
                `${index + 1}. ${task.subject || task.title || task.goalName || "학습 일정"}`
            ).join("\n");

            const selected = window.prompt(
                "공부할 일정의 번호를 선택해 주세요.\n\n" + choices
            );

            if (selected === null) {
                return false;
            }

            const index = Number(selected) - 1;

            if (!Number.isInteger(index) || !tasks[index]?.scheduleId) {
                throw new Error("올바른 일정을 선택해 주세요.");
            }

            await startServerSession(tasks[index].scheduleId);
                        } else {

                // 로컬 테스트

                state.startedAt = Date.now();

                state.serverOffset = 0;

                state.serverConnected = false;

            }


            state.active = true;

            state.elapsedTime = 0;

            state.earnedExp = 0;


            FG.changeCharacter("study");

            startTimerInterval();

            startHeartbeatInterval();


            FG.renderTimer();

            FG.showPage("timer");

            return true;


        } catch (error) {

            console.error(

                "[FocusGrow] 공부 시작 실패:",

                error

            );


            resetTimerState();


            FG.showToast(

                "공부를 시작하지 못했어요. 서버 연결을 확인해 주세요."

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

                FG.showToast(

                    serverConfig.enabled

                        ? "🌱 공부 기록을 서버에 저장하도록 요청했어요!"

                        : "🌱 공부 기록을 저장했어요!"

                );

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

        $("startStudyBtn").addEventListener(

            "click",

            FG.startTimer

        );


        // 일시정지 버튼

        $("pauseTimerBtn").addEventListener(

            "click",

            FG.toggleTimerPause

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
