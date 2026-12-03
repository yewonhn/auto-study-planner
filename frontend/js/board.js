
// ========================================
// FocusGrow 계급별 게시판 및 접근 권한 관리
// ========================================

(function () {
    "use strict";

    const FG = window.FocusGrow;
    const $ = FG.$;

    let initialized = false;

    // ========================================
    // 1. 게시판 기본 설정
    // ========================================

    const boardCategories = {

        FREE: {
            name: "자유게시판",
            buttonId: "freeBoardBtn"
        },

        SUCCESS: {
            name: "성공 후기",
            buttonId: "successBoardBtn"
        },

        FAILURE: {
            name: "다시 도전",
            buttonId: "failureBoardBtn"
        }

    };

    const boardGrades = {

        CHILD: {
            name: "어린이 게시판",
            buttonId: "childBoardTab"
        },

        ADULT: {
            name: "성인 게시판",
            buttonId: "adultBoardTab"
        }

    };

    // ========================================
    // 2. 게시판 상태 관리
    // ========================================

    FG.boardState = {

        currentBoardGrade: null,

        currentCategory: "FREE",

        posts: [],

        selectedPost: null,

        loading: false

    };

    // ========================================
    // 3. 계급별 게시판 접근 권한
    // ========================================

    FG.canAccessBoard = function (boardGrade) {

        if (!FG.state.isLoggedIn) {
            return false;
        }

        const grade = FG.state.currentGrade;

        // 아기 단계 접근 제한

        if (grade === "BABY") {
            return false;
        }

        // 어린이는 어린이 게시판만 이용 가능

        if (grade === "CHILD") {

            return boardGrade === "CHILD";

        }

        // 성인은 두 게시판 모두 이용 가능

        if (grade === "ADULT") {

            return (

                boardGrade === "CHILD" ||

                boardGrade === "ADULT"

            );

        }

        return false;

    };

    // ========================================
    // 4. 게시판 이용 가능 여부
    // ========================================

    FG.isBoardAvailable = function () {

        return (

            FG.canAccessBoard("CHILD") ||

            FG.canAccessBoard("ADULT")

        );

    };

    // ========================================
    // 5. 하단 게시판 메뉴 잠금
    // ========================================

    FG.updateBoardMenuAccess = function () {

        const boardMenu = document.querySelector(

            '.menu-item[data-menu="board"]'

        );

        if (!boardMenu) return;

        const locked = !FG.isBoardAvailable();

        // CSS 잠금 클래스 적용

        boardMenu.classList.toggle(

            "is-locked",

            locked

        );

        // 잠긴 메뉴 안내

        if (locked) {

            boardMenu.title =

                "어린이 단계부터 게시판을 이용할 수 있어요.";

            boardMenu.setAttribute(

                "aria-label",

                "게시판 이용 제한: 어린이 단계부터 이용 가능"

            );

        } else {

            boardMenu.removeAttribute("title");

            boardMenu.setAttribute(

                "aria-label",

                "게시판"

            );

        }

    };

    // ========================================
    // 6. 게시판 접근 제한 안내
    // ========================================

    FG.showBoardAccessNotice = function () {

        FG.showToast(

            "🔒 어린이 단계부터 게시판 열람 및 글 작성이 가능해요."

        );

    };

    // ========================================
    // 7. 게시판 카테고리 검사
    // ========================================

    FG.isValidBoardCategory = function (category) {

        return Object.prototype.hasOwnProperty.call(

            boardCategories,

            category

        );

    };

    // ========================================
    // 8. 현재 게시판 정보
    // ========================================

    FG.getCurrentBoardCategory = function () {

        return FG.boardState.currentCategory;

    };

    FG.getCurrentBoardGrade = function () {

        return FG.boardState.currentBoardGrade;

    };

    // ========================================
    // 9. 현재 학습 단계 표시
    // ========================================

    function renderCurrentGrade() {

        const element = $("boardCurrentGrade");

        if (!element) return;

        const grade = FG.state.currentGrade;

        const labels = {

            BABY: "👶 아기",

            CHILD: "🧒 어린이",

            ADULT: "🧑 성인"

        };

        element.textContent =

            labels[grade] || "미분류";

    }

    // ========================================
    // 10. 게시판 이용 권한 안내
    // ========================================

    function renderAccessNotice() {

        const notice = $("boardAccessNotice");

        if (!notice) return;

        const grade = FG.state.currentGrade;

        if (grade === "CHILD") {

            notice.textContent = "";

        } else if (grade === "ADULT") {

            notice.textContent = "";

        } else {

            notice.textContent = "";

        }

    }

    // ========================================
    // 11. 계급별 게시판 선택 탭
    // ========================================

    function renderBoardGradeTabs() {

        const currentGrade =

            FG.boardState.currentBoardGrade;

        Object.entries(boardGrades).forEach(

            ([grade, setting]) => {

                const button = $(setting.buttonId);

                if (!button) return;

                // 접근 불가능한 게시판은 숨김

                button.hidden =

                    !FG.canAccessBoard(grade);

                // 선택된 게시판 강조

                button.classList.toggle(

                    "active",

                    grade === currentGrade

                );

                button.setAttribute(

                    "aria-pressed",

                    String(grade === currentGrade)

                );

            }

        );

    }

    // ========================================
    // 12. 게시판 카테고리 선택 상태
    // ========================================

    function renderBoardCategories() {

        const currentCategory =

            FG.boardState.currentCategory;

        Object.entries(boardCategories).forEach(

            ([category, setting]) => {

                const button = $(setting.buttonId);

                if (!button) return;

                button.classList.toggle(

                    "active",

                    category === currentCategory

                );

                button.setAttribute(

                    "aria-pressed",

                    String(category === currentCategory)

                );

            }

        );

    }

    // ========================================
    // 13. React 게시판 연결
    // ========================================

    function renderReactBoard() {

        const board = window.FocusGrowBoard;

        if (!board) {

            console.error(

                "[FocusGrow] Board.js가 연결되지 않았습니다."

            );

            return;

        }

        const grade =

            FG.boardState.currentBoardGrade;

        const category =

            FG.boardState.currentCategory;

        if (!FG.canAccessBoard(grade)) {

            board.hide();

            return;

        }

        board.show(

            grade,

            category

        );

    }

    // ========================================
    // 14. 계급별 게시판 선택
    // ========================================

    FG.selectBoardGrade = function (grade) {

        if (!FG.canAccessBoard(grade)) {

            FG.showToast(

                "이 게시판을 이용할 수 없는 학습 단계예요."

            );

            return false;

        }

        FG.boardState.currentBoardGrade = grade;

        // 게시판 변경 시 자유게시판부터 표시

        FG.boardState.currentCategory = "FREE";

        renderBoardGradeTabs();

        renderBoardCategories();

        renderReactBoard();

        return true;

    };

    // ========================================
    // 15. 게시판 카테고리 선택
    // ========================================

    FG.selectBoardCategory = function (category) {

        if (!FG.isValidBoardCategory(category)) {

            return false;

        }

        if (!FG.canAccessBoard(

            FG.boardState.currentBoardGrade

        )) {

            FG.showBoardAccessNotice();

            return false;

        }

        FG.boardState.currentCategory = category;

        renderBoardCategories();

        renderReactBoard();

        return true;

    };

    // ========================================
    // 16. 아기 단계 게시판 제한 화면
    // ========================================

    function showLockedBoard() {

        const locked = $("boardLocked");

        const content = $("boardContent");

        if (locked) {

            locked.hidden = false;

        }

        if (content) {

            content.hidden = true;

        }

        window.FocusGrowBoard?.hide();

    }

    // ========================================
    // 17. 게시판 화면 표시
    // ========================================

    FG.openBoard = function () {

        FG.updateBoardMenuAccess();

        // 아기 및 미분류 단계 접근 제한

        if (!FG.isBoardAvailable()) {

            showLockedBoard();

            return false;

        }

        const locked = $("boardLocked");

        const content = $("boardContent");

        if (locked) {

            locked.hidden = true;

        }

        if (content) {

            content.hidden = false;

        }

        // 현재 사용자의 학습 단계 확인

        renderAccessNotice();
        // 어린이 계급에서는 접근 권한 안내 박스 숨김
        const accessPanel = document.getElementById("boardAccessPanel");

        if (accessPanel) {
            accessPanel.hidden = FG.state.currentGrade === "CHILD";
        }

        // 기존 게시판 접근 권한 확인

        let grade =

            FG.boardState.currentBoardGrade;

        if (!FG.canAccessBoard(grade)) {

            grade =

                FG.state.currentGrade === "ADULT"

                    ? "ADULT"

                    : "CHILD";

        }

        FG.boardState.currentBoardGrade = grade;

        // 잘못된 카테고리 초기화

        if (!FG.isValidBoardCategory(

            FG.boardState.currentCategory

        )) {

            FG.boardState.currentCategory = "FREE";

        }

        renderBoardGradeTabs();

        renderBoardCategories();

        renderReactBoard();

        return true;

    };

    // ========================================
    // 18. 게시판 화면 닫기
    // ========================================

    FG.closeBoard = function () {

        window.FocusGrowBoard?.hide();

    };

    // ========================================
    // 19. 게시판 상태 초기화
    // ========================================

    FG.resetBoardState = function () {

        Object.assign(

            FG.boardState,

            {

                currentBoardGrade: null,

                currentCategory: "FREE",

                posts: [],

                selectedPost: null,

                loading: false

            }

        );

        window.FocusGrowBoard?.hide();

    };

    // ========================================
    // 20. 게시판 이벤트 초기화
    // ========================================

    FG.initBoard = function () {

        if (initialized) return;

        // 계급별 게시판 선택 이벤트

        Object.entries(boardGrades).forEach(

            ([grade, setting]) => {

                const button = $(setting.buttonId);

                if (!button) return;

                button.addEventListener(

                    "click",

                    () => {

                        FG.selectBoardGrade(grade);

                    }

                );

            }

        );

        // 카테고리 선택 이벤트

        Object.entries(boardCategories).forEach(

            ([category, setting]) => {

                const button = $(setting.buttonId);

                if (!button) return;

                button.addEventListener(

                    "click",

                    () => {

                        FG.selectBoardCategory(category);

                    }

                );

            }

        );

        // 홈 화면으로 돌아가기

        const backHomeBtn = $("boardBackHomeBtn");

        if (backHomeBtn) {

            backHomeBtn.addEventListener(

                "click",

                () => FG.showPage("home")

            );

        }

        // 초기 상태 설정

        FG.resetBoardState();

        FG.updateBoardMenuAccess();

        initialized = true;

        console.log(

            "[FocusGrow] board.js 초기화 완료"

        );

    };

})();