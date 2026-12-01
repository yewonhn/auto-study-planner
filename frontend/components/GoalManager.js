
// ========================================
// FocusGrow 계급별 React 학습 계획 관리
// 로컬 UI 테스트용
// ========================================

(function () {

    const h = React.createElement;

    const { useState, useEffect } = React;

    const FG = () => window.FocusGrow;
    let plans = [], owner = null, generation = 0;
    const account = () => FG()?.state?.isLoggedIn ? FG().getAccessToken?.() || null : null;
    const notify = () => window.dispatchEvent(new Event("focusgrow:plans-changed"));
    const labels = {english:"영어",math:"수학",korean:"국어",history:"한국사",science:"과학",programming:"코딩",major:"전공",other:"기타"};
    const hash = async text => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text.trim().normalize("NFKC").toLowerCase()))), b=>b.toString(16).padStart(2,"0")).join("");
    function dateKey(date) {

        const year = date.getFullYear();

        const month = String(
            date.getMonth() + 1
        ).padStart(2, "0");

        const day = String(
            date.getDate()
        ).padStart(2, "0");

        return `${year}-${month}-${day}`;

    }


    function getPlans() { return owner && owner === account() ? plans : []; }
    function savePlans() { throw new Error("서버 일정 변경은 API를 사용해야 합니다."); }
    async function refreshServer() {
        const token = account(), run = ++generation;
        if (owner !== token) { plans = []; owner = token; notify(); }
        if (!token || !FG().isValidGrade(FG().state.currentGrade)) return;
        const grade = FG().state.currentGrade;
        try {
            const list = await FG().goalApi.getAll();
            if (!Array.isArray(list)) throw new Error("목표 목록 응답 형식 오류");
            const result = await Promise.all(list.map(async row => {
                const [g, days] = await Promise.all([FG().goalApi.get(row.goalId), FG().goalApi.getSchedules(row.goalId)]);
                if (!Array.isArray(days)) throw new Error("일정 응답 형식 오류");
                const parts = String(g.title || row.title || "").split(" · ");
                const subject = parts.length > 1 ? parts.shift() : labels[g.subjectId] || "학습";
                return {id:g.goalId ?? row.goalId, grade, category:g.description || row.description || "학습", categoryId:g.categoryId || row.categoryId, startDate:g.startDate, endDate:g.endDate, excludedDates:g.excludedDates || [], goals:[{subject,name:parts.join(" · "),amount:g.totalAmount,unit:g.unit,dailyPlans:days.map(d=>({date:d.date,amount:d.amount,completed:Boolean(d.completed),scheduleId:d.scheduleId}))}]};
            }));
            if (run !== generation || token !== account()) return;
            // Group adult goals with matching category and period for display.
            const grouped = new Map();
            for (const p of result) {
                const k = grade === "ADULT" && p.categoryId ? JSON.stringify([p.categoryId,p.startDate,p.endDate,p.excludedDates]) : String(p.id);
                if (!grouped.has(k)) grouped.set(k,{...p,serverIds:[p.id]});
                else { const group=grouped.get(k); group.goals.push(...p.goals); group.serverIds.push(p.id); }
            }
            plans = [...grouped.values()]; notify();
        } catch(e) { if(run === generation && token === account()) { showToast("학습 계획 조회 실패: " + e.message,"error"); } }
    }
    async function persistPlan(plan, original) {
        if (!account()) throw new Error("로그인이 필요합니다.");
        if (plan.grade === "ADULT" && !plan.category) throw new Error("카테고리를 입력해 주세요.");
        if (original && (original.goals.length !== 1 || plan.goals.length !== 1)) throw new Error("복수 목표 수정은 아직 지원하지 않습니다.");
        const bodies = await Promise.all(plan.goals.map(async g => {
            const body = {title:`${g.subject} · ${g.name}`,startDate:plan.startDate,endDate:plan.endDate,totalAmount:g.amount,unit:g.unit,excludedDates:plan.excludedDates};
            if(plan.grade === "CHILD") body.subjectId=Object.keys(labels).find(k=>labels[k]===g.subject) || await hash(g.subject);
            if(plan.grade === "ADULT") Object.assign(body,{categoryId:await hash(plan.category),description:plan.category,subjectId:await hash(g.subject)});
            return body;
        }));
        if (original) await FG().goalApi.update(original.id,bodies[0]);
        else if(plan.grade === "ADULT") await FG().goalApi.createCategoryPlans(bodies);
        else await FG().goalApi.create(bodies[0]);
    }

    // 공부 기간에 포함되는 날짜 계산
    function getDates(start, end) {

        if (!start || !end || start > end) {

            return [];

        }

        const dates = [];

        const current = new Date(start + "T12:00:00");

        const last = new Date(end + "T12:00:00");

        while (current <= last) {

            dates.push(dateKey(current));

            current.setDate(current.getDate() + 1);

        }

        return dates;

    }


    // ========================================
    // 학습량 자동 배분
    // ========================================

    function distributeAmount(total, dates) {

        if (
            !Number.isSafeInteger(total) ||
            total <= 0 ||
            dates.length === 0
        ) {

            return [];

        }

        const base = Math.floor(total / dates.length);

        const remainder = total % dates.length;

        return dates.map((date, index) => ({

            date: date,

            amount: base + (index < remainder ? 1 : 0),

            completed: false

        })).filter(item => item.amount > 0);

    }


    // ========================================
    // 계급별 목표 등록 제한
    // ========================================

    function validatePlan(newPlan, savedPlans) {

        const normalize = value =>
            value.trim().normalize("NFKC").toLowerCase();

        for (const newGoal of newPlan.goals) {

            for (const newDay of newGoal.dailyPlans) {

                for (const savedPlan of savedPlans) {

                    // 같은 계급의 계획만 검사
                    if (savedPlan.grade !== newPlan.grade) {

                        continue;

                    }

                    for (const savedGoal of savedPlan.goals) {

                        const sameDate =
                            savedGoal.dailyPlans.some(day =>

                                day.date === newDay.date &&
                                day.amount > 0

                            );

                        if (!sameDate) {

                            continue;

                        }


                        // 아기: 하루 하나의 목표
                        if (newPlan.grade === "BABY") {

                            return (
                                newDay.date +
                                "에는 이미 학습 목표가 있어요."
                            );

                        }


                        // 어린이: 과목당 하루 하나의 목표
                        if (
                            newPlan.grade === "CHILD" &&
                            normalize(savedGoal.subject) ===
                            normalize(newGoal.subject)
                        ) {

                            return (
                                newDay.date + "에는 " +
                                newGoal.subject +
                                " 과목의 목표가 이미 있어요."
                            );

                        }

                    }

                }

            }

        }

        // 성인은 같은 과목의 복수 목표 허용
        return null;

    }


    // ========================================
    // React 목표 관리 컴포넌트
    // ========================================

    function GoalManager({ grade, prefix }) {

        const today = dateKey(new Date());

        const [startDate, setStartDate] = useState(today);

        const [endDate, setEndDate] = useState(today);

        const [excludedDates, setExcludedDates] =
            useState([]);

        const [goals, setGoals] = useState([]);

        const [category, setCategory] = useState("");

        const [savedPlans, setSavedPlans] =
            useState(getPlans);

        const [editingId, setEditingId] =
            useState(null);


        const find = name =>
            document.getElementById(prefix + name);

        const form = find("GoalForm");

        const allDates = getDates(startDate, endDate);

        const studyDates = allDates.filter(date =>

            !excludedDates.includes(date)

        );


        // ========================================
        // 기존 HTML 입력값 읽기
        // ========================================

        function readGoals() {

            // 성인: 여러 개의 학습 목표
            if (grade === "ADULT") {

                return Array.from(
                    form.querySelectorAll(".adult-goal-item")
                ).map(item => ({

                    subject: item.querySelector(
                        ".adult-goal-subject"
                    ).value.trim(),

                    name: item.querySelector(
                        ".adult-goal-name"
                    ).value.trim(),

                    amount: Number(
                        item.querySelector(
                            ".adult-goal-amount"
                        ).value
                    ),

                    unit: item.querySelector(
                        ".adult-goal-unit"
                    ).value

                }));

            }


            // 아기와 어린이: 단일 학습 목표
            return [{

                subject: find("Subject").value.trim(),

                name: find("GoalName").value.trim(),

                amount: Number(
                    find("GoalAmount").value
                ),

                unit: find("GoalUnit").value

            }];

        }


        // HTML 입력값을 React 상태로 연결
        function syncForm() {

            setStartDate(find("StartDate").value);

            setEndDate(find("EndDate").value);

            setGoals(readGoals());

            if (grade === "ADULT") {

                setCategory(
                    find("Category").value.trim()
                );

            }

        }


        // 날짜 제외 및 복구
        function toggleDate(date) {

            setExcludedDates(previous =>

                previous.includes(date)

                    ? previous.filter(
                        value => value !== date
                    )

                    : [...previous, date]

            );

        }


        // 공부 기간에서 벗어난 제외 날짜 정리
        useEffect(() => {

            setExcludedDates(previous =>

                previous.filter(date =>

                    date >= startDate &&
                    date <= endDate

                )

            );

        }, [startDate, endDate]);


        // ========================================
        // 성인 학습 목표 입력창 추가
        // ========================================

        function addAdultGoal() {

            const container = find("GoalItems");

            const original = container.querySelector(
                ".adult-goal-item"
            );

            const newItem = original.cloneNode(true);

            newItem.querySelectorAll("input")
                .forEach(input => {

                    input.value = "";

                });

            newItem.querySelectorAll("select")
                .forEach(select => {

                    select.selectedIndex = 0;

                });

            container.appendChild(newItem);

            updateRemoveButtons();

            syncForm();

        }


        function updateRemoveButtons() {

            if (grade !== "ADULT") return;

            const items = form.querySelectorAll(
                ".adult-goal-item"
            );

            items.forEach(item => {

                item.querySelector(
                    ".adult-remove-goal-btn"
                ).hidden = items.length <= 1;

            });

        }


        // ========================================
        // 최초 HTML 이벤트 연결
        // ========================================

        useEffect(() => {

            find("StartDate").value = today;

            find("EndDate").value = today;

            find("EndDate").min = today;


            function handleInput(event) {

                if (event.target === find("StartDate")) {

                    const start = find("StartDate").value;

                    find("EndDate").min = start;

                    if (find("EndDate").value < start) {

                        find("EndDate").value = start;

                    }

                }

                syncForm();

            }


            function handleClick(event) {

                if (
                    grade === "ADULT" &&
                    event.target.closest(
                        ".adult-remove-goal-btn"
                    )
                ) {

                    const items = form.querySelectorAll(
                        ".adult-goal-item"
                    );

                    if (items.length > 1) {

                        event.target.closest(
                            ".adult-goal-item"
                        ).remove();

                        updateRemoveButtons();

                        syncForm();

                    }

                }

            }


            function refreshPlans() {

                setSavedPlans(getPlans());

            }


            form.addEventListener("input", handleInput);

            form.addEventListener("change", handleInput);

            form.addEventListener("click", handleClick);


            if (grade === "ADULT") {

                find("AddGoalBtn").addEventListener(
                    "click",
                    addAdultGoal
                );

            }


            window.addEventListener(
                "focusgrow:plans-changed",
                refreshPlans
            );

            syncForm();


            return () => {

                form.removeEventListener(
                    "input", handleInput
                );

                form.removeEventListener(
                    "change", handleInput
                );

                form.removeEventListener(
                    "click", handleClick
                );

                if (grade === "ADULT") {

                    find("AddGoalBtn").removeEventListener(
                        "click", addAdultGoal
                    );

                }

                window.removeEventListener(
                    "focusgrow:plans-changed",
                    refreshPlans
                );

            };

        }, []);


        // ========================================
        // 날짜별 학습량 생성
        // ========================================

        const calculatedGoals = goals.map(goal => ({

            ...goal,

            dailyPlans: distributeAmount(
                goal.amount,
                studyDates
            )

        }));


        // 공부 기간 정보 화면 갱신
        useEffect(() => {

            find("TotalDays").textContent =
                allDates.length + "일";

            find("ExcludedDays").textContent =
                (allDates.length - studyDates.length) + "일";

            find("StudyDays").textContent =
                studyDates.length + "일";


            find("DailyAmount").textContent =

                studyDates.length > 0 && goals.length > 0

                    ? goals.map(goal =>

                        `${goal.name || "학습"}: ` +

                        `하루 평균 ${
                            Number(
                                (goal.amount / studyDates.length)
                                .toFixed(2)
                            )
                        }${goal.unit}`

                    ).join(" / ")

                    : "학습량과 날짜를 입력해 주세요.";

        }, [startDate, endDate, excludedDates, goals]);


        // ========================================
        // 새 학습 계획 / 나의 학습 계획 전환
        // ========================================

        function changeTab(showSaved) {

            form.hidden = showSaved;

            find("MyPlansSection").hidden = !showSaved;

            find("NewPlanTab").classList.toggle(
                "active", !showSaved
            );

            find("MyPlansTab").classList.toggle(
                "active", showSaved
            );

        }


        // 입력창 초기화
        function resetForm() {

            form.reset();

            setEditingId(null);

            setExcludedDates([]);

            find("StartDate").value = today;

            find("EndDate").value = today;

            find("EndDate").min = today;

            if (grade === "ADULT") {

                const items = form.querySelectorAll(
                    ".adult-goal-item"
                );

                Array.from(items).slice(1)
                    .forEach(item => item.remove());

                updateRemoveButtons();

            }

            find("GoalCancelBtn").hidden = true;

            find("GoalSaveBtn").textContent =
                "학습 계획 저장";

            syncForm();

        }


        // ========================================
        // 학습 계획 저장
        // ========================================

        useEffect(() => {

            async function submitPlan(event) {

                event.preventDefault();

                const inputGoals = readGoals();

                const dates = getDates(
                    find("StartDate").value,
                    find("EndDate").value
                ).filter(date =>

                    !excludedDates.includes(date)

                );


                if (dates.length === 0) {

                    showToast(
                        "공부 날짜를 선택해 주세요.",
                        "error"
                    );

                    return;

                }


                if (inputGoals.some(goal =>

                    !goal.subject ||
                    !goal.name ||
                    !Number.isSafeInteger(goal.amount) ||
                    goal.amount <= 0

                )) {

                    showToast(
                        "과목, 목표, 학습량을 확인해 주세요.",
                        "error"
                    );

                    return;

                }


                const allPlans = getPlans();

                const original = allPlans.find(plan =>
                    plan.id === editingId
                );

                const newPlan = {

                    id: editingId ?? crypto.randomUUID(),

                    grade: grade,

                    category: grade === "ADULT"
                        ? find("Category").value.trim()
                        : "",

                    startDate: find("StartDate").value,

                    endDate: find("EndDate").value,

                    excludedDates: [...excludedDates],

                    goals: inputGoals.map((goal, index) => ({

                        ...goal,

                        dailyPlans: distributeAmount(
                            goal.amount, dates
                        ).map(day => {

                            // 수정 시 동일한 목표와 날짜의
                            // 완료 상태를 유지
                            const oldGoal =
                                original?.goals[index];

                            const oldDay =
                                oldGoal?.dailyPlans.find(d =>

                                    d.date === day.date &&
                                    d.amount === day.amount

                                );

                            return {

                                ...day,

                                completed: Boolean(
                                    oldGoal?.name === goal.name &&
                                    oldGoal?.subject === goal.subject &&
                                    oldGoal?.unit === goal.unit &&
                                    oldDay?.completed
                                )

                            };

                        })

                    }))

                };


                const otherPlans = allPlans.filter(
                    plan => plan.id !== editingId
                );

                const error = validatePlan(
                    newPlan,
                    otherPlans
                );


                if (error) {

                    showToast(error, "error");

                    return;

                }


                const button = find("GoalSaveBtn");
                if (button.disabled) return;
                button.disabled = true;
                try {
                    await persistPlan(newPlan, original);
                    // 신규 목표는 계급별 QUEST 알림, 수정은 저장 완료 알림
                    if (original) {
                        FG().showToast("학습 계획 수정 완료!");
                    } else if (typeof FG().showGoalSaved === "function") {
                        FG().showGoalSaved(grade.toLowerCase());
                    } else {
                        FG().showToast("학습 계획 저장 완료!");
                    }
                    resetForm(); changeTab(true);
                    await refreshServer();
                } catch(e) { showToast(e.message, "error"); }
                finally { button.disabled = false; }

            }


            form.addEventListener("submit", submitPlan);

            return () => {

                form.removeEventListener(
                    "submit", submitPlan
                );

            };

        }, [excludedDates, editingId]);


        // ========================================
        // 저장된 학습 계획 수정
        // ========================================

        function editPlan(plan) {

            resetForm();

            if (grade === "ADULT") {

                find("Category").value = plan.category;

                for (let i = 1; i < plan.goals.length; i++) {

                    addAdultGoal();

                }

                const items = form.querySelectorAll(
                    ".adult-goal-item"
                );

                plan.goals.forEach((goal, index) => {

                    items[index].querySelector(
                        ".adult-goal-subject"
                    ).value = goal.subject;

                    items[index].querySelector(
                        ".adult-goal-name"
                    ).value = goal.name;

                    items[index].querySelector(
                        ".adult-goal-amount"
                    ).value = goal.amount;

                    items[index].querySelector(
                        ".adult-goal-unit"
                    ).value = goal.unit;

                });

            } else {

                const goal = plan.goals[0];

                find("Subject").value = goal.subject;

                find("GoalName").value = goal.name;

                find("GoalAmount").value = goal.amount;

                find("GoalUnit").value = goal.unit;

            }


            find("StartDate").value = plan.startDate;

            find("EndDate").value = plan.endDate;

            find("EndDate").min = plan.startDate;

            setExcludedDates(plan.excludedDates);

            setEditingId(plan.id);

            find("GoalCancelBtn").hidden = false;

            find("GoalSaveBtn").textContent =
                "학습 계획 수정";

            syncForm();

            changeTab(false);

        }


        // 학습 계획 삭제
        async function deletePlan(id) {

            const token = account();
            if (!token) return;
            const plan = getPlans().find(p=>p.id===id);
            if (!plan || plan.serverIds.length !== 1) { showToast("복수 목표 삭제는 아직 지원하지 않습니다.","error"); return; }

            const approved = await FG().confirmAction({
                title: "DELETE.EXE",
                message: "이 학습 계획을 삭제하시겠습니까?",
                description: "삭제한 계획은 되돌릴 수 없어요.",
                confirmText: "삭제"
            });
            if (!approved || token !== account()) return;
            if (!getPlans().some(p => p.id === id && p.serverIds.length === 1)) return;
            try { await FG().goalApi.remove(id); showToast("학습 계획이 삭제되었어요."); await refreshServer(); }
            catch(e) { showToast(e.message,"error"); }

        }


        // ========================================
        // 탭 및 수정 취소 버튼 연결
        // ========================================

        useEffect(() => {

            const newTab = find("NewPlanTab");

            const myTab = find("MyPlansTab");

            const cancelBtn = find("GoalCancelBtn");

            const addBtn = grade === "CHILD"
                ? find("AddSubjectBtn")
                : grade === "ADULT"
                    ? find("AddCategoryBtn")
                    : null;


            const openNew = () => {

                resetForm();

                changeTab(false);

            };

            const openSaved = () => changeTab(true);


            newTab.addEventListener("click", openNew);

            myTab.addEventListener("click", openSaved);

            cancelBtn.addEventListener("click", openNew);

            addBtn?.addEventListener("click", openNew);


            return () => {

                newTab.removeEventListener(
                    "click", openNew
                );

                myTab.removeEventListener(
                    "click", openSaved
                );

                cancelBtn.removeEventListener(
                    "click", openNew
                );

                addBtn?.removeEventListener(
                    "click", openNew
                );

            };

        }, []);


        // ========================================
        // 계급별 등록 목표 개수
        // ========================================

        const gradePlans = savedPlans.filter(
            plan => plan.grade === grade
        );


        useEffect(() => {

            find("SavedPlanCount").textContent =
                `총 ${gradePlans.length}개`;

            const todayGoals = gradePlans.flatMap(
                plan => plan.goals
            ).filter(goal =>

                goal.dailyPlans.some(day =>
                    day.date === today
                )

            );

            if (grade === "BABY") {

                find("GoalCount").textContent =
                    todayGoals.length;

            } else if (grade === "CHILD") {

                find("SubjectCount").textContent =
                    new Set(
                        todayGoals.map(goal => goal.subject)
                    ).size;

            } else {

                find("CategoryCount").textContent =
                    new Set(
                        gradePlans.map(plan => plan.category)
                    ).size;

            }

        }, [savedPlans]);


        // ========================================
        // React 날짜별 학습 계획 미리보기
        // ========================================

        const preview = studyDates.map(date => {

            const dailyGoals = calculatedGoals.flatMap(
                goal =>

                    goal.dailyPlans
                        .filter(day => day.date === date)
                        .map(day => ({

                            subject: goal.subject,

                            name: goal.name,

                            amount: day.amount,

                            unit: goal.unit

                        }))

            );

            return h("div", {

                key: date,

                className: "daily-plan-item"

            },

                h("span", null, date),

                h("div", null,

                    dailyGoals.map((goal, index) =>

                        h("div", { key: index },

                            `${goal.subject || "과목"} · ` +

                            `${goal.name || "학습"} ` +

                            `${goal.amount}${goal.unit}`

                        )

                    )

                )

            );

        });


        // ========================================
        // React 저장된 계획 목록
        // ========================================

        const planCards = gradePlans.map(plan => {

            const dailyPlans = plan.goals.flatMap(
                goal => goal.dailyPlans
            );

            const completed = dailyPlans.filter(
                day => day.completed
            ).length;

            const progress = dailyPlans.length

                ? Math.round(
                    completed / dailyPlans.length * 100
                )

                : 0;


            return h("div", {

                key: plan.id,

                className: "saved-plan-card"

            },

                h("h3", null,

                    grade === "ADULT"

                        ? "📂 " + plan.category

                        : "📚 " + plan.goals[0].subject

                ),

                h("p", null,

                    `${plan.startDate} ~ ${plan.endDate}`

                ),

                ...plan.goals.map((goal, index) =>

                    h("p", { key: index },

                        `${goal.subject} · ${goal.name}` +

                        ` — ${goal.amount}${goal.unit}`

                    )

                ),

                h("progress", {

                    max: 100,

                    value: progress

                }),

                h("p", null, `진행률 ${progress}%`),

                h("div", {

                    className: "saved-plan-actions"

                },

                    h("button", {

                        type: "button",

                        disabled: plan.goals.length !== 1,
                        onClick: () => editPlan(plan)

                    }, "수정"),

                    h("button", {

                        type: "button",

                        disabled: plan.goals.length !== 1,
                        onClick: () => deletePlan(plan.id)

                    }, "삭제")

                )

            );

        });


        // ========================================
        // 기존 HTML에 React 컴포넌트 삽입
        // ========================================

        return h(

            React.Fragment,

            null,

            ReactDOM.createPortal(

                h(window.FocusGrowCalendar, {

                    startDate,

                    endDate,

                    excludedDates,

                    onToggleDate: toggleDate

                }),

                find("CalendarMount")

            ),

            ReactDOM.createPortal(

                preview.length

                    ? preview

                    : h("p", {

                        className: "plan-empty"

                    }, "학습량과 날짜를 입력해 주세요."),

                find("DailyPlanList")

            ),

            ReactDOM.createPortal(

                planCards.length

                    ? planCards

                    : h("p", {

                        className: "plan-empty"

                    }, "등록된 학습 계획이 없어요."),

                find("SavedPlanList")

            )

        );

    }


    // ========================================
    // 외부 JavaScript에서 사용하도록 공개
    // ========================================

    window.FocusGrowGoalManager = {

        getPlans,

        savePlans,

        getDates,

        distributeAmount,

        refreshServer,
        mount() {
            const fg = FG();
            const originalShowPage = fg.showPage;
            fg.showPage = function(page, ...args) {
                const result = originalShowPage.call(this,page,...args);
                if (page === "home" || page === "goal") refreshServer();
                return result;
            };

            const grades = [

                { grade: "BABY", prefix: "baby" },

                { grade: "CHILD", prefix: "child" },

                { grade: "ADULT", prefix: "adult" }

            ];

            grades.forEach(config => {

                const section = document.getElementById(
                    config.prefix + "GoalPage"
                );

                const mount = document.createElement("div");

                section.appendChild(mount);

                ReactDOM.createRoot(mount).render(

                    h(GoalManager, config)

                );

            });

        }

    };

})();
