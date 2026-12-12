
// ========================================
// FocusGrow 메인 JavaScript
// 로컬 UI 테스트용 - 실제 서버 인증 아님
// ========================================

(async function () {
    "use strict";

    // 중복 실행 방지
    if (
        window.focusGrowInitialized ||
        window.focusGrowInitializing
    ) {
        return;
    }

    window.focusGrowInitializing = true;


    // ========================================
    // 1. JavaScript 파일 목록
    // ========================================

    const scriptFiles = [

    "js/common.js",
    "js/api.js",
    "js/goal-api.js",
    "js/effects.js",
    "js/navigation.js",
    "js/auth.js",
    "js/assessment.js",
    "js/onboarding.js",
    "js/room-rewards.js?v=3", // 신규 추가
    "js/growth.js?v=3",
    "js/timer.js?v=2",
    "js/records.js",
    "js/mypage.js?v=3",
    "js/board.js",
    "js/friends.js",
    "js/files.js",
    "js/study-docs.js?v=3",
    "js/ranking.js",
    "js/server-stats.js?v=3"

];


    // ========================================
    // 2. JavaScript 파일 불러오기
    // ========================================

    function loadScript(path) {

        return new Promise((resolve, reject) => {

            const script =
                document.createElement("script");

            script.src = path;

            script.async = false;


            script.onload = () => {

                console.log(
                    `[FocusGrow] 파일 연결 완료: ${path}`
                );

                resolve();
            };


            script.onerror = () => {

                script.remove();

                reject(

                    new Error(
                        `JavaScript 파일 연결 실패: ${path}`
                    )

                );
            };


            document.body.appendChild(script);

        });
    }


    // ========================================
    // 3. 파일 순차적으로 연결
    // ========================================

    async function loadModules() {

        for (const path of scriptFiles) {

            await loadScript(path);

        }
    }


    // ========================================
    // 4. React 컴포넌트 확인
    // ========================================

    function validateReactComponents() {

        if (
            !window.React ||
            !window.ReactDOM ||
            !window.FocusGrowCalendar ||
            !window.FocusGrowGoalManager ||
            !window.FocusGrowTodayGoals ||
            !window.FocusGrowStudyLive ||
            !window.FocusGrowBoard ||
            !window.FocusGrowLeagueRanking
        ) {

            throw new Error(
                "React 컴포넌트 연결 순서를 확인해 주세요."
            );

        }

    }


    // ========================================
    // 5. React 컴포넌트 실행
    // ========================================

    function initializeReactComponents() {

        validateReactComponents();


        // 계급별 학습 목표 관리
        window.FocusGrowGoalManager.mount();


        // 홈 화면 오늘의 목표 관리
        window.FocusGrowTodayGoals.mount();


        // 실시간 집중 공부 랭킹
        window.FocusGrowStudyLive.mount();
        window.FocusGrowBoard.mount();


        console.log(
            "[FocusGrow] React 컴포넌트 실행 요청 완료"
        );

    }


    // ========================================
    // 6. FocusGrow 전체 초기화
    // ========================================

    async function initialize() {

        // 기능별 JavaScript 파일 불러오기
        await loadModules();


        const FG = window.FocusGrow;


        if (!FG) {

            throw new Error(

                "FocusGrow 공통 객체가 생성되지 않았습니다."

            );
        }


        // 공통 데이터 및 함수 초기화
        FG.initCommon();


        // 알림 및 팝업 초기화
        FG.initEffects();


        // 화면 및 메뉴 초기화
        FG.initNavigation();


        // 로그인 및 회원가입 초기화
        FG.initAuth();


        // 학습 습관 체크리스트 초기화
        FG.initAssessment();


        // 온보딩 초기화
        FG.initOnboarding();


        // 성장 시스템 초기화
        FG.initGrowth();


        // 학습 기록 초기화
        FG.initRecords();


        // 스톱워치 초기화
        FG.initTimer();
        const serverOrigin = new URL(
                FG.apiBaseUrl, window.location.origin
            ).origin;
        FG.configureTimerServer({
            enabled: true,
            apiBaseUrl: serverOrigin,
            getAccessToken: FG.getAccessToken,
            heartbeatInterval: 30000
        });

        window.FocusGrowStudyLive.configure({
            apiBaseUrl: serverOrigin,
            getAccessToken: FG.getAccessToken,
            wsBaseUrl: "",
            refreshInterval: 5000
        });


        // 마이페이지 초기화
        FG.initMyPage();


        // 게시판 초기화
        FG.initBoard();
        FG.initRanking();


        initializeReactComponents();
        FG.initServerStats();

        // 새로고침 시 로그인 상태 복구
        const restored = await FG.restoreSession();

        if (!restored) {
            FG.showWelcomePage();
        }


        console.log(

            "[FocusGrow] 전체 초기화 완료"

        );
    }


    // ========================================
    // 7. 애플리케이션 실행
    // ========================================

    try {

        await initialize();

        window.focusGrowInitialized = true;

    } catch (error) {

        console.error(

            "[FocusGrow] 초기화 오류:",

            error

        );


        alert(

            "FocusGrow 실행 중 오류가 발생했습니다.\n" +
            "개발자 도구 콘솔을 확인해 주세요."

        );

    } finally {

        window.focusGrowInitializing = false;

    }

})();
