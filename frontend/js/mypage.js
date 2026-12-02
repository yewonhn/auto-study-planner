
// ========================================
// FocusGrow 마이페이지 및 프로필 관리
// ========================================

(function () {
    "use strict";

    const FG = window.FocusGrow;
    const $ = FG.$;

    let initialized = false;


    // ========================================
    // 1. 사용자 닉네임 조회
    // ========================================

    FG.getNickname = function () {

        const nickname = FG.readText(

            FG.storageKeys.nickname,

            "테스트 사용자"

        );

        return nickname.trim() || "테스트 사용자";
    };


    // ========================================
    // 2. 사용자 닉네임 저장
    // ========================================

    FG.setNickname = function (nickname) {

        const value = String(
            nickname ?? ""
        ).trim();


        if (
            !value ||
            value.length > 20
        ) {

            return false;
        }


        FG.writeText(

            FG.storageKeys.nickname,

            value

        );


        return true;
    };


    // ========================================
    // 3. 프로필 기본 정보 표시
    // ========================================

    FG.renderProfile = function () {

        const nickname =
            $("mypageNickname");


        if (nickname) {

            nickname.textContent =
                FG.getNickname();

        }
    };


    // ========================================
    // 4. 레벨 및 경험치 표시
    // ========================================

    FG.renderProfileGrowth = function () {

        // 최신 성장 정보 계산
        const growth = FG.calculateGrowth();

        const level = $("mypageLevel");
        const expText = $("mypageExpText");
        const expProgress = $("mypageExpProgress");


        // 레벨별 성장 칭호
        const levelName = FG.getLevelName(growth.level);


        // 현재 레벨 및 성장 칭호
        if (level) {

            level.textContent =
                `Lv.${growth.level} ${levelName}`;

        }


        // 현재 경험치
        if (expText) {

            expText.textContent =
                `${growth.currentExp} / ${FG.MAX_EXP} EXP`;

        }


        // 경험치 진행 막대
        if (expProgress) {

            const percent =
                growth.currentExp / FG.MAX_EXP * 100;

            expProgress.style.width = `${percent}%`;

        }
    };


    // ========================================
    // 5. 누적 학습 정보 표시
    // ========================================

    FG.renderProfileStats = function () {

        const totalTime =
            $("mypageTotalTime");

        const completedGoals =
            $("mypageCompletedGoals");


        // 전체 누적 공부 시간
        const totalSeconds =
            FG.getTotalStudySeconds();


        // 전체 완료 목표 개수
        const completedCount =
            FG.getCompletedGoalCount();


        if (totalTime) {

            totalTime.textContent =

                FG.formatStudyDuration(
                    totalSeconds
                );

        }


        if (completedGoals) {

            completedGoals.textContent =

                `${completedCount}개`;

        }
    };


    // ========================================
    // 6. 마이페이지 전체 갱신
    // ========================================

    FG.updateMyPage = function () {

        // 프로필 기본 정보
        FG.renderProfile();

        // 본인 학습 계급 및 캐릭터 표시
        FG.updateMyPageAvatar?.();

        // 레벨 및 경험치
        FG.renderProfileGrowth();

        // 누적 학습 정보
        FG.renderProfileStats();
    };


    // ========================================
    // 7. 프로필 수정
    // ========================================

    FG.editProfile = function () {

        const currentNickname =
            FG.getNickname();


        const nickname = prompt(

            "새 닉네임을 입력해 주세요. (최대 20자)",

            currentNickname

        );


        // 취소 버튼을 누른 경우
        if (nickname === null) {

            return;
        }


        const trimmedNickname =
            nickname.trim();


        // 빈 닉네임 검사
        if (!trimmedNickname) {

            FG.showToast(

                "닉네임을 입력해 주세요.",

                "error"

            );

            return;
        }


        // 닉네임 길이 검사
        if (trimmedNickname.length > 20) {

            FG.showToast(

                "닉네임은 20자 이하로 입력해 주세요.",

                "error"

            );

            return;
        }


        // 닉네임이 동일한 경우
        if (
            trimmedNickname === currentNickname
        ) {

            return;
        }


        // 변경된 닉네임 저장
        const saved =
            FG.setNickname(trimmedNickname);


        if (!saved) {

            FG.showToast(

                "닉네임 변경에 실패했습니다.",

                "error"

            );

            return;
        }


        // 마이페이지 갱신
        FG.updateMyPage();


        // 변경 완료 알림
        FG.showToast(

            "닉네임을 변경했어요."

        );
    };


    // ========================================
    // 8. 마이페이지 초기화
    // ========================================

    FG.initMyPage = function () {

        // 중복 이벤트 등록 방지
        if (initialized) return;


        const editProfileBtn =
            $("editProfileBtn");


        // 프로필 수정 버튼 연결
        if (editProfileBtn) {

            editProfileBtn.addEventListener(

                "click",

                FG.editProfile

            );

        }


        initialized = true;


        console.log(

            "[FocusGrow] mypage.js 초기화 완료"

        );
    };

})();
