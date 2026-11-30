
// ========================================
// FocusGrow 알림 및 시각 효과 관리
// ========================================

(function () {
    "use strict";

    const FG = window.FocusGrow;
    const $ = FG.$;

    let toastTimeout = null;


    // ========================================
    // 1. 토스트 알림 표시
    // ========================================

    FG.showToast = function (
        message,
        type = "success"
    ) {

        const toast = $("toastMessage");

        if (!toast) return;

        clearTimeout(toastTimeout);

        toast.textContent = message;

        // 기존 알림 스타일 초기화
        toast.className = "toast-message";

        // 오류 알림
        if (type === "error") {
            toast.classList.add("error");
        }

        // 보상 알림
        if (type === "reward") {
            toast.classList.add("reward");
        }

        // 알림 표시
        toast.classList.add("show");

        // 3초 후 알림 숨기기
        toastTimeout = setTimeout(() => {

            toast.classList.remove("show");

            toastTimeout = null;

        }, 3000);
    };


    // ========================================
    // 2. 토스트 알림 숨기기
    // ========================================

    FG.hideToast = function () {

        clearTimeout(toastTimeout);

        toastTimeout = null;

        const toast = $("toastMessage");

        if (toast) {
            toast.classList.remove("show");
        }
    };


    // ========================================
    // 3. 레벨업 축하 팝업 표시
    // ========================================

    FG.showLevelUpModal = function (
        level,
        items = []
    ) {

        const modal = $("levelUpModal");

        if (!modal) return;

        const levelNames = FG.levelNames || {};

        const levelName =
            levelNames[level] || "공부 마스터 👑";

        $("levelUpNumber").textContent =
            `⭐ Lv.${level} ⭐`;

        $("levelUpName").textContent =
            levelName;


        // 새롭게 획득한 아이템 이름 표시
        $("levelUpItem").textContent =
            items.length > 0

                ? items.map(item => item.name).join(", ")

                : "⭐ 레벨 상승!";


        // 획득 아이템 이미지 표시
        const image = $("levelUpItemImage");

        const item = items[items.length - 1];

        if (image) {

            if (item) {

                image.src = item.image;
                image.alt = item.name;
                image.hidden = false;

            } else {

                image.hidden = true;

            }
        }


        // 팝업 열기
        modal.hidden = false;

        const closeBtn = $("levelUpCloseBtn");

        if (closeBtn) {
            closeBtn.focus();
        }
    };


    // ========================================
    // 4. 레벨업 팝업 닫기
    // ========================================

    FG.hideLevelUpModal = function () {

        const modal = $("levelUpModal");

        if (modal) {
            modal.hidden = true;
        }
    };


    // ========================================
    // 5. 효과 관련 이벤트 초기화
    // ========================================

    let initialized = false;

    FG.initEffects = function () {

        // 이벤트 중복 등록 방지
        if (initialized) return;

        const closeBtn = $("levelUpCloseBtn");


        // 확인 버튼 클릭
        if (closeBtn) {

            closeBtn.addEventListener(
                "click",
                FG.hideLevelUpModal
            );
        }


        // ESC 키로 팝업 닫기
        document.addEventListener(
            "keydown",
            event => {

                const modal = $("levelUpModal");

                if (
                    event.key === "Escape" &&
                    modal &&
                    !modal.hidden
                ) {
                    FG.hideLevelUpModal();
                }
            }
        );


        // 기존 React 컴포넌트 호환
        window.showToast = FG.showToast;

        initialized = true;

        console.log(
            "[FocusGrow] effects.js 초기화 완료"
        );
    };

})();
