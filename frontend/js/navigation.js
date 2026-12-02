
// ========================================
// FocusGrow 화면 전환 및 메뉴 관리
// ========================================

(function () {
    "use strict";

    const FG = window.FocusGrow;
    const $ = FG.$;

    let app = null;
    let header = null;
    let menu = null;
    let menuItems = [];
    let homeSections = [];

    let initialized = false;

    let currentPage = null;


    // ========================================
    // 1. 화면 ID 관리
    // ========================================

    FG.pageIds = [

        "welcomePage",
        "loginPage",
        "signupPage",
        "assessmentPage",
        "assessmentResultPage",
        "onboardingPage",
        "babyGoalPage",
        "childGoalPage",
        "adultGoalPage",
        "timerPage",
        "recordPage",
        "myPage",
        "boardPage",
        "rankingPage"


    ];


    // 학습 단계별 목표 설정 화면

    const goalPages = {

        BABY: "babyGoalPage",

        CHILD: "childGoalPage",

        ADULT: "adultGoalPage"

    };


    // ========================================
    // 2. 현재 화면 확인
    // ========================================

    FG.getCurrentPage = function () {

        return currentPage;

    };


    // ========================================
    // 3. 실시간 집중 랭킹 연결 관리
    // ========================================

    function updateLiveRanking(pageName) {

        const studyLive = window.FocusGrowStudyLive;

        if (!studyLive) return;


        // 로그인 상태에서 집중 공부 화면에 진입

        if (
            FG.state.isLoggedIn &&
            pageName === "timer"
        ) {

            studyLive.start();

        } else {

            // 다른 화면에서는 랭킹 조회만 중단

            studyLive.stop();

        }

    }


    // ========================================
    // 모든 화면 숨기기
    // ========================================

    FG.hideAllPages = function () {

    if (!app) return;

    // React 게시판 연결 종료
    FG.closeBoard?.();

    // 통합 리그 순위 연결 종료
    FG.closeRanking?.();

        Array.from(app.children).forEach(element => {

            element.hidden = true;

        });

    };


    // ========================================
    // 5. 화면 최상단으로 이동
    // ========================================

    FG.scrollToTop = function () {

        window.scrollTo(0, 0);

    };


    // ========================================
    // 6. 단독 화면 표시
    // ========================================

    FG.showSinglePage = function (id) {

        const page = $(id);


        if (!page) {

            console.error(

                "[FocusGrow] 화면을 찾을 수 없음:",

                id

            );

            return;

        }


        // 로그인 및 체크리스트 화면에서는
        // 실시간 랭킹 연결 종료

        updateLiveRanking(null);


        FG.hideAllPages();

        page.hidden = false;

        currentPage = id;

        FG.scrollToTop();

    };


    // ========================================
    // 7. 시작 / 로그인 / 회원가입 화면
    // ========================================

    FG.showWelcomePage = function () {

        FG.showSinglePage("welcomePage");

    };


    FG.showLoginPage = function () {

        FG.showSinglePage("loginPage");

    };


    FG.showSignupPage = function () {

        FG.showSinglePage("signupPage");

    };


    // ========================================
    // 8. 학습 단계 표시
    // ========================================

    FG.updateStudyRankDisplay = function () {

        const badge = $("homeStudyRank");
        const nicknameLabel = $("homeNickname");

        if (nicknameLabel) {
            const nickname = FG.readText(
                FG.storageKeys.nickname, ""
            ).trim();

            nicknameLabel.textContent = nickname;
            nicknameLabel.title = nickname;
            nicknameLabel.hidden = !nickname;
        }


        if (!badge) return;


        const grade = FG.getCurrentGradeSetting();


        if (!grade) {
            badge.textContent = "미분류";
            delete badge.dataset.rank;
            return;

        }


        badge.textContent = `${grade.character} ${grade.name}`;
        badge.dataset.rank = grade.rank;

    };


// ========================================
// 마이페이지 계급별 프로필 캐릭터
// ========================================

FG.updateMyPageAvatar = function () {

    const grade = FG.getCurrentGradeSetting();

    const image =
        document.getElementById("mypageCharacterImage");

    const emoji =
        document.getElementById("mypageAvatarEmoji");

    const badge =
        document.getElementById("mypageRankBadge");

    const frame =
        document.getElementById("mypageAvatarFrame");


    if (!image || !emoji || !badge || !frame) {
        return;
    }


    // 계급별 캐릭터 설정
    const avatarSettings = {

        baby: {
            emoji: "👶",
            label: "BABY · 아기",
            image: ""
        },

        child: {
            emoji: "🧒",
            label: "CHILD · 어린이",
            image: ""
        },

        adult: {
            emoji: "🧑",
            label: "ADULT · 성인",
            image: ""
        }

    };


    // 현재 학습 계급 확인
    const rank =
        String(grade?.rank || FG.state.currentGrade || "")
            .toLowerCase();


    // 계급이 없는 경우 기본 캐릭터 표시
    const avatar = avatarSettings[rank] || {
        emoji: "🌱",
        label: "미분류",
        image: ""
    };


    // 기본 이모티콘 및 계급 표시
    emoji.textContent = avatar.emoji;

    emoji.setAttribute(
        "aria-label",
        avatar.label
    );

    badge.textContent = avatar.label;

    badge.dataset.rank = rank;
    frame.dataset.rank = rank;


    // 이전 이미지 이벤트 초기화
    image.onload = null;
    image.onerror = null;

    image.hidden = true;
    emoji.hidden = false;

    image.removeAttribute("src");


    // 계급별 이미지가 아직 없는 경우
    if (!avatar.image) {
        return;
    }


    // 이미지 정상 로드
    image.onload = function () {

        image.hidden = false;
        emoji.hidden = true;

    };


    // 이미지 로드 실패 시 이모티콘 표시
    image.onerror = function () {

        image.hidden = true;
        emoji.hidden = false;

    };


    // 이미지 표시
    image.alt = avatar.label + " 캐릭터";

    image.src = avatar.image;

};



    // ========================================
    // 9. 하단 메뉴 활성화
    // ========================================

    FG.updateActiveMenu = function (pageName) {

        menuItems.forEach(item => {

            item.classList.toggle(

                "active",

                item.dataset.menu === pageName

            );

        });

    };


    // ========================================
    // 메인 화면 공통 레이아웃
    // ========================================

    FG.showMainLayout = function () {

        if (header) {

            header.hidden = false;

        }


        if (menu) {

            menu.hidden = false;

        }


        // 현재 학습 단계에 따라 게시판 메뉴 잠금

        FG.updateBoardMenuAccess?.();

    };


    // ========================================
    // 11. 홈 화면
    // ========================================

    function showHomePage() {

        homeSections.forEach(section => {
            section.hidden = false;
        });

        // 학습 단계 및 캐릭터 이름 표시
        FG.updateStudyRankDisplay();

        // 오늘의 목표 갱신
        window.FocusGrowTodayGoals?.refresh?.();

        // 경험치 및 레벨 갱신
        FG.updateExperience?.();

    }
    
    // ========================================
    // 12. 계급별 목표 설정 화면
    // ========================================

    function showGoalPage() {
        const grade = FG.state.currentGrade;
        const pageId = goalPages[grade];


        if (!pageId) {
            FG.showAssessmentPage();

            return;

        }


        const page = $(pageId);


        if (page) {

            page.hidden = false;

        }

    }


    // ========================================
    // 13. 학습 기록 화면
    // ========================================

    function showRecordPage() {

        $("recordPage").hidden = false;

        FG.renderStudyRecords();

    }


    // ========================================
    // 14. 스톱워치 화면
    // ========================================

    function showTimerPage() {

        const page = $("timerPage");

        if (!page) return;


        page.hidden = false;


        // 현재 공부 시간 표시

        FG.renderTimer();


        // 일시정지 및 종료 버튼 상태 갱신

        FG.updateTimerStatus();

    }


    // ========================================
    // 게시판 화면
    // ========================================

    function showBoardPage() {
        const page = $("boardPage");
        if (!page) return;

        // 게시판 화면 표시
        page.hidden = false;

        // 계급별 접근 권한 및 React 게시판 실행
        FG.openBoard();
    }

    // ========================================
    // 통합 리그 순위 화면
    // ========================================

    function showRankingPage() {

        const page = $("rankingPage");

        if (!page) return;

        page.hidden = false;

        FG.openRanking();

    }

    // ========================================
    // 16. 마이페이지 화면
    // ========================================

    function showMyPage() {

        $("myPage").hidden = false;

        FG.updateMyPage();
        FG.updateMyPageAvatar();

    }


    // ========================================
    // 17. 화면별 실행 함수 연결
    // ========================================

    const pageHandlers = {

        home: showHomePage,

        goal: showGoalPage,

        record: showRecordPage,

        timer: showTimerPage,

        board: showBoardPage,

        ranking: showRankingPage,

        my: showMyPage

    };


    
// ========================================
// 메인 화면 전환
// ========================================

FG.showPage = function (pageName) {

    // 로그인 여부 확인

    if (!FG.state.isLoggedIn) {

        FG.showWelcomePage();

        return;

    }


    // ====================================
    // 계급별 게시판 접근 제한
    // ====================================

    if (
        pageName === "board" &&
        !FG.isBoardAvailable()
    ) {

        FG.updateBoardMenuAccess();

        FG.showBoardAccessNotice();


        // 게시판으로 이동하지 않고
        // 기존 화면 유지

        return;

    }


    // ====================================
    // 화면 존재 여부 확인
    // ====================================

    if (

        !Object.prototype.hasOwnProperty.call(

            pageHandlers,

            pageName

        )

    ) {

        console.error(

            "[FocusGrow] 잘못된 메뉴:",

            pageName

        );

        return;

    }


    const handler = pageHandlers[pageName];


    // 이전 화면 숨기기

    FG.hideAllPages();


    // 상단 헤더 및 하단 메뉴 표시

    FG.showMainLayout();


    // 선택된 메뉴 활성화

    FG.updateActiveMenu(pageName);


    // 현재 화면 기록

    currentPage = pageName;


    // 선택된 화면 실행

    handler();


    // 실시간 집중 랭킹 연결 관리

    updateLiveRanking(currentPage);


    // 화면 위치 초기화

    FG.scrollToTop();

};



    // ========================================
    // 19. 로그인 이후 메인 화면 진입
    // ========================================

    FG.showMainPage = function () {

        // 학습 단계가 없으면 체크리스트 진행

        if (!FG.isValidGrade(FG.state.currentGrade)) {

            FG.showAssessmentPage();

            return;

        }


        FG.state.isLoggedIn = true;

        FG.showPage("home");

    };


    // ========================================
    // 20. 화면 및 메뉴 이벤트 초기화
    // ========================================

    FG.initNavigation = function () {

        if (initialized) return;


        // HTML 화면 요소 연결

        app = FG.query(".app");

        header = FG.query(".header");

        menu = FG.query(".top-menu");

        menuItems = FG.queryAll(".menu-item");


        if (!app) {

            throw new Error(

                "[FocusGrow] app 요소를 찾을 수 없습니다."

            );

        }


        // 홈 화면 구성요소 가져오기

        homeSections = Array.from(app.children)

            .filter(element =>

                !FG.pageIds.includes(element.id) &&

                (

                    element.classList.contains(

                        "room-section"

                    ) ||

                    element.classList.contains(

                        "card"

                    )

                )

            );


        // 하단 메뉴 클릭 이벤트

        menuItems.forEach(item => {

            item.addEventListener("click", event => {

                event.preventDefault();

                FG.showPage(item.dataset.menu);

            });

        });


        // 프로필 버튼

        const profileBtn = $("profileBtn");


        if (profileBtn) {

            profileBtn.addEventListener("click", () => {

                FG.showPage("my");

            });

        }


        // 마이페이지 뒤로 가기

        const mypageBackBtn = $("mypageBackBtn");


        if (mypageBackBtn) {

            mypageBackBtn.addEventListener("click", () => {

                FG.showPage("home");

            });

        }


        initialized = true;


        console.log(

            "[FocusGrow] navigation.js 초기화 완료"

        );

    };

})();
