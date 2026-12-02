// ========================================
// FocusGrow 온보딩
// 회원가입 후 설문을 마친 뒤 사용자마다 최초 1회만 보여 준다.
// ========================================

(function () {

    const FG = window.FocusGrow;

    let initialized = false;
    let index = 0;

    const STORAGE_PREFIX = "focusGrowOnboardingDone:";

    function slides() {
        return Array.from(document.querySelectorAll("#onboardingSlides .onboarding-slide"));
    }

    function storageKey() {
        // 계정마다 따로 기록한다. (한 브라우저에서 다른 계정으로 가입해도 1회씩 보이게)
        return STORAGE_PREFIX + (FG.state.currentUserId ?? "guest");
    }

    // 이 사용자에게 아직 온보딩을 보여 주지 않았는가
    FG.shouldShowOnboarding = function () {
        try {
            return FG.readText(storageKey(), "") !== "1";
        } catch (error) {
            // 저장소를 못 읽으면 안내가 반복되지 않도록 건너뛴다.
            return false;
        }
    };

    function markDone() {
        try {
            FG.writeText(storageKey(), "1");
        } catch (error) {
            // 저장소를 못 써도 화면 이동은 계속한다.
        }
    }

    function render() {
        const list = slides();

        list.forEach((slide, i) => {
            slide.hidden = i !== index;
        });

        const active = list[index]?.dataset.menu;
        document.querySelectorAll("#onboardingPage .onboarding-menu span").forEach(item => {
            item.classList.toggle("is-active", item.dataset.menu === active);
        });

        document.querySelectorAll("#onboardingDots span").forEach((dot, i) => {
            dot.classList.toggle("is-active", i === index);
        });

        const next = document.getElementById("onboardingNextBtn");
        const skip = document.getElementById("onboardingSkipBtn");
        const last = index === list.length - 1;

        if (next) next.textContent = last ? "시작하기" : "다음";
        if (skip) skip.hidden = last;
        document.getElementById("onboardingActions")?.classList.toggle("is-single", last);
    }

    function finish() {
        markDone();
        FG.showMainPage();
        FG.showToast("🌱 FocusGrow에 오신 것을 환영해요!");
    }

    FG.showOnboardingPage = function () {
        index = 0;
        render();
        FG.showSinglePage("onboardingPage");
    };

    FG.initOnboarding = function () {
        if (initialized) return;

        const next = document.getElementById("onboardingNextBtn");
        const skip = document.getElementById("onboardingSkipBtn");

        if (!next || !skip) {
            console.error("[FocusGrow] 온보딩 요소를 찾을 수 없습니다.");
            return;
        }

        next.addEventListener("click", () => {
            if (index >= slides().length - 1) {
                finish();
                return;
            }
            index += 1;
            render();
        });

        skip.addEventListener("click", finish);

        initialized = true;
    };

})();
