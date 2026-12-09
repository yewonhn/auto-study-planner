// ========================================
// FocusGrow 친구
// 하단 메뉴 위쪽 오른쪽에 작은 "친구" 버튼을 띄우고, 누르면 패널이 열린다.
//  - 친구: 내 친구 목록, 친구의 목표 보기(같이하자), 끊기
//  - 요청: 받은 요청(수락/거절), 보낸 요청(취소)
//  - 추가: 아이디로 검색해서 친구 요청 보내기
// 로그인했고 하단 메뉴가 보이는 화면에서만 버튼이 보인다.
// ========================================
(function () {
    const FG = window.FocusGrow;
    if (!FG || window.focusGrowFriendsLoaded) return;
    window.focusGrowFriendsLoaded = true;

    const GRADE_LABEL = { BABY: "아기", CHILD: "어린이", ADULT: "성인" };
    const RELATION_LABEL = {
        FRIEND: "이미 친구예요",
        REQUEST_SENT: "요청을 보냈어요",
        REQUEST_RECEIVED: "상대가 나에게 요청했어요"
    };

    const state = {
        tab: "friends",
        friends: [],
        received: [],
        sent: [],
        result: null,
        view: null, // 친구의 목표 보기 화면: { friend, goals }
        joining: null, // 일수를 고르는 중인 목표: { goalId, days }
        busy: false
    };
    let dock, openBtn, badge, panel, body, pollTimer;

    // ---------- 작은 DOM 도우미 (사용자 글은 항상 textContent로 넣는다) ----------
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

    async function api(path, options) {
        return FG.apiRequest("/friends" + path, options);
    }

    function loggedIn() {
        return !!FG.getAccessToken?.();
    }

    // ---------- 데이터 ----------
    async function loadAll() {
        const [friends, received, sent] = await Promise.all([
            api(""), api("/requests/received"), api("/requests/sent")
        ]);
        state.friends = friends?.items || [];
        state.received = received?.items || [];
        state.sent = sent?.items || [];
        updateBadge();
    }

    function updateBadge() {
        const count = state.received.length;
        badge.textContent = String(count);
        badge.hidden = count === 0;
    }

    async function refresh() {
        try {
            await loadAll();
        } catch (error) {
            toast(error?.message || "친구 정보를 불러오지 못했어요.", "error");
        }
        if (!panel.hidden) render();
    }

    async function run(action, successMessage) {
        if (state.busy) return;
        state.busy = true;
        try {
            await action();
            if (successMessage) toast(successMessage);
            await loadAll();
        } catch (error) {
            toast(error?.message || "요청에 실패했어요.", "error");
        } finally {
            state.busy = false;
            render();
        }
    }

    // ---------- 화면 ----------
    function person(item) {
        const row = el("div", "friend-person");
        const info = el("div", "friend-person-info");
        const name = el("strong", "friend-name", item.characterNickname || "익명");
        const grade = el("span", "friend-grade", GRADE_LABEL[item.grade] || "");
        const id = el("span", "friend-login", "@" + item.loginId);
        info.append(name, grade, id);
        row.append(info);
        return row;
    }

    function emptyText(message) {
        return el("p", "friend-empty", message);
    }

    function renderFriends() {
        const wrap = el("div", "friend-list");
        if (!state.friends.length) {
            wrap.append(emptyText("아직 친구가 없어요. '추가' 탭에서 아이디로 친구를 찾아보세요."));
            return wrap;
        }
        state.friends.forEach(item => {
            const row = person(item);
            const actions = el("div", "friend-actions");
            actions.append(
                button("목표", "friend-btn", () => openGoals(item)),
                button("끊기", "friend-btn friend-btn-danger", async () => {
                    const ok = await FG.confirmAction?.({
                        message: `${item.characterNickname || item.loginId}님과 친구를 끊을까요?`,
                        confirmText: "끊기", cancelText: "취소"
                    });
                    if (ok) run(() => api("/" + item.friendshipId, { method: "DELETE" }), "친구를 끊었어요.");
                }));
            row.append(actions);
            wrap.append(row);
        });
        return wrap;
    }

    // ---------- 같이하자: 친구의 목표 보기 ----------
    function shortDate(value) {
        const [, month, day] = String(value || "").split("-");
        return month && day ? `${Number(month)}/${Number(day)}` : "";
    }

    async function openGoals(friend) {
        if (state.busy) return;
        state.busy = true;
        try {
            const result = await api(`/${friend.friendshipId}/goals`);
            state.view = { friend, goals: result?.items || [] };
        } catch (error) {
            toast(error?.message || "친구의 목표를 불러오지 못했어요.", "error");
        } finally {
            state.busy = false;
            render();
        }
    }

    const MAX_DAYS = 365;

    // "같이하자"를 누르면 그 목표 아래에 일수를 고르는 칸이 열린다(분량은 그대로, 일수만 조절).
    function startJoin(goal) {
        state.joining = state.joining?.goalId === goal.goalId
            ? null
            : { goalId: goal.goalId, days: Math.max(1, goal.remainingDays || 1) };
        render();
    }

    async function joinGoal(friend, goal, days) {
        run(async () => {
            await api(`/${friend.friendshipId}/goals/${goal.goalId}/join`, {
                method: "POST",
                body: { days }
            });
            state.joining = null;
            // 목표 설정/홈 화면이 새 목표를 바로 보여 주도록 목록을 새로 불러온다.
            await window.FocusGrowGoalManager?.refreshServer?.();
            window.dispatchEvent(new Event("focusgrow:plans-changed"));
        }, "내 목표에 추가했어요! 목표 설정에서 확인해 보세요.");
    }

    function joinPicker(friend, goal) {
        const box = el("div", "friend-join");
        const sel = state.joining;
        box.append(el("p", "friend-join-hint",
            `분량 ${goal.totalAmount - goal.completedAmount}${goal.unit}은 그대로예요. 며칠 동안 할지만 정해 주세요.`));
        const row = el("div", "friend-join-row");
        const input = el("input", "friend-join-days");
        input.type = "number";
        input.min = "1";
        input.max = String(MAX_DAYS);
        input.value = String(sel.days);
        const setDays = value => {
            const n = Math.min(MAX_DAYS, Math.max(1, Math.floor(Number(value)) || 1));
            sel.days = n;
            input.value = String(n);
        };
        input.addEventListener("change", () => setDays(input.value));
        row.append(
            button("−", "friend-btn friend-step", () => setDays(sel.days - 1)),
            input,
            button("+", "friend-btn friend-step", () => setDays(sel.days + 1)),
            el("span", "friend-join-unit", "일"));
        const actions = el("div", "friend-join-row");
        actions.append(
            button("가져오기", "friend-btn friend-primary", () => { setDays(input.value); joinGoal(friend, goal, sel.days); }),
            button("취소", "friend-btn", () => { state.joining = null; render(); }));
        box.append(row, actions);
        return box;
    }

    function renderGoals() {
        const { friend, goals } = state.view;
        const wrap = el("div", "friend-list");
        wrap.append(button("← 친구 목록", "friend-btn friend-back", () => { state.view = null; state.joining = null; render(); }));
        wrap.append(el("h4", "friend-subtitle", `${friend.characterNickname || friend.loginId}님의 목표`));
        if (!goals.length) {
            wrap.append(emptyText("진행 중인 목표가 없어요."));
            return wrap;
        }
        goals.forEach(goal => {
            const card = el("div", "friend-goal-card");
            const row = el("div", "friend-person");
            const info = el("div", "friend-person-info friend-goal-info");
            info.append(
                el("strong", "friend-name", goal.title),
                el("span", "friend-login",
                    `${shortDate(goal.startDate)} ~ ${shortDate(goal.endDate)} · 총 ${goal.totalDays}일`),
                el("span", "friend-login",
                    `분량 ${goal.totalAmount}${goal.unit} · ${goal.completedAmount}${goal.unit} 완료 (${goal.progress}%)`));
            row.append(info, button("같이하자", "friend-btn", () => startJoin(goal)));
            card.append(row);
            if (state.joining?.goalId === goal.goalId) card.append(joinPicker(friend, goal));
            wrap.append(card);
        });
        return wrap;
    }

    function renderRequests() {
        const wrap = el("div", "friend-list");
        wrap.append(el("h4", "friend-subtitle", "받은 요청"));
        if (!state.received.length) wrap.append(emptyText("받은 요청이 없어요."));
        state.received.forEach(item => {
            const row = person(item);
            const actions = el("div", "friend-actions");
            actions.append(
                button("수락", "friend-btn", () =>
                    run(() => api(`/requests/${item.friendshipId}/accept`, { method: "POST" }), "친구가 되었어요!")),
                button("거절", "friend-btn friend-btn-danger", () =>
                    run(() => api("/" + item.friendshipId, { method: "DELETE" }), "요청을 거절했어요."))
            );
            row.append(actions);
            wrap.append(row);
        });

        wrap.append(el("h4", "friend-subtitle", "보낸 요청"));
        if (!state.sent.length) wrap.append(emptyText("보낸 요청이 없어요."));
        state.sent.forEach(item => {
            const row = person(item);
            row.append(button("취소", "friend-btn friend-btn-danger", () =>
                run(() => api("/" + item.friendshipId, { method: "DELETE" }), "요청을 취소했어요.")));
            wrap.append(row);
        });
        return wrap;
    }

    function renderAdd() {
        const wrap = el("div", "friend-add");
        const form = el("form", "friend-search");
        const input = el("input", "friend-input");
        input.type = "text";
        input.maxLength = 20;
        input.placeholder = "친구의 아이디";
        input.setAttribute("aria-label", "친구의 아이디");
        input.autocomplete = "off";
        input.value = state.searchText || "";
        input.addEventListener("input", () => { state.searchText = input.value; });
        const submit = el("button", "friend-btn", "검색");
        submit.type = "submit";
        form.append(input, submit);
        form.addEventListener("submit", async event => {
            event.preventDefault();
            const loginId = input.value.trim();
            if (!loginId) {
                toast("친구의 아이디를 입력해 주세요.", "error");
                return;
            }
            try {
                state.result = await api("/search?loginId=" + encodeURIComponent(loginId));
            } catch (error) {
                state.result = null;
                toast(error?.message || "검색에 실패했어요.", "error");
            }
            render();
        });
        wrap.append(form);

        const r = state.result;
        if (r) {
            const row = person(r);
            if (r.relation === "NONE") {
                row.append(button("친구 요청", "friend-btn", () =>
                    run(async () => {
                        const result = await api("/requests", { method: "POST", body: { loginId: r.loginId } });
                        state.result = { ...r, relation: result.status === "ACCEPTED" ? "FRIEND" : "REQUEST_SENT",
                            friendshipId: result.friendshipId };
                    }, "친구 요청을 보냈어요.")));
            } else if (r.relation === "REQUEST_RECEIVED") {
                row.append(button("수락", "friend-btn", () =>
                    run(async () => {
                        await api(`/requests/${r.friendshipId}/accept`, { method: "POST" });
                        state.result = { ...r, relation: "FRIEND" };
                    }, "친구가 되었어요!")));
            } else {
                row.append(el("span", "friend-relation", RELATION_LABEL[r.relation] || ""));
            }
            wrap.append(row);
        }
        return wrap;
    }

    function render() {
        if (!panel) return;
        panel.querySelectorAll(".friend-tab").forEach(tab => {
            const active = tab.dataset.tab === state.tab;
            tab.classList.toggle("is-active", active);
            tab.setAttribute("aria-selected", String(active));
            if (tab.dataset.tab === "requests") {
                tab.textContent = state.received.length ? `요청 (${state.received.length})` : "요청";
            }
        });
        body.replaceChildren(
            state.tab === "friends" ? (state.view ? renderGoals() : renderFriends())
                : state.tab === "requests" ? renderRequests()
                    : renderAdd());
    }

    // ---------- 열기/닫기 ----------
    function openPanel() {
        // 자료함 패널과 겹치지 않게 자료함은 닫는다.
        document.querySelector(".file-dock .friend-close")?.click();
        panel.hidden = false;
        openBtn.setAttribute("aria-expanded", "true");
        render();
        refresh();
    }

    function closePanel() {
        state.view = null;
        panel.hidden = true;
        openBtn.setAttribute("aria-expanded", "false");
    }

    function build() {
        dock = el("div", "friend-dock");
        dock.hidden = true;

        openBtn = el("button", "friend-open-btn");
        openBtn.type = "button";
        openBtn.setAttribute("aria-haspopup", "dialog");
        openBtn.setAttribute("aria-expanded", "false");
        openBtn.append(el("span", "friend-open-icon", "👥"), el("span", "friend-open-label", "친구"));
        badge = el("span", "friend-badge", "0");
        badge.hidden = true;
        openBtn.append(badge);
        openBtn.addEventListener("click", () => (panel.hidden ? openPanel() : closePanel()));

        panel = el("section", "friend-panel");
        panel.hidden = true;
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-label", "친구");

        const titlebar = el("div", "friend-titlebar");
        titlebar.append(el("span", "friend-title", "FRIENDS.EXE"),
            button("×", "friend-close", closePanel));
        titlebar.lastChild.setAttribute("aria-label", "닫기");

        const tabs = el("div", "friend-tabs");
        tabs.setAttribute("role", "tablist");
        [["friends", "친구"], ["requests", "요청"], ["add", "추가"]].forEach(([key, label]) => {
            const tab = button(label, "friend-tab", () => { state.tab = key; state.view = null; render(); });
            tab.dataset.tab = key;
            tab.setAttribute("role", "tab");
            tabs.append(tab);
        });

        body = el("div", "friend-body");
        panel.append(titlebar, tabs, body);
        dock.append(panel, openBtn);
        document.body.append(dock);
    }

    // 로그인했고 하단 메뉴가 보일 때만 친구 버튼을 보여 준다.
    function syncVisibility() {
        const nav = document.querySelector(".top-menu");
        const show = loggedIn() && !!nav && !nav.hidden;
        if (dock.hidden === !show) return;
        dock.hidden = !show;
        if (show) {
            refresh();
            pollTimer = pollTimer || setInterval(() => { if (!dock.hidden) refresh(); }, 60000);
        } else {
            closePanel();
            Object.assign(state, { friends: [], received: [], sent: [], result: null, view: null, searchText: "" });
            updateBadge();
        }
    }

    function init() {
        build();
        const nav = document.querySelector(".top-menu");
        if (nav) {
            new MutationObserver(syncVisibility).observe(nav, { attributes: true, attributeFilter: ["hidden"] });
        }
        // 로그인/로그아웃은 하단 메뉴 표시와 함께 일어나지만, 만약을 위해 가끔 한 번 더 확인한다.
        setInterval(syncVisibility, 2000);
        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && !panel.hidden) closePanel();
        });
        syncVisibility();
    }

    FG.initFriends = init;
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
