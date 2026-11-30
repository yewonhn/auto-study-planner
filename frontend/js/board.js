
// ========================================
// FocusGrow 게시판 관리
// ========================================

(function () {
    "use strict";

    const FG = window.FocusGrow;
    const $ = FG.$;

    let initialized = false;


    // ========================================
    // 1. 게시판 카테고리 설정
    // ========================================

    FG.boardCategories = {

        FREE: {
            name: "자유 게시판",
            buttonId: "freeBoardBtn"
        },

        SUCCESS: {
            name: "성공 게시판",
            buttonId: "successBoardBtn"
        },

        FAILURE: {
            name: "실패 게시판",
            buttonId: "failureBoardBtn"
        }

    };


    // ========================================
    // 2. 게시판 상태 관리
    // ========================================

    FG.boardState = {

        currentCategory: null,

        posts: [],

        selectedPost: null,

        loading: false

    };


    // ========================================
    // 3. 게시판 카테고리 확인
    // ========================================

    FG.isValidBoardCategory = function (category) {

        return Object.prototype.hasOwnProperty.call(

            FG.boardCategories,

            category

        );
    };


    // ========================================
    // 4. 선택한 게시판 정보 조회
    // ========================================

    FG.getCurrentBoardCategory = function () {

        return FG.boardCategories[
            FG.boardState.currentCategory
        ] || null;

    };


    // ========================================
    // 5. 게시판 카테고리 선택
    // ========================================

    FG.selectBoardCategory = function (category) {

        // 로그인 여부 확인
        if (!FG.state.isLoggedIn) {

            FG.showWelcomePage();

            return;
        }


        // 유효한 카테고리인지 확인
        if (!FG.isValidBoardCategory(category)) {

            FG.showToast(

                "존재하지 않는 게시판입니다.",

                "error"

            );

            return;
        }


        // 선택한 게시판 상태 저장
        FG.boardState.currentCategory = category;

        FG.boardState.selectedPost = null;

        FG.boardState.posts = [];


        // 카테고리 선택 표시
        FG.updateBoardCategoryButtons();


        const setting =
            FG.getCurrentBoardCategory();


        // 실제 게시판 API 연동 전 임시 안내
        FG.showToast(

            `${setting.name} 기능은 준비 중입니다.`

        );
    };


    // ========================================
    // 6. 카테고리 버튼 상태 갱신
    // ========================================

    FG.updateBoardCategoryButtons = function () {

        Object.entries(
            FG.boardCategories
        ).forEach(([category, setting]) => {

            const button =
                $(setting.buttonId);


            if (!button) return;


            const selected =

                FG.boardState.currentCategory === category;


            button.classList.toggle(

                "active",

                selected

            );


            button.setAttribute(

                "aria-pressed",

                String(selected)

            );

        });
    };


    // ========================================
    // 7. 게시판 상태 초기화
    // ========================================

    FG.resetBoardState = function () {

        FG.boardState.currentCategory = null;

        FG.boardState.posts = [];

        FG.boardState.selectedPost = null;

        FG.boardState.loading = false;


        FG.updateBoardCategoryButtons();
    };


    // ========================================
    // 8. 게시판 이벤트 초기화
    // ========================================

    FG.initBoard = function () {

        if (initialized) return;


        Object.entries(
            FG.boardCategories
        ).forEach(([category, setting]) => {

            const button =
                $(setting.buttonId);


            if (!button) {

                console.warn(

                    "[FocusGrow] 게시판 버튼 누락:",

                    setting.buttonId

                );

                return;
            }


            button.addEventListener(

                "click",

                event => {

                    event.preventDefault();

                    FG.selectBoardCategory(category);

                }
            );

        });


        FG.resetBoardState();


        initialized = true;


        console.log(

            "[FocusGrow] board.js 초기화 완료"

        );
    };

})();
