const FocusGrowGoalCalendar = (() => {
    const byId = id => document.getElementById(id);
    const maxDays = 3650;
    const dayMs = 86_400_000;
    let month = new Date();
    let excluded = new Set();
    let editing = false;

    function planDates() {
        const start = Date.parse(byId("goalStart").value);
        const end = Date.parse(byId("goalEnd").value);
        const days = (end - start) / dayMs + 1;
        if (!Number.isSafeInteger(days) || days < 1 || days > maxDays) return [];
        return Array.from({ length: days }, (_, index) =>
            new Date(start + index * dayMs).toISOString().slice(0, 10)
        );
    }

    function renderCalendar(dates) {
        byId("calendarMonth").textContent = `${month.getFullYear()}년 ${month.getMonth() + 1}월`;
        const first = new Date(month.getFullYear(), month.getMonth(), 1);
        const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
        const cells = [];
        for (let i = 0; i < first.getDay(); i++) {
            const empty = document.createElement("div");
            empty.className = "calendar-empty";
            cells.push(empty);
        }
        for (let day = 1; day <= last.getDate(); day++) {
            const date = getLocalDateKey(new Date(month.getFullYear(), month.getMonth(), day, 12));
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = day;
            button.className = "calendar-day";
            button.disabled = !dates.has(date);
            button.setAttribute("aria-label", date);
            button.classList.toggle("in-range", !button.disabled);
            button.classList.toggle("excluded", excluded.has(date));
            button.setAttribute("aria-pressed", String(excluded.has(date)));
            button.addEventListener("click", () => {
                if (excluded.has(date)) excluded.delete(date);
                else excluded.add(date);
                refresh();
                byId("planCalendar").querySelector(`[aria-label="${date}"]`)?.focus();
            });
            cells.push(button);
        }
        byId("planCalendar").replaceChildren(...cells);
    }

    function renderPreview(dates) {
        const available = [...dates].filter(date => !excluded.has(date));
        const count = available.length;
        byId("totalDays").textContent = dates.size + "일";
        byId("excludedDays").textContent = excluded.size + "일";
        byId("studyDays").textContent = count + "일";
        const preview = byId("dailyPlanList");
        preview.replaceChildren();

        const total = byId("goalAmount").valueAsNumber;
        if (!count || !Number.isSafeInteger(total) || total < 1 || total > 2_147_483_647) {
            byId("dailyAmount").textContent = "학습량과 공부 날짜를 확인해 주세요.";
            return;
        }
        if (editing) {
            byId("dailyAmount").textContent = "저장하면 완료 기록을 기준으로 남은 분량을 다시 배정해요.";
            return;
        }

        const unit = byId("goalUnit").value;
        const base = Math.floor(total / count);
        const extra = total % count;
        const extraStart = count - extra;
        byId("dailyAmount").textContent = `하루 평균 ${Number((total / count).toFixed(2))}${unit}`;
        const firstAllocatedDay = base === 0 ? extraStart : 0;
        const rows = available.slice(firstAllocatedDay).map((date, index) => {
            const row = document.createElement("div");
            row.className = "daily-plan-item";
            const day = document.createElement("span");
            day.textContent = date;
            const amount = document.createElement("strong");
            amount.textContent = `${base + Number(index + firstAllocatedDay >= extraStart)}${unit}`;
            row.append(day, amount);
            return row;
        });
        preview.replaceChildren(...rows);
    }

    function refresh() {
        const dates = new Set(planDates());
        excluded = new Set([...excluded].filter(date => dates.has(date)));
        renderCalendar(dates);
        renderPreview(dates);
    }

    function setPlan(dates = [], isEditing = false) {
        excluded = new Set(dates);
        editing = isEditing;
        const start = byId("goalStart").value;
        month = start ? new Date(start + "T12:00:00") : new Date();
        byId("goalEnd").min = start;
        refresh();
    }

    function stepMonth(amount) {
        month = new Date(month.getFullYear(), month.getMonth() + amount, 1);
        renderCalendar(new Set(planDates()));
    }

    function selectTab(saved) {
        byId("goalForm").hidden = saved;
        byId("myPlansSection").hidden = !saved;
        byId("newPlanTab").classList.toggle("active", !saved);
        byId("myPlansTab").classList.toggle("active", saved);
    }

    function initialize() {
        byId("newPlanTab").addEventListener("click", () => selectTab(false));
        byId("myPlansTab").addEventListener("click", () => selectTab(true));
        byId("prevMonthBtn").addEventListener("click", () => stepMonth(-1));
        byId("nextMonthBtn").addEventListener("click", () => stepMonth(1));
        byId("goalStart").addEventListener("change", () => {
            const start = byId("goalStart").value;
            if (start && byId("goalEnd").value < start) byId("goalEnd").value = start;
            setPlan(excluded, editing);
        });
        byId("goalEnd").addEventListener("change", refresh);
        byId("goalAmount").addEventListener("input", refresh);
        byId("goalUnit").addEventListener("change", refresh);
    }

    return { initialize, setPlan, selectTab, excludedDates: () => [...excluded].sort() };
})();
