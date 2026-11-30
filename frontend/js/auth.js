
// ========================================
// FocusGrow 로그인 및 회원가입 관리
// ========================================

(function () {
    "use strict";

    const FG = window.FocusGrow;
    const $ = FG.$;

    let initialized = false;

    let logoutInProgress = false;


    // ========================================
    // 1. 사용자 정보 설정
    // ========================================

    function setCurrentUser(userId) {

        // 이전 게시판 상태 초기화

        FG.resetBoardState?.();


        // 현재 로그인 사용자 식별

        FG.state.currentUserId = userId;

        FG.state.isLoggedIn = true;


        // 게시판 이용 권한 갱신

        FG.updateBoardMenuAccess?.();

    }


    // ========================================
    // 2. 로그인
    // ========================================

    FG.handleLogin = function (event) {

        event.preventDefault();

        const userId = $("loginId").value.trim();

        const password = $("loginPassword").value;


        // 입력값 확인

        if (!userId || !password) {

            FG.showToast(
                "아이디와 비밀번호를 입력해 주세요.",
                "error"
            );

            return;

        }


        // ====================================
        // 로컬 UI 테스트용 로그인
        // 실제 서버 인증은 추후 연결
        // ====================================

        FG.loadGrade();


        // 사용자 ID 및 로그인 상태 저장

        setCurrentUser(userId);

        FG.state.pendingAssessment = null;


        $("loginForm").reset();


        FG.showToast(

            "로컬 테스트 로그인입니다."

        );


        // 학습 단계에 따라 화면 이동

        FG.showMainPage();

    };


    // ========================================
    // 3. 회원가입 입력값 검사
    // ========================================

    FG.validateSignup = function (
        userId,
        password,
        passwordConfirm
    ) {

        if (!userId || !password || !passwordConfirm) {

            return {

                valid: false,

                message: "모든 항목을 입력해 주세요."

            };

        }


        // 비밀번호 최소 길이 확인

        if (password.length < 8) {

            return {

                valid: false,

                message: "비밀번호는 8자 이상 입력해 주세요."

            };

        }


        // 비밀번호 일치 여부 확인

        if (password !== passwordConfirm) {

            return {

                valid: false,

                message: "비밀번호가 일치하지 않습니다."

            };

        }


        return {

            valid: true,

            message: ""

        };

    };


    // ========================================
    // 4. 회원가입
    // ========================================

    FG.handleSignup = function (event) {

        event.preventDefault();


        const userId =
            $("signupId").value.trim();

        const password =
            $("signupPassword").value;

        const passwordConfirm =
            $("signupPasswordConfirm").value;


        // 입력값 검사

        const result = FG.validateSignup(

            userId,

            password,

            passwordConfirm

        );


        if (!result.valid) {

            FG.showToast(

                result.message,

                "error"

            );

            return;

        }


        // ====================================
        // 로컬 UI 테스트용 회원가입
        // 실제 서버 회원가입은 추후 연결
        // ====================================

        FG.state.currentGrade = null;

        FG.state.pendingAssessment = null;


        // 신규 사용자 ID 저장

        setCurrentUser(userId);


        $("signupForm").reset();


        // 신규 사용자는 체크리스트 진행

        FG.showAssessmentPage();

    };


    // ========================================
    // 5. 비동기 로그아웃
    // ========================================

    FG.handleLogout = async function () {

        // 중복 로그아웃 방지

        if (logoutInProgress) {

            return;

        }


        const logoutBtn = $("logoutBtn");


        // 공부 중인 경우 종료 여부 확인

        if (FG.isTimerActive()) {

            const confirmed = confirm(

                "공부 중입니다. 공부를 종료하고 기록을 저장할까요?"

            );


            if (!confirmed) {

                return;

            }

        }


        logoutInProgress = true;


        if (logoutBtn) {

            logoutBtn.disabled = true;

        }


        try {

            // ====================================
            // 공부 종료 및 기록 저장
            // ====================================

            const result = await FG.stopTimer(true);


            // 공부 종료 실패 또는 요청 처리 중

            if (result === false) {

                FG.showToast(

                    "공부 상태를 처리하지 못했어요. 잠시 후 다시 시도해 주세요."

                );

                return;

            }


            // ====================================
            // 실시간 랭킹 연결 종료
            // ====================================

            window.FocusGrowStudyLive?.stop();


            // ====================================
            // 게시판 연결 종료
            // ====================================

            FG.closeBoard?.();

            FG.resetBoardState?.();


            // ====================================
            // 로그인 상태 초기화
            // ====================================

            FG.state.isLoggedIn = false;

            FG.state.currentUserId = null;

            FG.state.pendingAssessment = null;

            FG.state.currentGrade = null;


            // 게시판 이용 권한 갱신

            FG.updateBoardMenuAccess?.();


            // 실제 서버 인증 정보 삭제는
            // 서버 인증 연동 시 추가


            // ====================================
            // 입력값 초기화
            // ====================================

            $("loginForm").reset();

            $("signupForm").reset();


            // ====================================
            // 팝업 및 알림 초기화
            // ====================================

            FG.hideLevelUpModal();

            FG.hideToast();


            // ====================================
            // 시작 화면으로 이동
            // ====================================

            FG.showWelcomePage();


            FG.showToast(

                "로그아웃되었습니다."

            );


        } catch (error) {

            console.error(

                "[FocusGrow] 로그아웃 처리 오류:",

                error

            );


            FG.showToast(

                "로그아웃에 실패했어요. 다시 시도해 주세요."

            );


        } finally {

            logoutInProgress = false;


            if (logoutBtn) {

                logoutBtn.disabled = false;

            }

        }

    };


    // ========================================
    // 6. 인증 관련 이벤트 초기화
    // ========================================

    FG.initAuth = function () {

        // 중복 이벤트 등록 방지

        if (initialized) return;


        // 사용자 식별 정보 초기화

        FG.state.currentUserId = null;


        // 시작 화면 → 로그인

        $("welcomeLoginBtn").addEventListener(

            "click",

            FG.showLoginPage

        );


        // 시작 화면 → 회원가입

        $("welcomeSignupBtn").addEventListener(

            "click",

            FG.showSignupPage

        );


        // 로그인 → 회원가입

        $("signupMoveBtn").addEventListener(

            "click",

            FG.showSignupPage

        );


        // 회원가입 → 로그인

        $("signupBackLoginBtn").addEventListener(

            "click",

            FG.showLoginPage

        );


        // 로그인 제출

        $("loginForm").addEventListener(

            "submit",

            FG.handleLogin

        );


        // 회원가입 제출

        $("signupForm").addEventListener(

            "submit",

            FG.handleSignup

        );


        // 로그아웃 버튼

        $("logoutBtn").addEventListener(

            "click",

            FG.handleLogout

        );


        initialized = true;


        console.log(

            "[FocusGrow] auth.js 초기화 완료"

        );

    };

})();
