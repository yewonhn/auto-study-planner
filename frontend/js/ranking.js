
// ========================================
// FocusGrow 통합 리그 순위 관리
// ========================================

(function () {
    "use strict";

    const FG = window.FocusGrow;
    const $ = FG.$;

    let initialized = false;


    // ========================================
    // 1. 순위 기본 설정
    // ========================================

    FG.rankingState = {

        limit: 10,

        active: false,

        serverConnected: false

    };


    // ========================================
    // 2. 순위 이용 권한
    // 모든 계급 이용 가능
    // ========================================

    FG.canAccessRanking = function () {

        return (

            FG.state.isLoggedIn === true &&

            ["BABY", "CHILD", "ADULT"].includes(
                FG.state.currentGrade
            )

        );

    };


    // ========================================
    // 3. 로컬 누적 공부 시간 조회
    // ========================================

    FG.getRankingStudySeconds = function () {

        // 기존 학습 기록 모듈과 연결

        if (
            typeof FG.getTotalStudySeconds
            === "function"
        ) {

            return FG.getTotalStudySeconds();

        }


        // 학습 기록 연결 전에는 임의의 시간을
        // 생성하지 않음

        return null;

    };


    // ========================================
    // 4. 서버 순위 데이터 연결
    // API 연동 단계에서 사용
    // ========================================

    FG.configureRankingServer = function (
        fetchRanking
    ) {

        if (typeof fetchRanking !== "function") {

            return false;

        }


        const ranking =
            window.FocusGrowLeagueRanking;


        if (!ranking) {

            return false;

        }


        ranking.configure({

            fetchRanking

        });


        FG.rankingState.serverConnected = true;


        return true;

    };


    // ========================================
    // 5. 순위 화면 열기
    // ========================================

    FG.openRanking = function () {

        if (!FG.canAccessRanking()) {

            FG.showToast(

                "학습 단계 설정 후 순위를 이용할 수 있어요."

            );

            return false;

        }


        const ranking =
            window.FocusGrowLeagueRanking;


        if (!ranking) {

            console.error(

                "[FocusGrow] LeagueRanking.js가 연결되지 않았습니다."

            );

            return false;

        }


        FG.rankingState.active = true;


        ranking.show();


        return true;

    };


    // ========================================
    // 6. 순위 화면 닫기
    // ========================================

    FG.closeRanking = function () {

        FG.rankingState.active = false;


        window.FocusGrowLeagueRanking?.hide();

    };


    // ========================================
    // 7. 순위 새로고침
    // ========================================

    FG.refreshRanking = function () {

        if (!FG.rankingState.active) {

            return;

        }


        if (!FG.canAccessRanking()) {

            FG.closeRanking();

            return;

        }


        window.FocusGrowLeagueRanking?.show();

    };


    // ========================================
    // 8. 순위 초기화
    // ========================================

    FG.initRanking = function () {

        if (initialized) return;


        const ranking =
            window.FocusGrowLeagueRanking;


        if (!ranking) {

            console.error(

                "[FocusGrow] 순위 컴포넌트가 없습니다."

            );

            return;

        }


        if (!$("leagueRankingMount")) {

            console.error(

                "[FocusGrow] 순위 화면이 없습니다."

            );

            return;

        }


        // 기존 학습 기록 조회 함수 연결
        ranking.configure({

            getLocalStudySeconds: () =>
                FG.getRankingStudySeconds()

        });

        // 리그 순위 서버 API 연결
        FG.configureRankingServer(
            () => FG.apiRequest("/rankings/league?limit=10")
        );

        // React 컴포넌트 초기화
        ranking.mount();

        // 리그 순위 서버 API 연결
        FG.configureRankingServer(
            () => FG.apiRequest("/rankings/league?limit=10")
        );


        // React 컴포넌트 초기화

        ranking.mount();


        // 공부 기록 변경 시 순위 갱신

        window.addEventListener(

            "focusgrow:records-changed",

            FG.refreshRanking

        );


        // 다른 브라우저 탭에서 기록 변경 시 갱신

        window.addEventListener(

            "storage",

            FG.refreshRanking

        );


        initialized = true;


        console.log(

            "[FocusGrow] ranking.js 초기화 완료"

        );

    };

})();
