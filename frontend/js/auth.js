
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

        // 이전 계정의 알림과 공부방 화면을 정리
        FG.clearAllToasts();
        window.setRoomCharacterState?.("idle");
        window.renderRoomRewards?.(null);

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

    // 새로고침 시 로그인 상태 복구
    FG.restoreSession = async function () {

        const token = FG.getAccessToken();

        if (!token) return false;

        try {
            const user = await FG.apiRequest("/users/me");

            if (token !== FG.getAccessToken()) {
                return true;
            }

            if (!user || user.userId == null) {
                throw new Error("사용자 정보가 없습니다.");
            }

            FG.state.currentGrade = null;

            FG.removeStorage(FG.storageKeys.grade);
            FG.removeStorage(FG.storageKeys.nickname);

            if (FG.isValidGrade(user.grade)) {
                FG.setGrade(user.grade);
            }

            if (user.characterNickname) {
                FG.writeText(
                    FG.storageKeys.nickname,
                    user.characterNickname
                );
            }

            setCurrentUser(user.userId);

            FG.state.pendingAssessment = null;

            if (!FG.isValidGrade(FG.state.currentGrade)) {
                FG.showAssessmentPage();
            } else {
                FG.showMainPage();
            }

            return true;

        } catch (error) {

            const currentToken = FG.getAccessToken();

            if (currentToken && currentToken !== token) {
                return true;
            }

            FG.showLoginPage();

            // 401 안내는 api.js에서 이미 처리
            if (error.status !== 401) {
                FG.showToast(
                    "로그인 정보를 불러오지 못했어요.",
                    "error"
                );
            }

            return true;
        }
    };
    FG.handleLogin = async function (event) {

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


        const button = event.currentTarget.querySelector('button[type="submit"]');
        if (button.disabled) return;
        button.disabled = true;
        try {
            const result = await FG.apiRequest("/auth/login", {
                method: "POST", publicApi: true,
                body: { loginId: userId, password }
            });
            const user = result.user;
            if (!user || user.userId == null) throw new Error("사용자 정보가 없습니다.");
            FG.setAccessToken(result.accessToken);
            FG.state.currentGrade = null;
            FG.removeStorage(FG.storageKeys.grade);
            FG.removeStorage(FG.storageKeys.nickname);
            if (FG.isValidGrade(user.grade)) FG.setGrade(user.grade);
            if (user.characterNickname) FG.writeText(FG.storageKeys.nickname, user.characterNickname);
            setCurrentUser(user.userId);
            FG.state.pendingAssessment = null;
            $("loginForm").reset();
            if (result.diagnosisRequired || !FG.isValidGrade(FG.state.currentGrade)) FG.showAssessmentPage();
            else FG.showMainPage();
            FG.showFocusGrowToast({
                title: "LOGIN.EXE",
                message: "LOGIN SUCCESS!",
                description: "FocusGrow에 오신 것을 환영해요.",
                icon: "✓"
            });
        } catch (error) {
            FG.showToast(error.message, "error");
        } finally { button.disabled = false; }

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

        if (password.length < 8 || password.length > 30) {

            return {

                valid: false,

                message: "비밀번호는 8~30자로 입력해 주세요."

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

    FG.handleSignup = async function (event) {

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


        if (!/^(?=.*[A-Za-z])(?=.*[0-9])[A-Za-z0-9]{4,20}$/.test(userId)) {
            FG.showToast("아이디는 영문과 숫자를 포함한 4~20자여야 합니다.", "error");
            return;
        }
        const button = event.currentTarget.querySelector('button[type="submit"]');
        if (button.disabled) return;
        button.disabled = true;
        try {
            const result = await FG.apiRequest("/auth/signup", {
                method: "POST", publicApi: true,
                body: { loginId: userId, password }
            });
            if (result.userId == null) throw new Error("사용자 정보가 없습니다.");
            FG.setAccessToken(result.accessToken);
            FG.state.currentGrade = null;
            FG.state.pendingAssessment = null;
            FG.removeStorage(FG.storageKeys.grade);
            FG.removeStorage(FG.storageKeys.nickname);
            setCurrentUser(result.userId);
            $("signupForm").reset();
            FG.showAssessmentPage();
            FG.showFocusGrowToast({
                title: "SIGNUP.EXE",
                message: "WELCOME!",
                description: "회원가입이 완료되었어요. 집중력 테스트를 시작해 주세요.",
                icon: "✓"
            });
        } catch (error) {
            FG.showToast(error.message, "error");
        } finally { button.disabled = false; }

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


        // 확인창을 기다리는 동안에도 중복 로그아웃 방지
        logoutInProgress = true;
        if (logoutBtn) logoutBtn.disabled = true;

        try {
            const studying = FG.isTimerActive();
            const confirmed = await FG.confirmAction({
                title: "LOGOUT.EXE",
                message: studying
                    ? "공부를 종료하고 로그아웃할까요?"
                    : "로그아웃 하시겠습니까?",
                description: studying
                    ? "진행 중인 공부 기록을 저장한 후 시작 화면으로 이동해요."
                    : "시작 화면으로 이동합니다.",
                confirmText: studying ? "저장 후 로그아웃" : "로그아웃",
                cancelText: "취소"
            });
            if (!confirmed) return;

            // ====================================
            // 공부 종료 및 기록 저장
            // ====================================

            const result = await FG.stopTimer(true);


            // 공부 종료 실패 또는 요청 처리 중

            if (result === false) {

                FG.showToast(

                    "공부 상태를 처리하지 못했어요. 잠시 후 다시 시도해 주세요.",
                    "error"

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


            FG.clearAccessToken();
            FG.removeStorage(FG.storageKeys.grade);
            FG.removeStorage(FG.storageKeys.nickname);
            FG.closeRanking?.();


            // ====================================
            // 입력값 초기화
            // ====================================

            $("loginForm").reset();

            $("signupForm").reset();


            // ====================================
            // 팝업 및 알림 초기화
            // ====================================

            // 이전 계정의 대기 중인 보상/레벨업/일반 알림을 모두 정리
            FG.clearAllToasts();

            // 표시 및 애니메이션만 초기화. 획득한 보상은 삭제하지 않음.
            window.setRoomCharacterState?.("idle");
            if (typeof FG.updateRoomItems === "function") {
                FG.updateRoomItems(true);
            } else {
                window.renderRoomRewards?.(null);
            }


            // ====================================
            // 시작 화면으로 이동
            // ====================================

            FG.showWelcomePage();


            FG.showFocusGrowToast({
                title: "LOGOUT.EXE",
                message: "LOGOUT SUCCESS!",
                description: "로그아웃되었습니다.",
                icon: "✓"
            });


        } catch (error) {

            console.error(

                "[FocusGrow] 로그아웃 처리 오류:",

                error

            );


            FG.showToast(

                "로그아웃에 실패했어요. 다시 시도해 주세요.",
                "error"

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
        FG.state.isLoggedIn = false;
        FG.state.currentGrade = null;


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
