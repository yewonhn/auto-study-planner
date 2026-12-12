
// ========================================
// FocusGrow 계급별 React 학습 계획 관리
// 로컬 UI 테스트용
// ========================================

(function () {

    const h = React.createElement;

    const { useState, useEffect, useRef } = React;

    const FG = () => window.FocusGrow;
    function showToast(message, type = "success") {
        if (typeof FG()?.showToast === "function") FG().showToast(message, type);
        else if (typeof window.showToast === "function") window.showToast(message, type);
        else if (type === "error") window.alert(message);
    }

    let plans = [], owner = null, generation = 0;
    let replanPending = false;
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
                return {id:g.goalId ?? row.goalId, grade, category:g.description || row.description || "학습", categoryId:g.categoryId || row.categoryId, startDate:g.startDate, endDate:g.endDate, excludedDates:g.excludedDates || [], goals:[{serverId:g.goalId ?? row.goalId,status:g.status || row.status,subject,name:parts.join(" · "),amount:g.totalAmount,unit:g.unit,
                    dailyPlans: days.map(d => ({date: d.date,
                                                amount: d.amount,
                                                completed: Boolean(d.completed),
                                                scheduleId: d.scheduleId,
                                                completedAmount: d.completedAmount
                                                    ?? (d.completed ? d.amount : 0)
                                            }))}]};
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
            return true;
        } catch(e) { if(run === generation && token === account()) { console.error("[FocusGrow] 학습 계획 조회 오류", e); showToast("학습 계획 조회 실패: " + e.message,"error"); } return false; }
    }
    async function persistPlan(plan, original) {
        if (!account()) throw new Error("로그인이 필요합니다.");
        if (plan.grade === "ADULT" && !plan.category) throw new Error("카테고리를 입력해 주세요.");
        if (original?.serverIds.length > 1) {
            const { startDate, endDate, excludedDates } = plan;

            await FG().goalApi.updateCategoryPeriod(
                original.id,
                { startDate, endDate, excludedDates }
            );

            return original.goals.map(goal => goal.serverId ?? null);
        }
        if (original && plan.goals.length !== 1) throw new Error("기존 목표의 개수는 수정할 수 없습니다.");
        const bodies = await Promise.all(plan.goals.map(async g => {
            const body = {title:plan.grade === "ADULT" ? g.name : `${g.subject} · ${g.name}`,startDate:plan.startDate,endDate:plan.endDate,totalAmount:g.amount,unit:g.unit,excludedDates:plan.excludedDates};
            if(plan.grade === "CHILD") body.subjectId=Object.keys(labels).find(k=>labels[k]===g.subject) || await hash(g.subject);
            if(plan.grade === "ADULT") Object.assign(body,{categoryId:await hash(plan.category),description:plan.category});
            return body;
        }));


        // 각 학습 목표의 서버 ID를 배열로 반환
if (original) {
    await FG().goalApi.update(original.id, bodies[0]);
    return [original.id];
}

if (plan.grade === "ADULT") {

    const created = await FG().goalApi.createCategoryPlans(bodies);

    if (!Array.isArray(created) || created.length !== bodies.length) {
        console.error("[FocusGrow] 목표 ID 응답 불일치", created);
        return bodies.map(() => null);
    }

    // 응답 순서와 목표 정보가 일치하는지 확인
    return bodies.map((body, index) => {
        const goal = created[index];

        if (
            goal?.title !== body.title ||
            Number(goal?.totalAmount) !== body.totalAmount ||
            goal?.unit !== body.unit
        ) {
            return null;
        }

        return goal.goalId ?? null;
    });
}

const created = await FG().goalApi.create(bodies[0]);

return [created?.goalId ?? null];
    }

    function validDate(value) {
        if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const timestamp = Date.parse(value + "T00:00:00Z");
        return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
    }

    function setGoalUnit(select, unit) {
        const value = typeof unit === "string" ? unit.trim() : "";
        if (!value || value.length > 30) {
            select.value = "";
            return;
        }
        if (!Array.from(select.options).some(option => option.value === value)) {
            const option = new Option(value, value);
            option.dataset.aiUnit = "true";
            select.add(option);
        }
        select.value = value;
    }

    function readAiResult(response, grade) {
        if (!response || typeof response !== "object" || !Array.isArray(response.goals)) {
            throw new Error("AI 응답 형식이 올바르지 않습니다.");
        }
        if (grade !== "ADULT" && response.goals.length > 1) {
            throw new Error("아기·어린이 계급은 한 번에 하나의 목표만 등록할 수 있어요. 문장을 한 목표씩 나누어 주세요.");
        }
        const text = value => typeof value === "string" ? value.trim() : "";
        const missing = new Set(Array.isArray(response.missingFields) ? response.missingFields.filter(x => typeof x === "string" && x.trim()) : []);
        const goals = response.goals.map(item => {
            if (!item || typeof item !== "object") throw new Error("AI 목표 응답 형식이 올바르지 않습니다.");
            const subject = text(item.subject), name = text(item.name), unit = text(item.unit);
            const amount = Number.isInteger(item.amount) && item.amount > 0 && item.amount <= 2147483647 ? item.amount : null;
            if (grade !== "ADULT" && !subject) missing.add("과목");
            if (!name) missing.add("목표명");
            if (amount === null) missing.add("학습량");
            if (!unit || unit.length > 30) missing.add("단위");
            if ((grade === "ADULT" ? name : subject + " · " + name).length > 255) missing.add("목표명 길이(255자 이하)");
            return { subject, name, amount, unit: unit.length <= 30 ? unit : "" };
        });
        if (!goals.length) missing.add("학습 목표");
        const category = text(response.category);
        if (grade === "ADULT" && !category) missing.add("목표 분류");
        const startDate = validDate(response.startDate) ? response.startDate : "";
        let endDate = validDate(response.endDate) ? response.endDate : "";
        if (!startDate) missing.add("시작일");
        if (!endDate) missing.add("종료일");
        if (startDate && endDate && (endDate < startDate || (Date.parse(endDate) - Date.parse(startDate)) / 86400000 >= 3650)) {
            endDate = "";
            missing.add("올바른 종료일(최대 3650일)");
        }
        if (endDate && endDate < FG().getStudyDateKey()) {
            endDate = "";
            missing.add("아직 지나지 않은 종료일");
        }
        const excludedDates = [...new Set((Array.isArray(response.excludedDates) ? response.excludedDates : []).filter(date => startDate && endDate && validDate(date) && date >= startDate && date <= endDate))].sort();
        if (startDate && endDate && excludedDates.length >= getDates(startDate, endDate).length) missing.add("최소 하루의 학습일");
        return { goals, category, startDate, endDate, excludedDates, missing: [...missing], question: text(response.clarificationQuestion), complete: response.complete === true && missing.size === 0 };
    }

    function missedDays(goal, date) {
        return goal.status === "IN_PROGRESS" ? goal.dailyPlans.filter(day => !day.completed && day.amount > 0 && day.date < date) : [];
    }

    // 공부 기간에 포함되는 날짜 계산
    function getDates(start, end) {

        if (!validDate(start) || !validDate(end) || start > end ||
            (Date.parse(end) - Date.parse(start)) / 86400000 >= 3650) {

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
        String(value ?? "").trim().normalize("NFKC").toLowerCase();

    // 성인은 일정 개수 제한 없음
    if (newPlan.grade === "ADULT") {
        return null;
    }

    for (const newGoal of newPlan.goals) {

        for (const newDay of newGoal.dailyPlans) {

            // 동일 날짜에 등록된 기존 학습 일정
            const existingGoals = savedPlans
                .filter(plan => plan.grade === newPlan.grade)
                .flatMap(plan => plan.goals)
                .filter(goal =>
                    goal.dailyPlans.some(day =>
                        day.date === newDay.date &&
                        day.amount > 0
                    )
                );

            // 아기: 하루 최대 1개
            if (newPlan.grade === "BABY") {

                if (existingGoals.length >= 1) {
                    return newDay.date +
                        "에는 이미 학습 목표가 있어요.";
                }
            }

            // 어린이: 하루 최대 3개
            if (newPlan.grade === "CHILD") {

                if (existingGoals.length >= 3) {
                    return newDay.date +
                        "에는 이미 학습 목표 3개가 있어요.";
                }

                // 동일 과목은 하루 최대 1개
                if (existingGoals.some(goal =>
                    normalize(goal.subject) ===
                    normalize(newGoal.subject)
                )) {
                    return newDay.date + "에는 " +
                        newGoal.subject +
                        " 과목의 목표가 이미 있어요.";
                }
            }
        }
    }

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
        const aiRequest = useRef(null);
        const [replanning, setReplanning] = useState(false);

        const find = name =>
            document.getElementById(prefix + name);

        const form = find("GoalForm");

        function cancelAiAnalysis(clearStatus = false) {
            const request = aiRequest.current;
            if (request) {
                aiRequest.current = null;
                request.controller.abort();
                find("AiAnalyzeBtn").disabled = false;
                find("GoalSaveBtn").disabled = false;
            }
            const status = find("AiStatus");
            if (status && clearStatus) {
                status.textContent = "";
                delete status.dataset.type;
            } else if (status && request) {
                status.textContent = "입력이 변경되어 분석을 취소했어요. 다시 분석해 주세요.";
                status.dataset.type = "warning";
            }
        }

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

        function addAdultGoal(event) {

            if (event) cancelAiAnalysis();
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

                cancelAiAnalysis();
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

                if (event.target.closest(".adult-remove-goal-btn")) cancelAiAnalysis();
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
                if (aiRequest.current || button.disabled || find("GoalSaveBtn").disabled) return;
                const prompt = promptInput.value.trim();
                if (!prompt || prompt.length > 2000) {
                    status.textContent = "학습 계획을 1~2000자로 입력해 주세요.";
                    status.dataset.type = "error";
                    promptInput.focus();
                    return;
                }
                const token = account();
                if (!token || FG().state.currentGrade !== grade) return;
                const request = { controller: new AbortController() };
                aiRequest.current = request;
                button.disabled = true;
                find("GoalSaveBtn").disabled = true;
                status.textContent = "AI가 학습 계획을 분석하고 있습니다...";
                status.dataset.type = "loading";
                const current = () => aiRequest.current === request && token === account()
                    && FG().state.currentGrade === grade && !form.hidden && !form.closest(".goal-page")?.hidden;
                try {
                    const response = await FG().goalApi.analyzeWithAI(prompt, grade, request.controller.signal);
                    console.log("[AI] 응답:", response);

                    console.table({
                        requestValid: aiRequest.current === request,
                        tokenValid: token === account(),
                        gradeValid: FG().state.currentGrade === grade,
                        formVisible: !form.hidden,
                        pageVisible: !form.closest(".goal-page")?.hidden,
                        currentValid: current()
                    });

                    if (!current()) return;
                    const result = readAiResult(response, grade);
                    const items = result.goals.length ? result.goals : [{ subject: "", name: "", amount: null, unit: "" }];
                    // Missing fields must not inherit a previous analysis or a default unit.
                    if (grade === "ADULT") {
                        find("Category").value = result.category;
                        const container = find("GoalItems");
                        Array.from(container.querySelectorAll(".adult-goal-item")).slice(1).forEach(item => item.remove());
                        for (let i = 1; i < items.length; i++) addAdultGoal();
                        const fields = container.querySelectorAll(".adult-goal-item");
                        items.forEach((goal, index) => {
                            fields[index].querySelector(".adult-goal-name").value = goal.name;
                            fields[index].querySelector(".adult-goal-amount").value = goal.amount ?? "";
                            setGoalUnit(fields[index].querySelector(".adult-goal-unit"), goal.unit);
                        });
                        updateRemoveButtons();
                    } else {
                        const goal = items[0];
                        find("Subject").value = goal.subject;
                        find("GoalName").value = goal.name;
                        find("GoalAmount").value = goal.amount ?? "";
                        setGoalUnit(find("GoalUnit"), goal.unit);
                    }
                    find("StartDate").value = result.startDate;
                    find("EndDate").value = result.endDate;
                    find("EndDate").min = result.startDate;
                    setExcludedDates(result.excludedDates);
                    syncForm();
                    // Keep the original prompt so the user can append missing information and retry.
                    if (result.complete) {
                        status.textContent = "분석 완료! 내용을 확인한 뒤 학습 계획 저장을 눌러 주세요.";
                        status.dataset.type = "success";
                    } else {
                        status.textContent = (result.missing.length ? "추가 확인: " + result.missing.join(", ") + ". " : "")
                            + (result.question || "빠진 정보를 직접 입력하거나 원래 문장에 추가해 다시 분석해 주세요.");
                        status.dataset.type = "warning";
                    }
                } catch (error) {
                    if (!current() || error.name === "AbortError") return;
                    console.error("[FocusGrow] AI 목표 분석 오류:", error);
                    status.textContent = error.message || "AI 분석 중 오류가 발생했습니다. 다시 시도해 주세요.";
                    status.dataset.type = "error";
                } finally {
                    if (aiRequest.current === request) {
                        aiRequest.current = null;
                        button.disabled = false;
                        find("GoalSaveBtn").disabled = false;
                        if (!current() && status.dataset.type === "loading") {
                            status.textContent = "";
                            delete status.dataset.type;
                        }
                    }
                }
            }

            button.addEventListener("click", handleAiAnalyze);

            return () => {
                cancelAiAnalysis(true);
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
            if (showSaved) cancelAiAnalysis(true);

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
            cancelAiAnalysis(true);
            form.querySelectorAll("option[data-ai-unit]").forEach(option => option.remove());
            form.reset();
            const assistant = form.querySelector(".ai-goal-assistant");
            if (assistant) assistant.hidden = false;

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
                        !goal.name || !goal.unit || goal.unit.length > 30 ||
                        (grade === "ADULT" ? goal.name : `${goal.subject} · ${goal.name}`).length > 255 ||
                        !Number.isSafeInteger(goal.amount) ||
                        goal.amount <= 0 || goal.amount > 2147483647

                    )) {

                        showToast(
                            "과목, 목표, 학습량, 단위를 확인해 주세요.",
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


                    // 계급별 학습 자료 가져오기
                    const materialFiles = grade === "ADULT"

                        ? Array.from(
                            form.querySelectorAll(".adult-goal-item")
                        ).map(item =>
                            item.querySelector(".plan-material-input")
                                ?.files?.[0] ?? null
                        )

                        : [
                            form.querySelector(".plan-material-input")
                                ?.files?.[0] ?? null
                        ];

                    const token = account();

                    // 학습 목표 저장 후 개별 목표 ID 가져오기
                    const goalIds = await persistPlan(newPlan, original);

                    persisted = true;

                    // 각 학습 목표에 해당하는 교재 업로드
                    for (let i = 0; i < materialFiles.length; i++) {

                        if (account() !== token) return;

                        const materialFile = materialFiles[i];

                        if (!materialFile) continue;

                        const goalId = goalIds?.[i];

                        try {

                            if (
                                goalId == null ||
                                String(goalId).trim() === ""
                            ) {
                                throw new Error(
                                    "학습 목표 ID를 확인할 수 없어요."
                                );
                            }

                            if (!window.FocusGrowFiles?.uploadMaterial) {
                                throw new Error(
                                    "교재 업로드 기능을 불러오지 못했어요."
                                );
                            }

                            await window.FocusGrowFiles.uploadMaterial(
                                materialFile,
                                goalId
                            );

                        } catch (uploadError) {

                            console.error(
                                "[FocusGrow] 교재 업로드 실패:",
                                uploadError
                            );

                            showToast(
                                (inputGoals[i]?.name || "학습 목표") +
                                ": 목표는 저장됐지만 교재를 올리지 못했어요. " +
                                (uploadError?.message || ""),
                                "error"
                            );
                        }
                    }

                    if (account() !== token) return;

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

            form.querySelectorAll(
                ".adult-goal-item input, .adult-goal-item select, .adult-remove-goal-btn"
            ).forEach(field => {

                // 교재 첨부는 기존 목표에서도 허용
                if (field.classList.contains("plan-material-input")) {
                    field.disabled = false;
                } else {
                    field.disabled = periodOnly;
                }

            });
        }

        function editPlan(plan) {
            resetForm();
            const assistant = form.querySelector(".ai-goal-assistant");
            if (assistant) assistant.hidden = true;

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

                    setGoalUnit(items[index].querySelector(".adult-goal-unit"), goal.unit);

                });
                setCategoryPeriodOnly(plan.serverIds.length > 1);

            } else {

                const goal = plan.goals[0];

                find("Subject").value = goal.subject;

                find("GoalName").value = goal.name;

                find("GoalAmount").value = goal.amount;

                setGoalUnit(find("GoalUnit"), goal.unit);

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


        // 미완료 일정 재산정 전용 팝업
        function openReplanDialog(message, options = {}) {
            return new Promise((resolve) => {
                const isInput = options.max !== undefined;
                const previousFocus = document.activeElement;

                const dialog = document.createElement("dialog");
                dialog.className = "replan-dialog";
                dialog.setAttribute("aria-label", "미완료 일정 재산정");

                dialog.innerHTML = `
                    <div class="replan-dialog-header">
                        <span>REPLAN.EXE</span>
                        <button type="button"
                            class="replan-dialog-close"
                            aria-label="닫기">×</button>
                    </div>

                    <form class="replan-dialog-content">
                        <h3 class="replan-dialog-title"></h3>

                        <p class="replan-dialog-message"></p>

                        <div class="replan-input-area">
                            <input
                                class="replan-amount-input"
                                type="text"
                                inputmode="numeric"
                                aria-label="실제 학습 분량"
                                autocomplete="off"
                            >
                            <span class="replan-amount-unit"></span>
                        </div>

                        <p class="replan-dialog-error"
                        role="alert" hidden></p>

                        <div class="replan-dialog-actions">
                            <button type="button"
                                class="replan-cancel-btn">
                                취소
                            </button>

                            <button type="submit"
                                class="replan-confirm-btn">
                                확인
                            </button>
                        </div>
                    </form>
                `;

                const form = dialog.querySelector("form");
                const input = dialog.querySelector(".replan-amount-input");
                const error = dialog.querySelector(".replan-dialog-error");
                const confirmBtn = dialog.querySelector(".replan-confirm-btn");
                const cancelBtn = dialog.querySelector(".replan-cancel-btn");
                dialog.querySelector(".replan-dialog-title").textContent =
                    options.title ?? "미완료 일정 재산정";

                dialog.querySelector(".replan-dialog-header span").textContent =
                    options.windowTitle ?? "REPLAN.EXE";

                dialog.setAttribute(
                    "aria-label",
                    options.title ?? "미완료 일정 재산정"
                );

                dialog.querySelector(
                    ".replan-dialog-message"
                ).textContent = message;

                dialog.querySelector(
                    ".replan-input-area"
                ).hidden = !isInput;

                if (isInput) {
                    input.value = String(options.value ?? 0);

                    dialog.querySelector(
                        ".replan-amount-unit"
                    ).textContent = `/ ${options.max}${options.unit ?? ""}`;
                } else {
                            confirmBtn.textContent = options.confirmText ?? "재산정";
                        }

                let result = null;

                function finish(value) {
                    result = value;
                    dialog.close();
                }

                cancelBtn.addEventListener("click", () => finish(null));

                dialog.querySelector(
                    ".replan-dialog-close"
                ).addEventListener("click", () => finish(null));

                dialog.addEventListener("cancel", (event) => {
                    event.preventDefault();
                    finish(null);
                });

                dialog.addEventListener("close", () => {
                    dialog.remove();

                    if (previousFocus?.isConnected) {
                        previousFocus.focus();
                    }

                    resolve(result);
                }, { once: true });

                input.addEventListener("input", () => {
                    error.hidden = true;
                });

                form.addEventListener("submit", (event) => {
                    event.preventDefault();

                    if (!isInput) {
                        finish(true);
                        return;
                    }

                    const value = input.value.trim();
                    const amount = Number(value);

                    if (
                        !/^\d+$/.test(value) ||
                        !Number.isSafeInteger(amount) ||
                        amount < 0 ||
                        amount > options.max
                    ) {
                        error.textContent =
                            `0부터 ${options.max}까지의 정수를 입력해 주세요.`;

                        error.hidden = false;
                        input.focus();
                        return;
                    }

                    finish(value);
                });

                document.body.appendChild(dialog);

                try {
                    dialog.showModal();
                } catch (error) {
                    dialog.remove();
                    resolve(null);
                    return;
                }

                if (isInput) {
                    input.focus();
                    input.select();
                } else {
                    cancelBtn.focus();
                }
            });
        }



        async function replanGoal(goal, plan) {
            // 중복 실행 및 로그인 확인
            if (
                replanPending ||
                document.querySelector(".replan-dialog") ||
                !account()
            ) return;

            // 공부 중에는 재분배 불가능
            if (FG().isTimerActive?.()) {
                showToast(
                    "공부를 종료한 뒤 일정을 재산정해 주세요.",
                    "error"
                );
                return;
            }

            const token = account();
            const date = FG().getStudyDateKey();
            const missed = missedDays(goal, date);

            // 재분배 가능 여부 확인
            if (
                goal.serverId == null ||
                !missed.length ||
                plan.endDate < date
            ) return;

            const completedAmounts = [];

            // 미완료 날짜별 실제 수행량 입력
            for (const day of missed) {

                if (day.scheduleId == null) {
                    showToast("일정 정보를 확인할 수 없어요.", "error");
                    return;
                }

                const input = await openReplanDialog(
                    `${day.date} 미완료 일정\n` +
                    `기존 배정량: ${day.amount}${goal.unit}\n` +
                    `실제로 공부한 분량을 입력해 주세요.`,
                    {
                        value: day.completedAmount ?? 0,
                        max: day.amount,
                        unit: goal.unit
                    }
                );

                // 입력 취소
                if (input === null) return;

                const completedAmount = Number(input);

                // 입력값 검증
                if (
                    !/^\d+$/.test(input.trim()) ||
                    !Number.isSafeInteger(completedAmount) ||
                    completedAmount < 0 ||
                    completedAmount > day.amount
                ) {
                    showToast(
                        `0부터 ${day.amount}까지의 정수를 입력해 주세요.`,
                        "error"
                    );
                    return;
                }

                completedAmounts.push({
                    scheduleId: day.scheduleId,
                    completedAmount: completedAmount
                });
            }

            // 최종 확인
            if (!await openReplanDialog(
                "입력한 실제 수행량을 반영하여 재분배할까요?"
            )) return;

            if (
                account() !== token ||
                FG().state.currentGrade !== grade ||
                FG().getStudyDateKey() !== date ||
                replanPending ||
                FG().isTimerActive?.()
            ) return;

            replanPending = true;
            setReplanning(true);

            let saved = false;

            try {
                // 실제 수행량과 함께 재분배 요청
                await FG().goalApi.replan(
                    goal.serverId,
                    completedAmounts
                );

                saved = true;

                if (account() !== token) return;

                const refreshed = await refreshServer();

                if (account() !== token) return;

                if (refreshed) {
                    showToast("미완료 일정이 재산정되었어요.");
                } else {
                    showToast(
                        "재산정은 완료됐지만 화면 갱신에 실패했어요.",
                        "error"
                    );
                }

            } catch (error) {
                if (account() === token) {
                    showToast(
                        (saved ? "화면 갱신 실패: " : "재산정 실패: ") +
                        (error?.message || "다시 시도해 주세요."),
                        "error"
                    );
                }

            } finally {
                replanPending = false;
                setReplanning(false);
            }
        }


        // 학습 계획 삭제
        async function deletePlan(id) {

            if (
                document.querySelector(".replan-dialog") ||
                replanPending ||
                !account()
            ) return;

            const token = account();

            const plan = getPlans().find(p => p.id === id);
            if (!plan) return;
            const grouped = plan.serverIds.length > 1;
            if (!await openReplanDialog(
                grouped
                    ? "묶인 목표 전체와 연결된 일정·완료 기록을 삭제하시겠습니까?"
                    : "이 학습 계획을 삭제하시겠습니까?",
                {
                    title: "학습 계획 삭제",
                    windowTitle: "DELETE.EXE",
                    confirmText: "삭제"
                }
            )) return;

            if (
                account() !== token ||
                FG().state.currentGrade !== grade ||
                replanPending ||
                !getPlans().some(p => p.id === id)
            ) return;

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

        // 학습 계획 상태 분류
        function getPlanState(plan) {

            const completed =
                plan.goals.length > 0 &&
                plan.goals.every(
                    goal => goal.status === "COMPLETED"
                );

            if (completed) {
                return "COMPLETED";
            }

            const hasMissed = plan.goals.some(
                goal => missedDays(goal, today).length > 0
            );

            if (hasMissed) {
                return "MISSED";
            }

            if (plan.endDate < today) {
                return "EXPIRED";
            }

            if (plan.startDate > today) {
                return "UPCOMING";
            }

            return "IN_PROGRESS";
        }


        // 학습 계획 표시 우선순위
        const planPriority = {
            MISSED: 0,
            EXPIRED: 1,
            IN_PROGRESS: 2,
            UPCOMING: 3,
            COMPLETED: 4
        };


        // 계급별 학습 계획 정렬
        const gradePlans = savedPlans
            .filter(plan => plan.grade === grade)
            .sort((a, b) => {

                const priority =
                    planPriority[getPlanState(a)] -
                    planPriority[getPlanState(b)];

                if (priority !== 0) {
                    return priority;
                }

                return a.endDate.localeCompare(b.endDate)
                    || Number(a.id) - Number(b.id);
            });


        // 완료 및 미완료 학습 계획 분리
        const activePlans = gradePlans.filter(
            plan => getPlanState(plan) !== "COMPLETED"
        );

        const completedPlans = gradePlans.filter(
            plan => getPlanState(plan) === "COMPLETED"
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

        function renderPlanCard(plan, insideCompleted = false) {

            const state = getPlanState(plan);

            const hasMissed = state === "MISSED";

            const isCompleted = state === "COMPLETED";

            const isAdult = grade === "ADULT";

            const missedCount = plan.goals.reduce(
                (sum, goal) =>
                    sum + missedDays(goal, today).length,
                0
            );

            const statusLabels = {
                MISSED: "미달성 · 재산정 필요",
                EXPIRED: "기간 종료",
                IN_PROGRESS: "진행 중",
                UPCOMING: "시작 예정",
                COMPLETED: "달성 완료"
            };


            // 기존 학습 진행률 계산 유지
            const progress = plan.goals.length
                ? Math.round(
                    plan.goals.reduce((sum, goal) => {

                        const done = goal.dailyPlans.reduce(
                            (n, day) => n + (
                                day.completedAmount ??
                                (day.completed ? day.amount : 0)
                            ),
                            0
                        );

                        return sum + Math.max(
                            0,
                            Math.min(1, done / (goal.amount || 1))
                        );

                    }, 0) / plan.goals.length * 100
                )
                : 0;


            // 카드 제목
            const title = isAdult
                ? "📂 " + plan.category
                : "📚 " + (plan.goals[0]?.subject || "학습");


            // 카드 요약 정보
            const summaryContent = h(
                "div",
                { className: "plan-card-summary" },

                h("div", {
                    className: "plan-card-heading"
                },

                    h("strong", {
                        className: "plan-card-name"
                    }, title),

                    h("span", {
                        className:
                            "plan-status plan-status-" +
                            state.toLowerCase()
                    }, statusLabels[state])
                ),

                h("p", {
                    className: "plan-card-period"
                }, `${plan.startDate} ~ ${plan.endDate}`),

                isAdult
                    ? h("p", {
                        className: "plan-goal-count"
                    }, `학습 목표 ${plan.goals.length}개`)
                    : null,

                h("progress", {
                    max: 100,
                    value: progress,
                    "aria-label": "학습 진행률"
                }),

                h("p", {
                    className: "plan-progress-text"
                }, `진행률 ${progress}%`),

                hasMissed
                    ? h("p", {
                        className: "plan-missed-count"
                    }, `미달성 학습 일정 ${missedCount}건`)
                    : null
            );


            // 개별 목표 및 관리 기능
            const detailContent = h(
                "div",
                { className: "plan-card-details" },

                ...plan.goals.map((goal, index) =>

                    h("p", { key: index },

                        (
                            goal.subject
                                ? `${goal.subject} · ${goal.name}`
                                : goal.name
                        ) +

                        ` — ${goal.amount}${goal.unit}`

                    )
                ),


                // 기존 미달성 일정 재산정 기능 유지
                ...plan.goals.map((goal, index) => {

                    const missed = missedDays(goal, today);

                    if (!missed.length) return null;

                    const expired = plan.endDate < today;

                    const amount = missed.reduce(
                        (sum, day) => sum + day.amount,
                        0
                    );

                    return h("div", {
                        key: `missed-${goal.serverId ?? index}`,
                        className: "plan-recovery"
                    },

                        h("strong", null,
                            "미달성 일정 · " + goal.name
                        ),

                        h("p", null,
                            `${missed.length}일 · ${amount}${goal.unit} 미완료`
                        ),

                        h("p", null,

                            expired
                                ? "마감일이 지났어요. 수정에서 종료일을 연장해 주세요."
                                : "완료 기록은 보존하고 남은 분량을 다시 배정해요."
                        ),

                        expired
                            ? null
                            : h("button", {
                                type: "button",
                                className: "plan-replan-btn",
                                disabled:
                                    replanning ||
                                    goal.serverId == null,

                                onClick: () => replanGoal(goal, plan)

                            }, replanning
                                ? "재산정 중…"
                                : "남은 일정 재산정"
                            )
                    );
                }),


                // 기존 수정 및 삭제 기능 유지
                h("div", {
                    className: "saved-plan-actions"
                },

                    h("button", {
                        type: "button",
                        disabled: replanning,
                        onClick: () => editPlan(plan)
                    }, "수정"),

                    h("button", {
                        type: "button",
                        disabled: replanning,
                        onClick: () => deletePlan(plan.id)
                    }, "삭제")
                )
            );


            const cardClass =
                "saved-plan-card" +
                (hasMissed ? " has-missed-plan" : "") +
                (isCompleted ? " is-completed-plan" : "");


            // 성인: 카테고리 접기 및 펼치기
            if (isAdult && !insideCompleted) {

                return h("details", {

                    key: `${plan.id}-${state}`,

                    className:
                        cardClass + " collapsible-plan-card",

                    open: hasMissed || state === "EXPIRED"
                        ? true
                        : undefined

                },

                    h("summary", {
                        className: "plan-card-toggle"
                    }, summaryContent),

                    detailContent
                );
            }


            // 아기·어린이 및 완료 목록:
            // 별도의 클릭 없이 상세 정보 표시
            return h("div", {
                key: plan.id,
                className: cardClass
            },

                summaryContent,

                detailContent
            );
        }


        // 진행 중인 학습 계획
        const planCards = activePlans.map(
            plan => renderPlanCard(plan)
        );


        // 전체 학습 계획이 완료된 경우
        if (
            activePlans.length === 0 &&
            completedPlans.length > 0
        ) {

            planCards.push(
                h("div", {
                    key: "all-plans-completed",
                    className: "all-plans-completed"
                },

                    h("strong", null, "ALL QUESTS CLEAR!"),

                    h("p", null,
                        "등록된 학습 계획을 모두 완료했어요."
                    )
                )
            );
        }


        // 완료한 학습 계획은 별도 접힌 목록으로 표시
        if (completedPlans.length > 0) {

            planCards.push(

                h("details", {

                    key: "completed-plans",
                    className: "completed-plan-list"

                },

                    h("summary", null,
                        `완료한 학습 계획 ${completedPlans.length}개`
                    ),

                    h("div", {
                        className: "completed-plan-items"
                    },

                        ...completedPlans.map(
                            plan => renderPlanCard(plan, true)
                        )
                    )
                )
            );
        }

        // ========================================
        // 기존 HTML에 React 컴포넌트 삽입
        // ========================================

        // 화면에 없는 자리(예: 어른 화면의 날짜별 미리보기)는 건너뛴다. 없는 곳에 그리면 컴포넌트 전체가 멈춘다.
        const portal = (content, target) => target ? ReactDOM.createPortal(content, target) : null;

        return h(

            React.Fragment,

            null,

            portal(

                h(window.FocusGrowCalendar, {

                    startDate,

                    endDate,

                    excludedDates,

                    onToggleDate: toggleDate,
                    bounds: { min: find("StartDate").min || FG().getStudyDateKey(), max: find("StartDate").max || find("EndDate").max || "" },
                    onSelectRange: next => {
                        cancelAiAnalysis();
                        find("StartDate").value = next.startDate;
                        find("EndDate").value = next.endDate;
                        setExcludedDates(next.excludedDates);
                        syncForm();
                    }

                }),

                find("CalendarMount")

            ),

            portal(

                preview.length

                    ? preview

                    : h("p", {

                        className: "plan-empty"

                    }, "학습량과 날짜를 입력해 주세요."),

                find("DailyPlanList")

            ),

            portal(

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
