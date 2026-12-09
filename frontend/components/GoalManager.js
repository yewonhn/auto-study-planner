
// ========================================
// FocusGrow 계급별 React 학습 계획 관리
// 로컬 UI 테스트용
// ========================================

(function () {

    const h = React.createElement;

    const { useState, useEffect } = React;

    const FG = () => window.FocusGrow;
    function showToast(message, type = "success") {
        if (typeof FG()?.showToast === "function") FG().showToast(message, type);
        else if (typeof window.showToast === "function") window.showToast(message, type);
        else if (type === "error") window.alert(message);
    }

    let plans = [], owner = null, generation = 0;
    const account = () => FG()?.state?.isLoggedIn ? FG().getAccessToken?.() || null : null;
    const notify = () => window.dispatchEvent(new Event("focusgrow:plans-changed"));
    const labels = {english:"영어",math:"수학",korean:"국어",history:"한국사",science:"과학",programming:"코딩",major:"전공",other:"기타"};
    // HTTP에서도 사용 가능한 UUID v4 (getRandomValues는 HTTP에서 지원됨)
    function createPlanId() {
        if (typeof crypto.randomUUID === "function") {
            return crypto.randomUUID();
        }
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        const hex = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }

    // HTTP용 SHA-256: HTTPS의 Web Crypto와 동일한 해시를 계산한다.
    // 과목/카테고리 식별자의 기존 값과 호환성을 유지하기 위한 용도.
    function sha256Fallback(bytes) {
        const k = [
            0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
            0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
            0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
            0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
            0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
            0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
            0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
            0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
        ];
        const state = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
        const padded = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64);
        padded.set(bytes);
        padded[bytes.length] = 0x80;
        const view = new DataView(padded.buffer);
        const bitLength = bytes.length * 8;
        view.setUint32(padded.length - 8, Math.floor(bitLength / 0x100000000));
        view.setUint32(padded.length - 4, bitLength >>> 0);
        const w = new Uint32Array(64);
        const rotr = (x, n) => (x >>> n) | (x << (32 - n));
        for (let offset = 0; offset < padded.length; offset += 64) {
            for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4);
            for (let i = 16; i < 64; i++) {
                const x = w[i - 15], y = w[i - 2];
                const s0 = rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3);
                const s1 = rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10);
                w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
            }
            let [a, b, c, d, e, f, g, h] = state;
            for (let i = 0; i < 64; i++) {
                const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
                const ch = (e & f) ^ (~e & g);
                const t1 = (h + s1 + ch + k[i] + w[i]) >>> 0;
                const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
                const maj = (a & b) ^ (a & c) ^ (b & c);
                const t2 = (s0 + maj) >>> 0;
                h = g; g = f; f = e; e = (d + t1) >>> 0;
                d = c; c = b; b = a; a = (t1 + t2) >>> 0;
            }
            [a, b, c, d, e, f, g, h].forEach((value, i) => {
                state[i] = (state[i] + value) >>> 0;
            });
        }
        return state.map(value => value.toString(16).padStart(8, "0")).join("");
    }

    const hash = async text => {
        const bytes = new TextEncoder().encode(text.trim().normalize("NFKC").toLowerCase());
        if (crypto.subtle && typeof crypto.subtle.digest === "function") {
            const digest = await crypto.subtle.digest("SHA-256", bytes);
            return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
        }
        return sha256Fallback(bytes);
    };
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
            if (run !== generation || token !== account()) return;
            const completedGoals = list.filter(goal => goal.status === "COMPLETED");
            if (completedGoals.length && typeof window.unlockNextReward === "function") {
                try {
                    const app = FG();
                    const userId = app.getRoomRewardUserId?.() ?? (await app.apiRequest("/users/me"))?.userId;
                    if (run !== generation || token !== account()) return;
                    if (userId != null) {
                        for (const goal of completedGoals) {
                            window.unlockNextReward(userId, goal.goalId);
                        }
                    }
                } catch (error) {
                    console.error("[FocusGrow] 공부방 보상 확인 실패:", error);
                }
            }
            const result = await Promise.all(list.map(async row => {
                const [g, days] = await Promise.all([FG().goalApi.get(row.goalId), FG().goalApi.getSchedules(row.goalId)]);
                if (!Array.isArray(days)) throw new Error("일정 응답 형식 오류");
                const parts = String(g.title || row.title || "").split(" · ");
                const subject = grade === "ADULT" ? "" : parts.length > 1 ? parts.shift() : labels[g.subjectId] || "학습";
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
        } catch(e) { if(run === generation && token === account()) { console.error("[FocusGrow] 학습 계획 조회 오류", e); showToast("학습 계획 조회 실패: " + e.message,"error"); } }
    }
    async function persistPlan(plan, original) {
        if (!account()) throw new Error("로그인이 필요합니다.");
        if (plan.grade === "ADULT" && !plan.category) throw new Error("카테고리를 입력해 주세요.");
        if (original?.serverIds.length > 1) {
            const { startDate, endDate, excludedDates } = plan;
            await FG().goalApi.updateCategoryPeriod(original.id, { startDate, endDate, excludedDates });
            return original.serverIds[0] ?? null;
        }
        if (original && plan.goals.length !== 1) throw new Error("기존 목표의 개수는 수정할 수 없습니다.");
        const bodies = await Promise.all(plan.goals.map(async g => {
            const body = {title:plan.grade === "ADULT" ? g.name : `${g.subject} · ${g.name}`,startDate:plan.startDate,endDate:plan.endDate,totalAmount:g.amount,unit:g.unit,excludedDates:plan.excludedDates};
            if(plan.grade === "CHILD") body.subjectId=Object.keys(labels).find(k=>labels[k]===g.subject) || await hash(g.subject);
            if(plan.grade === "ADULT") Object.assign(body,{categoryId:await hash(plan.category),description:plan.category});
            return body;
        }));
        // 학습 자료를 붙일 목표 번호를 돌려준다(여러 개를 한 번에 만들면 첫 번째 목표에 붙인다).
        if (original) { await FG().goalApi.update(original.id,bodies[0]); return original.id; }
        if(plan.grade === "ADULT") { const created = await FG().goalApi.createCategoryPlans(bodies); return created?.[0]?.goalId ?? null; }
        const created = await FG().goalApi.create(bodies[0]);
        return created?.goalId ?? null;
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
        const extraStart = dates.length - remainder;

        return dates.map((date, index) => ({

            date: date,

            amount: base + (index >= extraStart ? 1 : 0),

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

        const today = FG().getStudyDateKey();

        const [startDate, setStartDate] = useState("");

        const [endDate, setEndDate] = useState("");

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

                    // 성인은 카테고리 아래에 학습 목표만 둔다(과목 입력 없음)
                    subject: "",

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

            window.FocusGrowRangeCalendar.prepare(
                form, find("StartDate"), find("EndDate"), find("CalendarMount")
            );
            find("StartDate").value = "";
            find("EndDate").value = "";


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
        // AI 자연어 학습 목표 분석
        // 분석 결과는 입력란에만 반영하며 저장하지 않는다.
        // ========================================
        useEffect(() => {

            const button = find("AiAnalyzeBtn");
            const promptInput = find("AiPrompt");
            const status = find("AiStatus");

            if (!button || !promptInput || !status) return;

            async function handleAiAnalyze() {

                const prompt = promptInput.value.trim();

                if (!prompt) {
                    status.textContent = "학습 계획을 문장으로 입력해 주세요.";
                    status.dataset.type = "error";
                    promptInput.focus();
                    return;
                }

                button.disabled = true;
                status.textContent = "AI가 학습 계획을 분석하고 있습니다...";
                status.dataset.type = "loading";

                try {

                    const response = await FG().goalApi.analyzeWithAI(
                        prompt,
                        grade
                    );

                    if (!response || typeof response !== "object") {
                        throw new Error("AI 응답 형식이 올바르지 않습니다.");
                    }

                    const responseGoals = Array.isArray(response.goals)
                        ? response.goals
                        : [];

                    // 성인: 카테고리 및 여러 학습 목표
                    if (grade === "ADULT") {

                        if (response.category) {
                            find("Category").value = response.category;
                        }

                        if (responseGoals.length > 0) {

                            const container = find("GoalItems");

                            let items = Array.from(
                                container.querySelectorAll(".adult-goal-item")
                            );

                            // 기존 입력 행을 하나만 남긴다.
                            items.slice(1).forEach(item => item.remove());

                            // 분석된 목표 수만큼 입력 행 추가
                            for (let i = 1; i < responseGoals.length; i++) {
                                addAdultGoal();
                            }

                            items = Array.from(
                                container.querySelectorAll(".adult-goal-item")
                            );

                            responseGoals.forEach((goal, index) => {

                                const item = items[index];
                                if (!item) return;

                                const name = item.querySelector(".adult-goal-name");
                                const amount = item.querySelector(".adult-goal-amount");
                                const unit = item.querySelector(".adult-goal-unit");

                                if (goal.name != null) {
                                    name.value = goal.name;
                                }

                                if (goal.amount != null) {
                                    amount.value = goal.amount;
                                }

                                if (goal.unit) {
                                    const exists = Array.from(unit.options)
                                        .some(option => option.value === goal.unit);

                                    if (exists) unit.value = goal.unit;
                                }

                            });

                            updateRemoveButtons();
                        }

                    } else if (responseGoals.length > 0) {

                        // 아기 / 어린이: 과목 및 단일 목표
                        const goal = responseGoals[0];

                        if (goal.subject != null) {
                            find("Subject").value = goal.subject;
                        }

                        if (goal.name != null) {
                            find("GoalName").value = goal.name;
                        }

                        if (goal.amount != null) {
                            find("GoalAmount").value = goal.amount;
                        }

                        if (goal.unit) {
                            const unit = find("GoalUnit");
                            const exists = Array.from(unit.options)
                                .some(option => option.value === goal.unit);

                            if (exists) unit.value = goal.unit;
                        }

                    }

                    // 분석된 날짜만 기존 입력란에 반영
                    if (response.startDate) {
                        find("StartDate").value = response.startDate;
                    }

                    if (response.endDate) {
                        find("EndDate").value = response.endDate;
                    }

                    find("EndDate").min = find("StartDate").value;

                    // 제외 날짜는 날짜 범위가 모두 분석된 경우 반영
                    if (
                        response.startDate &&
                        response.endDate &&
                        Array.isArray(response.excludedDates)
                    ) {
                        setExcludedDates(response.excludedDates);
                    }

                    // 기존 달력 및 학습 계획 미리보기 상태 동기화
                    syncForm();

                    // AI가 정상적으로 응답하면 기존 프롬프트 삭제
                    promptInput.value = "";

                    const missing = Array.isArray(response.missingFields)
                        ? response.missingFields.filter(Boolean)
                        : [];

                    if (response.complete && missing.length === 0) {

                        status.textContent =
                            "분석이 완료되었습니다. 입력 내용을 확인한 뒤 기존 저장 버튼을 눌러 주세요.";

                        status.dataset.type = "success";

                    } else {

                        const missingText = missing.length
                            ? "추가로 필요한 정보: " + missing.join(", ") + ". "
                            : "";

                        const question = response.clarificationQuestion ||
                            "빠진 정보를 직접 입력하거나 내용을 보충해 다시 분석해 주세요.";

                        status.textContent = missingText + question;
                        status.dataset.type = "warning";

                    }

                } catch (error) {

                    console.error("[FocusGrow] AI 목표 분석 오류:", error);

                    status.textContent =
                        error.message ||
                        "AI 분석 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.";

                    status.dataset.type = "error";

                } finally {

                    button.disabled = false;

                }

            }

            button.addEventListener("click", handleAiAnalyze);

            return () => {
                button.removeEventListener("click", handleAiAnalyze);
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


        // 공부 기간 정보 화면 갱신 (기존 창/스타일 유지)
        useEffect(() => {
            const summary = form.querySelector(".plan-summary") ||
                find("TotalDays")?.closest(".baby-retro-window");

            function setSummaryRow(name, label, value) {
                const target = find(name);
                if (!target) return;
                const row = target.closest(".plan-summary-row");
                if (target === row) {
                    // ID가 행 전체에 있는 경우에도 항목명이 사라지지 않도록 한다.
                    const title = document.createElement("span");
                    title.textContent = label;
                    const count = document.createElement("strong");
                    count.textContent = value;
                    target.replaceChildren(title, count);
                } else {
                    target.textContent = value;
                    if (row && row.children.length === 1 && target.parentElement === row) {
                        const title = document.createElement("span");
                        title.textContent = label;
                        row.prepend(title);
                    }
                }
            }

            const excluded = allDates.filter(date => excludedDates.includes(date));
            setSummaryRow("TotalDays", "전체 기간", allDates.length + "일");
            setSummaryRow("ExcludedDays", "제외한 날짜", excluded.length + "일");
            setSummaryRow("StudyDays", "실제 공부 날짜", studyDates.length + "일");

            // 제외한 날짜의 실제 목록도 기존 자동 배분 창 안에 표시한다.
            let excludedList = find("ExcludedDateList");
            if (!excludedList && summary) {
                excludedList = document.createElement("p");
                excludedList.id = prefix + "ExcludedDateList";
                const row = find("ExcludedDays")?.closest(".plan-summary-row") || find("ExcludedDays");
                if (row && summary.contains(row)) row.after(excludedList);
                else summary.appendChild(excludedList);
            }
            if (excludedList) {
                excludedList.textContent = excluded.length
                    ? "제외 날짜: " + excluded.join(", ")
                    : "제외 날짜: 없음";
            }

            // DailyAmount 요소가 빠진 HTML에서도 기존 글꼴/창 스타일을 그대로 사용한다.
            let dailyAmount = find("DailyAmount");
            if (!dailyAmount && summary) {
                dailyAmount = document.createElement("strong");
                dailyAmount.id = prefix + "DailyAmount";
                const heading = summary.querySelector("h3");
                if (heading) heading.after(dailyAmount);
                else summary.prepend(dailyAmount);
            }
            if (dailyAmount) {
                const validGoals = goals.filter(goal => Number.isSafeInteger(goal.amount) && goal.amount > 0);
                dailyAmount.hidden = false;
                dailyAmount.textContent = studyDates.length > 0 && validGoals.length > 0
                    ? validGoals.map(goal => `${goal.name || "학습"}: 하루 평균 ${Number((goal.amount / studyDates.length).toFixed(2))}${goal.unit}`).join(" / ")
                    : "학습량과 날짜를 입력해 주세요.";
            }

        }, [startDate, endDate, excludedDates, goals]);


        // ========================================
        // 새 학습 계획 / 나의 학습 계획 전환
        // ========================================

        function changeTab(showSaved) {

            const newTab = find("NewPlanTab");
            const myTab = find("MyPlansTab");
            const savedSection = find("MyPlansSection");
            const page = form.closest(".goal-page");

            if (page) {
                page.dataset.planMode = showSaved ? "list" : "new";
            }

            // 기존 계획 목록과 입력 화면 전환
            form.hidden = showSaved;
            savedSection.hidden = !showSaved;

            newTab.hidden = !showSaved;
            myTab.hidden = showSaved;

            newTab.classList.toggle("active", !showSaved);
            myTab.classList.toggle("active", showSaved);

        }


        // 입력창 초기화
        function resetForm() {

            form.reset();

            setEditingId(null);

            setExcludedDates([]);

            find("StartDate").value = "";
            find("EndDate").value = "";

            if (grade === "ADULT") {
                setCategoryPeriodOnly(false);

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

                const button = find("GoalSaveBtn");
                if (!button || button.disabled) return;
                button.disabled = true;
                let persisted = false;
                try {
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

                        (grade !== "ADULT" && !goal.subject) ||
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

                        id: editingId ?? createPlanId(),

                        grade: grade,

                        category: grade === "ADULT"
                            ? find("Category").value.trim()
                            : "",

                        startDate: find("StartDate").value,

                        endDate: find("EndDate").value,

                        excludedDates: getDates(find("StartDate").value, find("EndDate").value).filter(date => excludedDates.includes(date)),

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


                    const materialInput = form.querySelector(".plan-material-input");
                    const materialFile = materialInput?.files?.[0] || null;
                    const goalIdForMaterial = await persistPlan(newPlan, original);
                    persisted = true;
                    // 학습 자료(선택): 목표가 저장된 뒤에 올린다. 자료 올리기가 실패해도 목표는 저장된 상태다.
                    if (materialFile && goalIdForMaterial != null) {
                        try {
                            await window.FocusGrowFiles.uploadMaterial(materialFile, goalIdForMaterial);
                        } catch (uploadError) {
                            showToast("목표는 저장됐지만 자료를 올리지 못했어요: " + (uploadError?.message || "") + " (자료함에서 다시 올릴 수 있어요)", "error");
                        }
                    }
                    resetForm(); changeTab(true);
                    await refreshServer();
                    // 신규 목표는 계급별 QUEST 알림, 수정은 저장 완료 알림
                    if (original) {
                        FG().showToast("학습 계획 수정 완료!");
                    } else if (typeof FG().showGoalSaved === "function") {
                        FG().showGoalSaved(grade.toLowerCase());
                    } else {
                        FG().showToast("학습 계획 저장 완료!");
                    }
                } catch(e) {
                    console.error("[FocusGrow] 학습 계획 저장 오류", e);
                    showToast((persisted ? "저장은 완료됐지만 화면 갱신에 실패했어요: " : "학습 계획 저장 실패: ") + (e?.message || String(e)), "error");
                }
                finally { button.disabled = false; }

            }


            form.addEventListener("submit", submitPlan);
            const saveButton = find("GoalSaveBtn");
            function handleSaveClick(event) {
                if (saveButton.type === "submit" && saveButton.form === form) return;
                event.preventDefault();
                if (!saveButton.disabled) form.requestSubmit();
            }
            saveButton?.addEventListener("click", handleSaveClick);

            return () => {
                saveButton?.removeEventListener("click", handleSaveClick);

                form.removeEventListener(
                    "submit", submitPlan
                );

            };

        }, [excludedDates, editingId]);


        // ========================================
        // 저장된 학습 계획 수정
        // ========================================

        function setCategoryPeriodOnly(periodOnly) {
            find("Category").disabled = periodOnly;
            find("AddGoalBtn").disabled = periodOnly;
            form.querySelectorAll(".adult-goal-item input, .adult-goal-item select, .adult-remove-goal-btn")
                .forEach(field => { field.disabled = periodOnly; });
        }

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
                        ".adult-goal-name"
                    ).value = goal.name;

                    items[index].querySelector(
                        ".adult-goal-amount"
                    ).value = goal.amount;

                    items[index].querySelector(
                        ".adult-goal-unit"
                    ).value = goal.unit;

                });
                setCategoryPeriodOnly(plan.serverIds.length > 1);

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

            const plan = getPlans().find(p => p.id === id);
            if (!plan) return;
            const grouped = plan.serverIds.length > 1;
            if (!confirm(
                grouped ? "묶인 목표 전체와 연결된 일정·완료 기록을 삭제하시겠습니까?"
                    : "이 학습 계획을 삭제하시겠습니까?"
            )) return;

            try {
                if (grouped) {
                    await FG().apiRequest(`/goals/${encodeURIComponent(id)}/category-plan`, { method: "DELETE" });
                } else {
                    await FG().goalApi.remove(id);
                }
                showToast("학습 계획이 삭제되었어요.");
                await refreshServer();
            }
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
            // 새 학습 계획 버튼을 기존 계획 목록 하단으로 이동

            newTab.textContent = "+ 새 학습 계획";
            myTab.textContent = "← 나의 학습 계획";

            find("MyPlansSection").appendChild(newTab);

            // 기본 화면은 저장된 학습 계획 목록

            changeTab(true);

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

        const gradePlans = savedPlans
            .filter(plan => plan.grade === grade)
            .sort((a, b) => Number(a.id) - Number(b.id));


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

                            (grade === "ADULT" ? "" : `${goal.subject || "과목"} · `) +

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

                        (goal.subject ? `${goal.subject} · ${goal.name}` : goal.name) +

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

                        onClick: () => editPlan(plan)

                    }, "수정"),

                    h("button", {

                        type: "button",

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

                    onToggleDate: toggleDate,
                    bounds: { min: find("StartDate").min || FG().getStudyDateKey(), max: find("StartDate").max || find("EndDate").max || "" },
                    onSelectRange: next => {
                        find("StartDate").value = next.startDate;
                        find("EndDate").value = next.endDate;
                        setExcludedDates(next.excludedDates);
                        syncForm();
                    }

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
