// ========================================
// FocusGrow 자료함 / 인증 사진
// 화면 왼쪽 위에 "자료" 버튼을 띄우고, 누르면 패널이 열린다.
//  - 자료: 공부할 때 볼 PDF/이미지를 올려 두고, 공부 화면 위에서 바로 열어 본다(타이머는 계속 돌아간다).
//  - 인증: 목표를 끝낸 인증 사진. 홈의 완료한 목표 옆 "인증" 버튼으로도 올릴 수 있다.
// 파일은 올린 본인만 볼 수 있다. 로그인했고 하단 메뉴가 보이는 화면에서만 버튼이 보인다.
// ========================================
(function () {
    const FG = window.FocusGrow;
    if (!FG || window.focusGrowFilesLoaded) return;
    window.focusGrowFilesLoaded = true;

    const SHOW_DOCK = false;
    const MAX_BYTES = 10 * 1024 * 1024;
    const TABS = [
        { kind: "MATERIAL", label: "자료", accept: "application/pdf,image/jpeg,image/png,image/gif,image/webp", empty: "아직 올린 자료가 없어요.\n교재 PDF나 사진을 올려 두면 공부하면서 볼 수 있어요." },
        { kind: "PROOF", label: "인증", accept: "image/jpeg,image/png,image/gif,image/webp", empty: "아직 올린 인증 사진이 없어요.\n목표를 끝내고 사진을 남겨 보세요." }
    ];

    const state = { kind: "MATERIAL", items: [], busy: false, viewer: null };
    let dock, openBtn, panel, body, viewer, viewerUrl;

    // ---------- 작은 DOM 도우미 (파일 이름은 항상 textContent로 넣는다) ----------
    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function button(label, className, onClick, disabled) {
        const b = el("button", className, label);
        b.type = "button";
        b.disabled = !!disabled;
        b.addEventListener("click", onClick);
        return b;
    }

    function toast(message, type) {
        FG.showToast?.(message, type);
    }

    function loggedIn() {
        return !!FG.getAccessToken?.();
    }

    // ---------- 서버 통신 (파일은 JSON이 아니라서 apiRequest 대신 fetch를 직접 쓴다) ----------
    async function request(path, options = {}) {
        const token = FG.getAccessToken?.();
        if (!token) throw new Error("먼저 로그인해 주세요.");
        let response;
        try {
            response = await fetch(FG.apiBaseUrl + "/files" + path, {
                ...options,
                headers: { Authorization: "Bearer " + token }
            });
        } catch (error) {
            throw new Error("서버에 연결할 수 없습니다.");
        }
        if (!response.ok) {
            const result = await response.json().catch(() => null);
            throw new Error(result?.message || `요청 실패 (${response.status})`);
        }
        return response;
    }

    async function listFiles(kind) {
        const response = await request("?kind=" + kind);
        return (await response.json()).items || [];
    }

    async function uploadFile(file, kind, scheduleId, goalId) {
        if (file.size > MAX_BYTES) throw new Error("파일은 10MB까지 올릴 수 있어요.");
        const form = new FormData();
        form.append("file", file);
        form.append("kind", kind);
        if (scheduleId != null) form.append("scheduleId", String(scheduleId));
        if (goalId != null) form.append("goalId", String(goalId));
        return (await request("", { method: "POST", body: form })).json();
    }

    // ---------- 보기 창 ----------
    function closeViewer() {
        if (!viewer) return;
        viewer.remove();
        viewer = null;
        if (viewerUrl) URL.revokeObjectURL(viewerUrl);
        viewerUrl = null;
    }

    async function openViewer(item) {
        closeViewer();
        let blob;
        try {
            blob = await (await request(`/${item.fileId}/content`)).blob();
        } catch (error) {
            toast(error.message, "error");
            return;
        }
        viewerUrl = URL.createObjectURL(blob);

        viewer = el("div", "file-viewer");
        viewer.setAttribute("role", "dialog");
        viewer.setAttribute("aria-label", item.originalName);
        const head = el("div", "file-viewer-head");
        const name = el("span", "file-viewer-name", item.originalName);
        const link = el("a", "friend-btn file-viewer-link", "새 탭");
        link.href = viewerUrl;
        link.target = "_blank";
        link.rel = "noopener";
        head.append(name, link, button("닫기", "friend-btn", closeViewer));

        const content = el("div", "file-viewer-body");
        if (item.contentType === "application/pdf") {
            const frame = el("iframe", "file-viewer-frame");
            frame.src = viewerUrl;
            frame.title = item.originalName;
            content.append(frame);
        } else {
            const img = el("img", "file-viewer-img");
            img.src = viewerUrl;
            img.alt = item.originalName;
            content.append(img);
        }
        viewer.append(head, content);
        document.body.append(viewer);
    }

    // ---------- 패널 ----------
    function sizeText(bytes) {
        return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + "MB" : Math.max(1, Math.round(bytes / 1024)) + "KB";
    }

    function dateText(iso) {
        const d = new Date(iso);
        return Number.isNaN(d.getTime()) ? "" : `${d.getMonth() + 1}/${d.getDate()}`;
    }

    function currentTab() {
        return TABS.find(tab => tab.kind === state.kind);
    }

    async function refresh() {
        try {
            state.items = await listFiles(state.kind);
        } catch (error) {
            toast(error.message || "파일 목록을 불러오지 못했어요.", "error");
        }
        if (!panel.hidden) render();
    }

    async function run(task, successMessage) {
        if (state.busy) return;
        state.busy = true;
        render();
        try {
            await task();
            if (successMessage) toast(successMessage, "success");
            state.items = await listFiles(state.kind);
        } catch (error) {
            toast(error.message || "요청에 실패했어요.", "error");
        } finally {
            state.busy = false;
            render();
        }
    }

    function render() {
        panel.querySelectorAll(".friend-tab").forEach(tab => {
            const active = tab.dataset.kind === state.kind;
            tab.classList.toggle("is-active", active);
            tab.setAttribute("aria-selected", String(active));
        });
        const tab = currentTab();
        body.replaceChildren();

        const input = el("input");
        input.type = "file";
        input.accept = tab.accept;
        input.hidden = true;
        input.addEventListener("change", () => {
            const file = input.files?.[0];
            if (file) run(() => uploadFile(file, state.kind), "올렸어요!");
        });
        const upload = el("div", "file-upload");
        upload.append(
            button(state.busy ? "올리는 중..." : "+ 올리기", "friend-btn friend-primary", () => input.click(), state.busy),
            el("span", "friend-login",
                (state.kind === "MATERIAL" ? "PDF, 이미지" : "이미지") + " · 10MB까지 · 나만 볼 수 있어요"),
            input);
        body.append(upload);

        if (!state.items.length) {
            const empty = el("p", "friend-empty");
            empty.style.whiteSpace = "pre-line";
            empty.textContent = tab.empty;
            body.append(empty);
            return;
        }
        const list = el("div", "friend-list");
        state.items.forEach(item => {
            const row = el("div", "friend-person");
            const info = el("div", "friend-person-info file-info");
            info.append(
                el("strong", "friend-name", item.originalName),
                el("span", "friend-login",
                    `${item.contentType === "application/pdf" ? "PDF" : "이미지"} · ${sizeText(item.sizeBytes)} · ${dateText(item.createdAt)}`));
            const actions = el("div", "friend-actions");
            actions.append(
                button("보기", "friend-btn", () => openViewer(item)),
                button("삭제", "friend-btn friend-btn-danger", async () => {
                    const ok = await FG.confirmAction?.({
                        message: `"${item.originalName}" 파일을 삭제할까요?`,
                        confirmText: "삭제", cancelText: "취소"
                    });
                    if (ok) run(() => request("/" + item.fileId, { method: "DELETE" }), "삭제했어요.");
                }));
            row.append(info, actions);
            list.append(row);
        });
        body.append(list);
    }

    function openPanel() {
        // 친구 패널과 겹치지 않게 친구 패널은 닫는다.
        document.querySelector(".friend-dock:not(.file-dock) .friend-close")?.click();
        panel.hidden = false;
        openBtn.setAttribute("aria-expanded", "true");
        render();
        refresh();
    }

    function closePanel() {
        closeViewer();
        panel.hidden = true;
        openBtn.setAttribute("aria-expanded", "false");
    }

    function build() {
        dock = el("div", "friend-dock file-dock");
        dock.hidden = true;

        openBtn = el("button", "friend-open-btn");
        openBtn.type = "button";
        openBtn.setAttribute("aria-haspopup", "dialog");
        openBtn.setAttribute("aria-expanded", "false");
        openBtn.append(el("span", "friend-open-icon", "📂"), el("span", "friend-open-label", "자료"));
        openBtn.addEventListener("click", () => (panel.hidden ? openPanel() : closePanel()));

        panel = el("section", "friend-panel file-panel");
        panel.hidden = true;
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-label", "자료함");

        const titlebar = el("div", "friend-titlebar");
        titlebar.append(el("span", "friend-title", "FILES.EXE"), button("×", "friend-close", closePanel));
        titlebar.lastChild.setAttribute("aria-label", "닫기");

        const tabs = el("div", "friend-tabs");
        tabs.setAttribute("role", "tablist");
        TABS.forEach(({ kind, label }) => {
            const tab = button(label, "friend-tab", () => {
                state.kind = kind;
                state.items = [];
                render();
                refresh();
            });
            tab.dataset.kind = kind;
            tab.setAttribute("role", "tab");
            tabs.append(tab);
        });

        body = el("div", "friend-body");
        panel.append(titlebar, tabs, body);
        dock.append(panel, openBtn);
        document.body.append(dock);
    }

    // 로그인했고 하단 메뉴가 보일 때만 자료 버튼을 보여 준다.
    function syncVisibility() {
        const nav = document.querySelector(".top-menu");
        const show = loggedIn() && !!nav && !nav.hidden;
        if (dock.hidden === !show) return;
        dock.hidden = !show;
        if (!show) {
            closePanel();
            state.items = [];
        }
    }

    // 홈의 완료한 목표 옆 "인증" 버튼에서 부른다: 사진을 골라 그 일정의 인증 사진으로 올린다.
    function uploadProof(scheduleId) {
        const input = el("input");
        input.type = "file";
        input.accept = TABS[1].accept;
        input.addEventListener("change", async () => {
            const file = input.files?.[0];
            if (!file) return;
            try {
                await uploadFile(file, "PROOF", scheduleId);
                toast("인증 사진을 올렸어요! 자료함의 인증 탭에서 볼 수 있어요.", "success");
                if (panel && !panel.hidden && state.kind === "PROOF") refresh();
            } catch (error) {
                toast(error.message || "인증 사진을 올리지 못했어요.", "error");
            }
        });
        input.click();
    }

    function init() {
        // 왼쪽 위 "자료" 버튼과 패널은 쓰지 않는다(자료는 목표 저장 화면에서 올리고, 공부 시작 때 연다).
        // 아래 코드는 이후에 자료/인증 사진 관리 화면을 다시 만들 때 쓸 수 있도록 남겨 둔다.
        if (!SHOW_DOCK) return;
        build();
        const nav = document.querySelector(".top-menu");
        if (nav) {
            new MutationObserver(syncVisibility).observe(nav, { attributes: true, attributeFilter: ["hidden"] });
        }
        setInterval(syncVisibility, 2000);
        document.addEventListener("keydown", event => {
            if (event.key !== "Escape") return;
            if (viewer) closeViewer();
            else if (!panel.hidden) closePanel();
        });
        syncVisibility();
    }

    // 목표 저장 화면에서 부른다: 고른 자료를 그 목표의 학습 자료로 올린다.
    async function uploadMaterial(file, goalId) {
        const result = await uploadFile(file, "MATERIAL", null, goalId);
        toast("학습 자료를 올렸어요! 공부를 시작하면 옆 화면에서 볼 수 있어요.", "success");
        return result;
    }

    window.FocusGrowFiles = { uploadProof, uploadMaterial, listFiles, request };
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
