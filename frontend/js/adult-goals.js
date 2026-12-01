const FocusGrowAdultGoals = (() => {
    const byId = id => document.getElementById(id);
    const dayMs = 86_400_000;
    let loading;
    let navigation = 0;
    let account;
    let page;
    let resetForm;
    let selectTab;
    let save;

    async function groupingId(label) {
        const normalized = label.normalize("NFKC").toLowerCase();
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalized));
        return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    }

    function initialize() {
        const form = byId("adultGoalForm");
        const items = byId("adultGoalItems");
        const template = items.firstElementChild.cloneNode(true);
        const start = byId("adultStartDate");
        const end = byId("adultEndDate");
        const saveButton = byId("adultGoalSaveBtn");
        const excluded = new Set();
        const date = document.createElement("input");
        date.type = "date";
        date.setAttribute("aria-label", "제외할 날짜");
        const excludedList = document.createElement("div");
        byId("adultCalendarMount").append(date, excludedList);
        date.addEventListener("change", () => {
            if (date.value && date.value >= start.value && date.value <= end.value) {
                if (excluded.has(date.value)) excluded.delete(date.value);
                else excluded.add(date.value);
            }
            date.value = "";
            renderPreview();
        });

        function renderPreview() {
            date.min = start.value;
            date.max = end.value;
            const total = (Date.parse(end.value) - Date.parse(start.value)) / dayMs + 1;
            const days = Number.isInteger(total) && total > 0 && total <= 3650 ? total : 0;
            date.disabled = !days;
            for (const value of excluded) {
                if (!days || value < start.value || value > end.value) excluded.delete(value);
            }
            excludedList.replaceChildren(...[...excluded].sort().map(value => {
                const button = document.createElement("button");
                button.type = "button";
                button.textContent = value + " 제외 해제";
                button.addEventListener("click", () => {
                    excluded.delete(value);
                    renderPreview();
                });
                return button;
            }));
            const available = days - excluded.size;
            byId("adultTotalDays").textContent = days + "일";
            byId("adultExcludedDays").textContent = excluded.size + "일";
            byId("adultStudyDays").textContent = available + "일";
            byId("adultDailyAmount").textContent = available ? "목표별 하루 평균 학습량" : "공부 날짜를 확인해 주세요.";
            byId("adultDailyPlanList").replaceChildren(...Array.from(items.children).flatMap(row => {
                const amount = row.querySelector(".adult-goal-amount").valueAsNumber;
                if (!available || !Number.isInteger(amount) || amount < 1) return [];
                const line = document.createElement("p");
                const title = row.querySelector(".adult-goal-name").value.trim() || "학습 목표";
                const unit = row.querySelector(".adult-goal-unit").value;
                line.textContent = `${title} · 하루 평균 ${Number((amount / available).toFixed(2))}${unit}`;
                return [line];
            }));
        }

        function updateRemoveButtons() {
            for (const row of items.children) {
                row.querySelector(".adult-remove-goal-btn").hidden = items.children.length === 1;
            }
        }

        byId("adultAddGoalBtn").addEventListener("click", () => {
            items.append(template.cloneNode(true));
            updateRemoveButtons();
        });
        items.addEventListener("click", event => {
            if (!event.target.matches(".adult-remove-goal-btn") || items.children.length <= 1) return;
            event.target.closest(".adult-goal-item").remove();
            updateRemoveButtons();
            renderPreview();
        });
        form.addEventListener("input", renderPreview);
        selectTab = saved => {
            form.hidden = saved;
            byId("adultMyPlansSection").hidden = !saved;
            byId("adultNewPlanTab").classList.toggle("active", !saved);
            byId("adultMyPlansTab").classList.toggle("active", saved);
        };
        resetForm = () => {
            form.reset();
            items.replaceChildren(template.cloneNode(true));
            const today = getLocalDateKey(new Date());
            start.value = today;
            end.value = today;
            excluded.clear();
            renderPreview();
            selectTab(false);
        };
        byId("adultNewPlanTab").addEventListener("click", () => selectTab(false));
        byId("adultMyPlansTab").addEventListener("click", () => selectTab(true));
        byId("adultAddCategoryBtn").addEventListener("click", resetForm);
        form.addEventListener("submit", async event => {
            event.preventDefault();
            if (saveButton.disabled || !save) return;
            const submit = save;
            saveButton.disabled = true;
            try {
                const category = byId("adultCategory").value.trim();
                const categoryId = await groupingId(category);
                const plans = await Promise.all(Array.from(items.children, async row => {
                    const subject = row.querySelector(".adult-goal-subject").value.trim();
                    const name = row.querySelector(".adult-goal-name").value.trim();
                    if (!category || !subject || !name) throw new Error("카테고리, 과목, 학습 목표를 입력해 주세요.");
                    return {
                        categoryId, description: category, subjectId: await groupingId(subject),
                        title: `${subject} · ${name}`, startDate: start.value, endDate: end.value,
                        totalAmount: row.querySelector(".adult-goal-amount").valueAsNumber,
                        unit: row.querySelector(".adult-goal-unit").value, excludedDates: [...excluded]
                    };
                }));
                await submit(plans);
            } catch (error) {
                if (save === submit) FocusGrowPlanning.showError(error);
            } finally {
                saveButton.disabled = false;
            }
        });
        resetForm();
    }

    async function loadPage() {
        const response = await fetch("goals/adult.html");
        if (!response.ok) throw new Error("성인 목표 설정 화면을 불러올 수 없습니다.");
        const documentFragment = new DOMParser().parseFromString(await response.text(), "text/html");
        page = documentFragment.getElementById("adultGoalPage");
        if (!page) throw new Error("성인 목표 설정 화면을 찾을 수 없습니다.");
        byId("goalPage").after(page);
        initialize();
        return page;
    }

    function renderPlans(goals) {
        const categories = new Map();
        for (const goal of goals) {
            if (!goal.categoryId) continue;
            if (!categories.has(goal.categoryId)) categories.set(goal.categoryId, []);
            categories.get(goal.categoryId).push(goal);
        }
        byId("adultCategoryCount").textContent = categories.size;
        byId("adultSavedPlanCount").textContent = `총 ${categories.size}개`;
        byId("adultSavedPlanList").replaceChildren(...Array.from(categories.values(), group => {
            const section = document.createElement("section");
            section.className = "saved-plan-card";
            const title = document.createElement("h4");
            title.textContent = group[0].description || group[0].categoryId;
            section.append(title);
            for (const goal of group) {
                const line = document.createElement("p");
                line.textContent = `${goal.title} · ${goal.progress}%`;
                section.append(line);
            }
            return section;
        }));
    }

    async function open({ request, refresh, showError, userId }) {
        const visit = ++navigation;
        try {
            loading ??= loadPage().catch(error => { loading = null; throw error; });
            const adultPage = await loading;
            if (visit !== navigation) return;
            if (account !== userId) resetForm();
            account = userId;
            adultPage.hidden = false;
            save = async plans => {
                if (account !== userId || FocusGrowPlanning.userId() !== userId) return;
                await request("/goals/category-plans", { method: "POST", body: plans });
                if (account !== userId) return;
                resetForm();
                selectTab(true);
                showToast("학습 계획이 저장됐어요.");
                await Promise.all([refresh(), request("/goals").then(goals => {
                    if (account === userId) renderPlans(goals);
                })]);
            };
            const goals = await request("/goals");
            if (visit === navigation) renderPlans(goals);
        } catch (error) {
            if (visit === navigation) showError(error);
        }
    }

    function hide() {
        navigation++;
        if (page) page.hidden = true;
    }

    function reset() {
        hide();
        account = null;
        save = null;
        if (page) {
            resetForm();
            renderPlans([]);
        }
    }

    return { open, hide, reset };
})();
