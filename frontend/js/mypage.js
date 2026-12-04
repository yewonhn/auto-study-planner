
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

    
// ========================================
// 3. 프로필 기본 정보 표시
// ========================================

// ========================================
// 3. 프로필 기본 정보 표시
// ========================================

FG.renderProfile = function () {

    // 사용자 닉네임 표시
    const nickname = $("mypageNickname");

    if (nickname) {
        nickname.textContent = FG.getNickname();
    }

    // 현재 사용자 계급 가져오기
    const currentGrade = String(
        FG.state.currentGrade ?? ""
    ).trim().toUpperCase();

    // 계급별 표시 정보
    const gradeMap = {
        BABY: "👶 아기",
        CHILD: "🧒 어린이",
        ADULT: "🧑 성인"
    };

    const gradeBadge = $("mypageGrade");

    if (gradeBadge) {

        gradeBadge.textContent =
            gradeMap[currentGrade] || "미분류";

        if (gradeMap[currentGrade]) {
            gradeBadge.dataset.rank =
                currentGrade.toLowerCase();
        } else {
            delete gradeBadge.dataset.rank;
        }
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

        // 캐릭터 표시
        FG.updateMyPageAvatar?.();

        // 닉네임 및 계급 표시
        FG.renderProfile();

        // 레벨 및 경험치
        FG.renderProfileGrowth();

        // 누적 학습 정보
        FG.renderProfileStats();
    };



    // ========================================
    // 닉네임 수정 모달
    // ========================================

    function openNicknameModal(currentNickname) {

        return new Promise(resolve => {

            const dialog = document.createElement("dialog");

            dialog.className = "nickname-modal";

            dialog.innerHTML = `
                <form class="nickname-modal-form">

                    <div class="nickname-modal-header">
                        <h3>닉네임 수정</h3>

                        <button type="button"
                                class="nickname-modal-close"
                                aria-label="닫기">
                            ×
                        </button>
                    </div>

                    <p>새로운 닉네임을 입력해 주세요.</p>

                    <input
                        type="text"
                        class="nickname-modal-input"
                        aria-label="새 닉네임"
                        maxlength="20"
                        placeholder="닉네임 입력"
                        autocomplete="off"
                        required
                    >

                    <div class="nickname-modal-count">
                        0 / 20
                    </div>

                    <div class="nickname-modal-actions">

                        <button type="button"
                                class="nickname-modal-cancel">
                            취소
                        </button>

                        <button type="submit"
                                class="nickname-modal-save">
                            저장
                        </button>

                    </div>

                </form>
            `;

            document.body.appendChild(dialog);

            const input = dialog.querySelector("input");
            const count = dialog.querySelector(
                ".nickname-modal-count"
            );

            input.value = currentNickname;

            function updateCount() {
                count.textContent =
                    `${input.value.length} / 20`;
            }

            updateCount();

            input.addEventListener("input", () => {
                input.setCustomValidity("");
                updateCount();
            });

            let result = null;

            dialog.querySelector("form")
                .addEventListener("submit", event => {

                    event.preventDefault();

                    const value = input.value.trim();

                    if (!value) {
                        input.setCustomValidity(
                            "닉네임을 입력해 주세요."
                        );
                        input.reportValidity();
                        return;
                    }

                    result = value;

                    dialog.close();

                });

            dialog.querySelector(".nickname-modal-cancel")
                .addEventListener("click", () => {
                    dialog.close();
                });

            dialog.querySelector(".nickname-modal-close")
                .addEventListener("click", () => {
                    dialog.close();
                });

            dialog.addEventListener("close", () => {

                dialog.remove();

                resolve(result);

            }, { once: true });

            dialog.showModal();

            input.focus();

        });

    }


    // ========================================
    // 7. 프로필 수정
    // ========================================

    FG.editProfile = async function () {

        const currentNickname =
            FG.getNickname();


        const nickname = await openNicknameModal(currentNickname);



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


        // 서버에 저장한다(가입 때와 같은 규칙, 금칙어 검사는 서버가 한다).
        try {
            const result = await FG.apiRequest("/users/me/nickname", {
                method: "PATCH",
                body: { characterNickname: trimmedNickname }
            });
            if (!FG.setNickname(result?.characterNickname || trimmedNickname)) {
                throw new Error("닉네임 변경에 실패했어요.");
            }
        } catch (error) {
            FG.showToast(error?.message || "닉네임 변경에 실패했어요.", "error");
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
