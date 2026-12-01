/* FocusGrow API 연결. 타이머와 픽셀 공부방 상태는 기존 화면 코드가 관리한다. */
const FocusGrowPlanning = (() => {
    const liveServer = ["5500", "5501"].includes(location.port) || location.protocol === "file:";
    const apiBase = liveServer ? "http://localhost:8081/api" : "/api";
    const tokenKey = "focusGrowApiToken";
    const byId = id => document.getElementById(id);
    let user = null;
    let token = null;
    let selectedGoal = null;
    let editingGoalId = null;
    let listRequest = 0;
    let detailRequest = 0;
    let previewRequest = 0;
    let character = null;

    async function refreshCharacter(notify = false) {
        const owner = user;
        if (!owner) return;
        const result = await request("/character");
        if (owner !== user) return;
        character = result;
        updateExperience(notify);
    }

    async function request(path, { method = "GET", body, publicApi = false } = {}) {
        const headers = {};
        if (!publicApi) {
            if (!token) throw new Error("먼저 로그인해 주세요.");
            headers["Authorization"] = "Bearer " + token;
        }
        if (body !== undefined) headers["Content-Type"] = "application/json";

        let response;
        try {
            response = await fetch(apiBase + path, {
                method, headers, body: body === undefined ? undefined : JSON.stringify(body)
            });
        } catch {
            throw new Error("서버에 연결할 수 없습니다. FocusGrow 서버가 실행 중인지 확인해 주세요.");
        }
        const result = await response.json().catch(() => null);
        if (response.status === 401 && !publicApi) {
            // 토큰이 만료됐거나 올바르지 않다: 로그인 상태를 지우고 로그인 화면으로 보낸다.
            logout();
            showLoginPage();
            const expired = new Error(result?.message || "로그인이 필요합니다. 다시 로그인해 주세요.");
            expired.status = 401;
            throw expired;
        }
        if (!response.ok) {
            const error = new Error(result?.message || `요청 실패 (${response.status})`);
            error.status = response.status;
            throw error;
        }
        return result;
    }

    function showError(error) {
        showToast(error.message, "error");
    }

    function localDate() {
        return getLocalDateKey(new Date());
    }

    function resetForm() {
        editingGoalId = null;
        byId("goalForm").reset();
        byId("goalStart").value = localDate();
        byId("goalEnd").value = localDate();
        byId("goalUnit").value = "강";
        byId("goalSaveBtn").textContent = "학습 계획 저장";
        byId("goalCancelBtn").hidden = true;
        syncSubjectField();
        FocusGrowGoalCalendar.setPlan();
    }

    function syncSubjectField() {
        const required = user?.grade === "CHILD";
        byId("goalSubjectGroup").hidden = !required;
        byId("goalSubject").disabled = !required;
        byId("goalSubject").required = required;
    }

    function selectValue(id, value) {
        const field = byId(id);
        if (value && ![...field.options].some(option => option.value === value)) {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = value;
            field.append(option);
        }
        field.value = value || "";
    }

    async function login(event) {
        event.preventDefault();
        const button = event.currentTarget.querySelector("button[type=submit]");
        if (button.disabled) return;
        button.disabled = true;
        try {
            const result = await request("/auth/login", {
                method: "POST", publicApi: true,
                body: { loginId: byId("loginId").value.trim(), password: byId("loginPassword").value }
            });
            token = result.accessToken;
            user = result.user;
            sessionStorage.setItem(tokenKey, token);
            restoreUserState();
            byId("loginPassword").value = "";
            if (result.diagnosisRequired) {
                // 집중력 Test를 아직 하지 않은 계정은 Test 화면부터 시작한다.
                showAssessmentPage();
                return;
            }
            showMainPage();
            await refresh();
        } catch (error) {
            showError(error);
        } finally {
            button.disabled = false;
        }
    }

    async function signup(event) {
        event.preventDefault();
        const form = event.currentTarget;
        const password = byId("signupPassword").value;
        if (password.length < 8 || password.length > 30 || password !== byId("signupPasswordConfirm").value) {
            showError(new Error("8~30자의 비밀번호를 입력하고 확인란과 일치시켜 주세요."));
            return;
        }
        const button = form.querySelector("button[type=submit]");
        if (button.disabled) return;
        button.disabled = true;
        try {
            const loginId = byId("signupId").value.trim();
            if (!/^(?=.*[A-Za-z])(?=.*[0-9])[A-Za-z0-9]{4,20}$/.test(loginId)) {
                showError(new Error("아이디는 영문과 숫자를 모두 포함한 4~20자여야 합니다."));
                return;
            }
            const result = await request("/auth/signup", {
                method: "POST", publicApi: true,
                body: { loginId, password }
            });
            form.reset();
            // 가입하면 바로 로그인된 상태로 집중력 Test 화면으로 이동한다.
            token = result.accessToken;
            user = { userId: result.userId, loginId: result.loginId };
            sessionStorage.setItem(tokenKey, token);
            restoreUserState();
            showAssessmentPage();
        } catch (error) {
            showError(error);
        } finally {
            button.disabled = false;
        }
    }

    function action(label, handler) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.addEventListener("click", async () => {
            button.disabled = true;
            try {
                await handler();
            } catch (error) {
                showError(error);
            } finally {
                button.disabled = false;
            }
        });
        return button;
    }

    function renderGoals(goals) {
        const list = byId("goalList");
        list.replaceChildren();
        byId("savedPlanCount").textContent = `총 ${goals.length}개`;
        if (goals.length === 0) list.textContent = "등록된 학습 계획이 없어요.";
        for (const goal of goals) {
            const row = document.createElement("div");
            row.className = "saved-plan-card";
            const title = document.createElement("h4");
            title.className = "saved-plan-title";
            title.textContent = goal.title;
            const dates = document.createElement("p");
            dates.className = "saved-plan-date";
            dates.textContent = `${goal.startDate} ~ ${goal.endDate}`;
            const progress = document.createElement("p");
            progress.className = "saved-plan-row";
            progress.textContent = `전체 ${goal.totalAmount}${goal.unit} · 제외 ${goal.excludedDayCount}일 · ${goal.progress}% 완료`;
            const bar = document.createElement("div");
            bar.className = "saved-plan-progress";
            const fill = document.createElement("div");
            fill.className = "saved-plan-progress-fill";
            fill.style.width = `${goal.progress}%`;
            bar.append(fill);
            const actions = document.createElement("div");
            actions.className = "saved-plan-actions";
            actions.append(
                action("일정 보기", () => openGoal(goal.goalId)),
                action("수정", () => editGoal(goal.goalId)),
                action("삭제", () => deleteGoal(goal)));
            row.append(title, dates, progress, bar, actions);
            list.append(row);
        }
    }

    async function refresh() {
        if (!user) return;
        const call = ++listRequest;
        const [goals, today, summary] = await Promise.all([
            request("/goals"), request("/schedules/today"), request("/records")
        ]);
        if (call !== listRequest) return;
        tasks = today.schedules;
        studySummary = summary;
        renderStudyRecords();
        document.getElementById("todayStudyTime").textContent = formatStudyDuration(getStudySeconds(localDate()));
        completedScheduleCount = summary.records.reduce((sum, day) => sum + day.completedCount, 0);
        renderTasks();
        renderGoals(goals);
        await refreshCharacter();
    }

    function renderSchedule(container, schedules, unit) {
        container.replaceChildren();
        if (!schedules.length) {
            container.textContent = "배정된 일정이 없습니다.";
            return;
        }
        const list = document.createElement("ul");
        for (const schedule of schedules) {
            const item = document.createElement("li");
            const completion = schedule.completed ? " · 완료" : "";
            item.textContent = `${schedule.date} · ${schedule.amount} ${unit}${completion}`;
            list.append(item);
        }
        container.append(list);
    }

    async function openGoal(id) {
        const call = ++detailRequest;
        const [goal, saved] = await Promise.all([
            request(`/goals/${id}`), request(`/schedules/goal/${id}`)
        ]);
        if (call !== detailRequest) return;
        selectedGoal = goal;
        previewRequest++;
        byId("goalScheduleTitle").textContent = goal.title + " · 저장된 일정";
        byId("goalSchedulePanel").hidden = false;
        byId("schedulePreviewList").replaceChildren();
        byId("schedulePreviewBtn").disabled = goal.status !== "IN_PROGRESS";
        // 이전 버전에서 생성된 목표에는 일정이 없을 수 있다.
        byId("scheduleReplanBtn").hidden = saved.length > 0 || goal.status !== "IN_PROGRESS";
        renderSchedule(byId("savedScheduleList"), saved, goal.unit);
    }

    async function editGoal(id) {
        const call = ++detailRequest;
        const goal = await request(`/goals/${id}`);
        if (call !== detailRequest) return;
        editingGoalId = id;
        byId("goalName").value = goal.title;
        byId("goalStart").value = goal.startDate;
        byId("goalEnd").value = goal.endDate;
        byId("goalAmount").value = goal.totalAmount;
        selectValue("goalUnit", goal.unit);
        selectValue("goalSubject", goal.subjectId);
        FocusGrowGoalCalendar.setPlan(goal.excludedDates, true);
        FocusGrowGoalCalendar.selectTab(false);
        byId("goalSaveBtn").textContent = "변경 저장";
        byId("goalCancelBtn").hidden = false;
        byId("goalName").focus();
    }

    async function saveGoal(event) {
        event.preventDefault();
        const button = byId("goalSaveBtn");
        if (button.disabled) return;
        const body = {
            title: byId("goalName").value.trim(),
            startDate: byId("goalStart").value,
            endDate: byId("goalEnd").value,
            totalAmount: Number(byId("goalAmount").value),
            unit: byId("goalUnit").value.trim(),
            excludedDates: FocusGrowGoalCalendar.excludedDates()
        };
        if (user?.grade === "CHILD") body.subjectId = byId("goalSubject").value;
        const id = editingGoalId;
        button.disabled = true;
        try {
            const result = await request(id ? `/goals/${id}` : "/goals", {
                method: id ? "PATCH" : "POST", body
            });
            resetForm();
            FocusGrowGoalCalendar.selectTab(true);
            showToast("학습 계획이 저장됐어요.");
            try {
                await Promise.all([refresh(), openGoal(result.goalId)]);
            } catch (error) {
                showError(new Error("목표는 저장됐습니다. 목록을 다시 불러와 주세요. " + error.message));
            }
        } catch (error) {
            showError(error);
        } finally {
            button.disabled = false;
        }
    }

    async function deleteGoal(goal) {
        if (!confirm(`"${goal.title}" 목표와 연결된 일정·기록을 삭제하시겠습니까?`)) return;
        await request(`/goals/${goal.goalId}`, { method: "DELETE" });
        detailRequest++;
        previewRequest++;
        if (editingGoalId === goal.goalId) resetForm();
        if (selectedGoal?.goalId === goal.goalId) {
            selectedGoal = null;
            byId("goalSchedulePanel").hidden = true;
        }
        await refresh();
    }

    async function preview() {
        const goal = selectedGoal;
        if (!goal) return;
        const call = ++previewRequest;
        const result = await request(`/schedules/preview/${goal.goalId}`, { method: "POST" });
        if (call !== previewRequest) return;
        const list = byId("schedulePreviewList");
        renderSchedule(list, result.plan.schedules, result.unit);
        const heading = document.createElement("p");
        heading.textContent = `미리보기 · 남은 분량 ${result.plan.remainingAmount} ${result.unit} · 저장되지 않음`;
        list.prepend(heading);
    }

    async function replan() {
        const goal = selectedGoal;
        if (!goal || !confirm("오늘부터 마감일까지 남은 분량을 배정하시겠습니까?")) return;
        await request(`/schedules/replan/${goal.goalId}`, { method: "POST" });
        await Promise.all([refresh(), openGoal(goal.goalId)]);
    }

    async function complete(id) {
        const currentUser = user;
        const result = await FocusGrowTimer.complete(id, async body => {
            try {
                return await request(`/schedules/${id}/complete`, { method: "PATCH", body });
            } catch (error) {
                if (error.status === 409) {
                    const latest = await request("/schedules/today");
                    const saved = latest.schedules.find(schedule => schedule.scheduleId === id);
                    if (saved?.completed) return saved;
                }
                throw error;
            }
        });
        if (user !== currentUser) return;
        const current = tasks.find(schedule => schedule.scheduleId === id);
        if (current && !current.completed) {
            current.completed = result.completed;
            if (result.completed) completedScheduleCount++;
            renderTasks(true);
        }
        try {
            await refresh();
            if (selectedGoal) await openGoal(selectedGoal.goalId);
        } catch (error) {
            showError(new Error("일정은 완료됐습니다. 목록을 다시 불러와 주세요. " + error.message));
        }
    }

    function logout() {
        FocusGrowAdultGoals.reset();
        FocusGrowTimer.resetUser();
        user = null;
        character = null;
        studySummary = { totalStudyTime: 0, completedGoals: 0, records: [] };
        sessionStorage.removeItem(tokenKey);
        token = null;
        listRequest++;
        detailRequest++;
        previewRequest++;
        selectedGoal = null;
        tasks = [];
        completedScheduleCount = 0;
        FocusGrowTimer.refreshOptions();
        byId("goalList").replaceChildren();
        byId("savedPlanCount").textContent = "총 0개";
        byId("goalSchedulePanel").hidden = true;
        resetForm();
    }

    async function initialize() {
        FocusGrowGoalCalendar.initialize();
        resetForm();
        byId("goalForm").addEventListener("submit", saveGoal);
        byId("goalCancelBtn").addEventListener("click", resetForm);
        byId("planningRefreshBtn").addEventListener("click", () => refresh().catch(showError));
        byId("schedulePreviewBtn").addEventListener("click", () => preview().catch(showError));
        byId("scheduleReplanBtn").addEventListener("click", () => replan().catch(showError));

        token = sessionStorage.getItem(tokenKey);
        if (!token) return;
        try {
            user = await request("/users/me");
            restoreUserState();
            if (user.diagnosisRequired) {
                showAssessmentPage();
                return;
            }
            showMainPage();
            await refresh();
        } catch (error) {
            logout();
            showLoginPage();
            showError(error);
        }
    }

    function restoreUserState() {
        syncSubjectField();
        const key = `focusGrowStudyExp-${user.userId}`;
        const ownerKey = "focusGrowLegacyExpOwner";
        if (localStorage.getItem(key) === null && localStorage.getItem(ownerKey) === null) {
            const legacy = localStorage.getItem("focusGrowStudyExp");
            if (legacy !== null) {
                localStorage.setItem(key, legacy);
                localStorage.setItem(ownerKey, String(user.userId));
            }
        }
        FocusGrowTimer.resetUser();
    }

    // 집중력 Test 제출(가입 직후 1회). 등급은 서버가 계산해서 돌려준다.
    async function submitDiagnosis(answers, characterNickname) {
        const result = await request("/users/me/diagnosis", {
            method: "POST", body: { answers, characterNickname }
        });
        user = { ...user, grade: result.grade, characterNickname: result.characterNickname, diagnosisRequired: false };
        syncSubjectField();
        return result;
    }

    return {
        userId: () => user?.userId, initialize, login, signup, logout, complete, showError, refresh, submitDiagnosis,
        openAdultGoals: () => FocusGrowAdultGoals.open({ request, refresh, showError, userId: user?.userId }),
        nickname: () => user?.characterNickname || "FocusGrow 사용자",
        grade: () => user?.grade || null,
        character: () => character,
        refreshCharacter,
        studySessionRequest: (action, body) => request(`/study-sessions/${action}`, { method: "POST", body }),
        characterNickname: () => user?.characterNickname || ""
    };
})();
