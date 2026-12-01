// ========================================
// FocusGrow 공통 하단 알림 시스템
// 기존 FG API 호환 + 단일 토스트 대기열
// ========================================
(function () {
    "use strict";

    const FG = window.FocusGrow || (window.FocusGrow = {});
    const $ = id => document.getElementById(id);
    const queue = [];
    const DURATION = 3000;
    let current = null;
    let initialized = false;

    const types = new Set(["success", "error", "warning", "reward", "level", "quest", "exp"]);
    const redundantHeadlines = new Set([
        "LOGIN SUCCESS!", "WELCOME!", "LOGOUT SUCCESS!", "ACCESS LOCKED",
        "QUEST SAVED!", "NEW ITEM UNLOCKED!", "COLLECTION COMPLETE!"
    ]);

    // 기존 중앙 팝업 및 구형 토스트 숨김
    function hideLegacy() {
        const modal = $("levelUpModal");
        const toast = $("toastMessage");
        if (modal) modal.hidden = true;
        if (toast) {
            toast.classList.remove("show");
            toast.hidden = true;
        }
    }

    // 모든 알림은 이 함수로 들어옴
    function enqueue(options = {}) {
        const type = types.has(options.type) ? options.type : "success";
        const message = String(options.message ?? "").trim();
        const description = String(options.description ?? "").trim();
        // Preserve substantive details; omit redundant decorative headings.
        const text = description && redundantHeadlines.has(message)
            ? description.replace(/ · COLLECTION (\d+\/\d+)$/, " ($1)")
            : [message, description !== message ? description : ""].filter(Boolean).join("\n");
        if (!text) return;
        queue.push({ type, text, source: options.source || "custom" });
        showNext();
    }

    function showNext() {
        if (current || !queue.length || !document.body) return;
        const data = queue.shift();
        let area = $("focusGrowToastArea");
        if (!area) {
            area = document.createElement("div");
            area.id = "focusGrowToastArea";
            area.setAttribute("aria-live", "polite");
            area.setAttribute("aria-relevant", "additions");
            document.body.appendChild(area);
        }

        // 실제 하단바 높이를 기준으로 위치 조정
        const nav = [...document.querySelectorAll(".top-menu:not([hidden])")]
            .find(el => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
        const rect = nav?.getBoundingClientRect();
        const offset = rect ? Math.max(0, window.innerHeight - rect.top) : 0;
        area.style.bottom = offset > 0
            ? `${Math.ceil(offset) + 12}px`
            : "calc(16px + env(safe-area-inset-bottom, 0px))";

        const toast = document.createElement("div");
        toast.className = "fg-toast";
        toast.dataset.type = data.type;
        toast.textContent = data.text;

        area.appendChild(toast);
        const entry = { data, toast, timer: null };
        current = entry;
        entry.timer = setTimeout(() => close(entry), DURATION);
    }

    function close(entry = current) {
        if (!entry || current !== entry) return;
        clearTimeout(entry.timer);
        entry.toast.remove();
        current = null;
        showNext();
    }

    function removeQueued(predicate) {
        for (let i = queue.length - 1; i >= 0; i--) {
            if (predicate(queue[i])) queue.splice(i, 1);
        }
    }

    // 1. 기존 FG.showToast(message, type) 호출 그대로 지원
    FG.showToast = function (message, type = "success") {
        enqueue({ message, type, source: "legacy" });
    };
    FG.hideToast = function () {
        // 기존 알림만 정리하고 별도로 지급된 보상 알림은 보존
        removeQueued(data => data.source === "legacy");
        if (current?.data.source === "legacy") close();
        const toast = $("toastMessage");
        if (toast) toast.classList.remove("show");
    };

    // 계정 전환 전용: 기존 hideToast는 호환을 위해 그대로 유지한다.
    FG.clearAllToasts = function () {
        queue.length = 0;
        if (current) close();
        hideLegacy();
    };

    // 2. 신규 공통 알림 API (보상 코드 호환)
    FG.showFocusGrowToast = window.showFocusGrowToast = enqueue;
    window.showToast = FG.showToast;

    // 3. 기존 레벨업 함수명은 유지, 중앙 모달은 사용하지 않음
    FG.showLevelUpModal = function (level, items = []) {
        hideLegacy();
        const levelName = FG.levelNames?.[level] || "공부 마스터";
        const rewards = Array.isArray(items) ? items.filter(Boolean) : [];
        const names = rewards.map(item => item.name).filter(Boolean);
        const last = rewards[rewards.length - 1];
        enqueue({
            type: "level",
            message: `레벨 ${level} 달성!`,
            description: [levelName, names.length ? `획득: ${names.join(", ")}` : ""].filter(Boolean).join(" · "),
            image: last?.image || "",
            source: "levelup"
        });
    };
    FG.hideLevelUpModal = function () {
        const modal = $("levelUpModal");
        if (modal) modal.hidden = true;
        removeQueued(data => data.source === "levelup");
        if (current?.data.source === "levelup") close();
    };

    // 4. 계급별 목표 설정 완료 (저장 성공 시 호출)
    FG.showGoalSaved = function (rank) {
        const names = { baby: "아기", child: "어린이", teen: "어린이", adult: "성인" };
        const name = names[rank];
        enqueue({
            type: "quest",
            message: "",
            description: name ? `${name} 단계 학습 목표가 설정되었어요.` : "학습 목표가 설정되었어요."
        });
    };

    // 공통 하단 확인창: true = 확인, false = 취소
    let activeConfirm = null;
    FG.confirmAction = function ({
        title = "CONFIRM.EXE", message = "계속하시겠습니까?",
        description = "", confirmText = "확인", cancelText = "취소"
    } = {}) {
        if (activeConfirm || document.getElementById("fgSchedulePicker")) {
            return Promise.resolve(false);
        }
        return new Promise(resolve => {
            const dialog = document.createElement("dialog");
            dialog.id = "fgConfirmDialog";
            dialog.setAttribute("aria-labelledby", "fgConfirmMessage");
            if (description) dialog.setAttribute("aria-describedby", "fgConfirmDescription");
            dialog.innerHTML = `
                <button type="button" class="fg-confirm-close" aria-label="닫기">×</button>
                <div class="fg-confirm-body">
                    <div class="fg-confirm-copy">
                        <strong id="fgConfirmMessage"></strong>
                        <p id="fgConfirmDescription"></p>
                    </div>
                </div>
                <div class="fg-confirm-footer">
                    <button type="button" class="fg-confirm-cancel" autofocus></button>
                    <button type="button" class="fg-confirm-ok"></button>
                </div>`;
            dialog.querySelector("#fgConfirmMessage").textContent = message;
            const detail = dialog.querySelector("#fgConfirmDescription");
            detail.textContent = description;
            detail.hidden = !description;
            const cancel = dialog.querySelector(".fg-confirm-cancel");
            const ok = dialog.querySelector(".fg-confirm-ok");
            cancel.textContent = cancelText;
            ok.textContent = confirmText;
            const previousFocus = document.activeElement;
            function position() {
                const nav = Array.from(document.querySelectorAll(".top-menu"))
                    .find(el => !el.hidden && el.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
                const height = nav?.getBoundingClientRect().height || 0;
                dialog.style.setProperty("--fg-confirm-bottom", height > 0
                    ? `${Math.ceil(height) + 12}px` : "calc(16px + env(safe-area-inset-bottom, 0px))");
            }
            let finished = false;
            function finish(result) {
                if (finished) return;
                finished = true;
                window.removeEventListener("resize", position);
                if (dialog.open) dialog.close();
                dialog.remove();
                activeConfirm = null;
                if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
                resolve(result);
            }
            cancel.addEventListener("click", () => finish(false));
            ok.addEventListener("click", () => finish(true));
            dialog.querySelector(".fg-confirm-close").addEventListener("click", () => finish(false));
            dialog.addEventListener("cancel", event => { event.preventDefault(); finish(false); });
            dialog.addEventListener("close", () => finish(false));
            document.body.appendChild(dialog);
            activeConfirm = dialog;
            position();
            try {
                dialog.showModal();
                cancel.focus({ preventScroll: true });
                window.addEventListener("resize", position);
            } catch (error) {
                console.error("[FocusGrow] 확인창 열기 실패:", error);
                finish(false);
            }
        });
    };

    // 5. 초기화: 기존 호출 방식 유지, 미리보기에서도 사용 가능
    FG.initEffects = function () {
        if (initialized) return;
        initialized = true;
        hideLegacy();
        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && current && !activeConfirm && !$("fgSchedulePicker")) close();
        });
        showNext();
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", FG.initEffects, { once: true });
    } else {
        FG.initEffects();
    }
})();
