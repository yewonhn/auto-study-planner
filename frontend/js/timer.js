
// ========================================
// FocusGrow 스톱워치 및 캐릭터 관리
// ========================================

(function () {
    "use strict";

    const FG = window.FocusGrow;
    const $ = FG.$;

    let initialized = false;

    let timerInterval = null;


    // ========================================
    // 1. 스톱워치 상태 관리
    // ========================================

    FG.timerState = {

        startedAt: null,

        elapsedTime: 0,

        active: false,

        earnedExp: 0

    };


    // ========================================
    // 2. 캐릭터 이미지 설정
    // ========================================

    const characterImages = {

        idle: "assets/pixel/character_idle.png",

        study: "assets/pixel/character_study.png",

        happy: "assets/pixel/character_happy.png",

        tired: "assets/pixel/character_tired.png"

    };


    // ========================================
    // 3. 캐릭터 상태 변경
    // ========================================

    FG.changeCharacter = function (state) {

        const imagePath =
            characterImages[state];

        if (!imagePath) return;


        const characterImage =
            $("characterImage");

        const timerCharacterImage =
            $("timerCharacterImage");


        // 홈 화면 캐릭터
        if (characterImage) {

            characterImage.src = imagePath;

        }


        // 스톱워치 화면 캐릭터
        if (timerCharacterImage) {

            timerCharacterImage.src = imagePath;

            timerCharacterImage.classList.toggle(

                "studying",

                state === "study"

            );
        }
    };


    // ========================================
    // 4. 스톱워치 실행 여부
    // ========================================

    FG.isTimerActive = function () {

        return FG.timerState.active;

    };


    // ========================================
    // 5. 일시정지 여부
    // ========================================

    FG.isTimerPaused = function () {

        return (

            FG.timerState.active &&

            FG.timerState.startedAt === null

        );
    };


    // ========================================
    // 6. 누적 공부 시간 계산
    // ========================================

    FG.getElapsedSeconds = function () {

        const state = FG.timerState;


        const runningTime =

            state.startedAt === null

                ? 0

                : Date.now() - state.startedAt;


        const totalTime =

            state.elapsedTime + runningTime;


        return Math.max(

            0,

            Math.floor(totalTime / 1000)

        );
    };


    // ========================================
    // 7. 추천 집중 시간
    // ========================================

    FG.getRecommendedFocusMinutes = function () {

        const setting =
            FG.getCurrentGradeSetting();


        return setting?.focusMinutes || 25;
    };


    // ========================================
    // 8. 스톱워치 화면 갱신
    // ========================================

    FG.renderTimer = function () {

        const seconds =
            FG.getElapsedSeconds();


        const timerDisplay =
            $("timerDisplay");


        if (timerDisplay) {

            timerDisplay.textContent =
                FG.formatTimer(seconds);
        }


        // 추천 집중 시간 기준 진행률
        const focusMinutes =
            FG.getRecommendedFocusMinutes();


        const progress = Math.min(

            100,

            seconds / (focusMinutes * 60) * 100

        );


        const progressBar =
            $("timerProgressBar");


        if (progressBar) {

            progressBar.style.width =
                `${progress}%`;

        }


        // 공부 중 획득 경험치 표시
        const earnedExp =
            $("timerEarnedExp");


        if (earnedExp) {

            earnedExp.textContent =
                FG.timerState.earnedExp;

        }
    };


    // ========================================
    // 9. 스톱워치 상태 문구 변경
    // ========================================

    FG.updateTimerStatus = function () {

        const state = FG.timerState;

        const status = $("timerStatus");

        const pauseBtn = $("pauseTimerBtn");

        const startBtn = $("startStudyBtn");

        const endBtn = $("endTimerBtn");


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


        pauseBtn.disabled = false;

        endBtn.disabled = false;


        startBtn.textContent =
            "공부 화면으로 돌아가기";


        // 일시정지 상태
        if (FG.isTimerPaused()) {

            status.textContent =
                "잠시 쉬는 중";

            pauseBtn.textContent =
                "▶ 계속 공부하기";

        } else {

            // 공부 진행 중
            status.textContent =
                "집중 공부 중 🌱";

            pauseBtn.textContent =
                "⏸ 일시정지";

        }
    };


    // ========================================
    // 10. 화면 갱신 인터벌 관리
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
    // 11. 공부 시작
    // ========================================

    FG.startTimer = function () {

        if (!FG.state.isLoggedIn) return;


        const state = FG.timerState;


        // 이미 공부 중이면 시간 초기화하지 않음
        if (!state.active) {

            state.active = true;

            state.startedAt = Date.now();

            state.elapsedTime = 0;

            state.earnedExp = 0;


            FG.changeCharacter("study");

            startTimerInterval();
        }


        FG.updateTimerStatus();

        FG.renderTimer();


        // 스톱워치 화면으로 이동
        FG.showPage("timer");
    };


    // ========================================
    // 12. 공부 일시정지
    // ========================================

    FG.pauseTimer = function () {

        const state = FG.timerState;


        if (
            !state.active ||
            state.startedAt === null
        ) {
            return;
        }


        // 지금까지 공부한 시간 누적
        state.elapsedTime +=

            Date.now() - state.startedAt;


        state.startedAt = null;


        stopTimerInterval();


        FG.changeCharacter("idle");

        FG.updateTimerStatus();

        FG.renderTimer();
    };


    // ========================================
    // 13. 공부 다시 시작
    // ========================================

    FG.resumeTimer = function () {

        const state = FG.timerState;


        if (!FG.isTimerPaused()) {
            return;
        }


        state.startedAt = Date.now();


        startTimerInterval();


        FG.changeCharacter("study");

        FG.updateTimerStatus();

        FG.renderTimer();
    };


    // ========================================
    // 14. 일시정지 / 다시 시작 버튼
    // ========================================

    FG.toggleTimerPause = function () {

        if (!FG.isTimerActive()) return;


        if (FG.isTimerPaused()) {

            FG.resumeTimer();

        } else {

            FG.pauseTimer();

        }
    };


    // ========================================
    // 15. 공부 종료 및 기록 저장
    // ========================================

    FG.stopTimer = function (save = true) {

        if (!FG.isTimerActive()) {
            return 0;
        }


        const seconds =
            FG.getElapsedSeconds();


        // 학습 기록 저장
        if (save && seconds > 0) {

            FG.saveStudyRecord(seconds);

        }


        stopTimerInterval();


        // 스톱워치 상태 초기화
        FG.timerState.startedAt = null;

        FG.timerState.elapsedTime = 0;

        FG.timerState.active = false;

        FG.timerState.earnedExp = 0;


        FG.changeCharacter("idle");

        FG.updateTimerStatus();

        FG.renderTimer();


        // 기록 저장 알림
        if (save && seconds > 0) {

            FG.showToast(
                "🌱 공부 기록을 저장했어요!"
            );

        }


        return seconds;
    };


    // ========================================
    // 16. 스톱워치 이벤트 초기화
    // ========================================

    FG.initTimer = function () {

        if (initialized) return;


        // 공부 시작 버튼
        $("startStudyBtn").addEventListener(

            "click",

            FG.startTimer

        );


        // 일시정지 및 다시 시작 버튼
        $("pauseTimerBtn").addEventListener(

            "click",

            FG.toggleTimerPause

        );


        // 공부 종료 버튼
        $("endTimerBtn").addEventListener(

            "click",

            () => {

                FG.stopTimer(true);

                FG.showPage("home");

            }
        );


        // 다른 브라우저 탭에서 돌아올 때 갱신
        document.addEventListener(

            "visibilitychange",

            () => {

                if (!document.hidden) {

                    FG.renderTimer();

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
