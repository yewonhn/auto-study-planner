
// ========================================
// FocusGrow React 오늘의 학습 목표
// 로컬 UI 테스트용
// ========================================

(function () {

    const h = React.createElement;
    const { useState, useEffect } = React;

    const manager = window.FocusGrowGoalManager;


    // 오늘 날짜 구하기
    function getTodayKey() {

        const date = new Date();

        const year = date.getFullYear();

        const month = String(
            date.getMonth() + 1
        ).padStart(2, "0");

        const day = String(
            date.getDate()
        ).padStart(2, "0");

        return `${year}-${month}-${day}`;

    }


    // 현재 사용자 계급
    function getGrade() {

        return localStorage.getItem(
            "focusGrowPreviewGrade"
        );

    }


    // 오늘의 학습 목표 불러오기
    function getTodayGoals(plans) {

        const today = getTodayKey();
        const grade = getGrade();

        return plans
            .filter(plan => plan.grade === grade)
            .flatMap(plan =>

                plan.goals.flatMap((goal, index) =>

                    goal.dailyPlans

                        .filter(day =>

                            day.date === today &&
                            day.amount > 0

                        )

                        .map(day => ({

                            planId: plan.id,

                            goalIndex: index,

                            grade: plan.grade,

                            category: plan.category,

                            subject: goal.subject,

                            name: goal.name,

                            date: day.date,

                            amount: day.amount,

                            unit: goal.unit,

                            completed: day.completed

                        }))

                )

            );

    }


    // 학습 목표 완료 상태 변경
    function toggleGoal(goal, completed) {

        const plans = manager.getPlans();

        const plan = plans.find(
            item => item.id === goal.planId
        );

        const dailyPlan = plan
            ?.goals[goal.goalIndex]
            ?.dailyPlans.find(
                item => item.date === goal.date
            );

        if (!dailyPlan) return;

        dailyPlan.completed = completed;

        manager.savePlans(plans);

        if (completed) {

            showToast("🎉 학습 목표 달성!", "reward");

        } else {

            showToast("학습 목표 완료 취소");

        }

    }


    // 개별 학습 목표 컴포넌트
    function GoalItem({ goal }) {

        return h("div", {

            className: "task" +
                (goal.completed ? " completed" : "")

        },

            h("input", {

                type: "checkbox",

                checked: goal.completed,

                "aria-label": goal.name + " 완료",

                onChange: event =>

                    toggleGoal(
                        goal,
                        event.target.checked
                    )

            }),

            h("div", {

                className: "task-info"

            },

                h("div", {

                    className: "task-name"

                }, goal.subject),

                h("div", {

                    className: "task-time"

                }, goal.name)

            ),

            h("span", {

                className: "tag"

            }, `${goal.amount}${goal.unit}`)

        );

    }


    // 성인 카테고리 컴포넌트
    function CategoryItem({ category, goals }) {

        const completedCount = goals.filter(
            goal => goal.completed
        ).length;

        const allCompleted = goals.every(
            goal => goal.completed
        );

        return h("div", {

            className: "adult-category-card"

        },

            h("div", {

                className: "adult-category-header"

            },

                h("input", {

                    type: "checkbox",

                    checked: allCompleted,

                    disabled: true,

                    "aria-label": category + " 전체 완료"

                }),

                h("strong", null,

                    "📂 " + category

                ),

                h("span", null,

                    `${completedCount}/${goals.length}`

                )

            ),

            h("progress", {

                className: "category-progress",

                max: goals.length,

                value: completedCount

            }),

            ...goals.map(goal =>

                h(GoalItem, {

                    key: `${goal.planId}-${goal.goalIndex}`,

                    goal: goal

                })

            ),

            allCompleted

                ? h("p", {

                    className: "category-completed"

                }, "🎉 오늘의 카테고리 목표 달성!")

                : null

        );

    }


    // 오늘의 목표 전체 컴포넌트
    function TodayGoals() {

        const [plans, setPlans] = useState(
            manager.getPlans
        );


        // 목표 변경 시 React 화면 자동 갱신
        useEffect(() => {

            function refresh() {

                setPlans(manager.getPlans());

            }

            window.addEventListener(
                "focusgrow:plans-changed",
                refresh
            );

            window.addEventListener(
                "focusgrow:rank-changed",
                refresh
            );

            return () => {

                window.removeEventListener(
                    "focusgrow:plans-changed",
                    refresh
                );

                window.removeEventListener(
                    "focusgrow:rank-changed",
                    refresh
                );

            };

        }, []);


        const goals = getTodayGoals(plans);

        const completedCount = goals.filter(
            goal => goal.completed
        ).length;


        // 홈 화면 완료 목표 개수 갱신
        useEffect(() => {

            document.getElementById(
                "completedCount"
            ).textContent = completedCount;

            document.getElementById(
                "totalCount"
            ).textContent = goals.length;

        }, [completedCount, goals.length]);


        // 오늘 등록된 목표가 없는 경우
        if (goals.length === 0) {

            return h("p", {

                className: "plan-empty"

            }, "오늘 등록된 학습 목표가 없어요.");

        }


        // 성인: 카테고리별 목표 분류
        if (getGrade() === "ADULT") {

            const categories = new Map();

            goals.forEach(goal => {

                const category =
                    goal.category || "기타";

                if (!categories.has(category)) {

                    categories.set(category, []);

                }

                categories.get(category).push(goal);

            });

            return h(

                React.Fragment,

                null,

                ...Array.from(categories.entries())
                    .map(([category, categoryGoals]) =>

                        h(CategoryItem, {

                            key: category,

                            category: category,

                            goals: categoryGoals

                        })

                    )

            );

        }


        // 아기와 어린이: 개별 목표 표시
        return h(

            React.Fragment,

            null,

            ...goals.map(goal =>

                h(GoalItem, {

                    key: `${goal.planId}-${goal.goalIndex}`,

                    goal: goal

                })

            )

        );

    }


    // 외부 JavaScript에서 사용할 기능
    let root = null;

    window.FocusGrowTodayGoals = {

        mount() {

            if (root) return;

            const container =
                document.getElementById("taskList");

            root = ReactDOM.createRoot(container);

            root.render(h(TodayGoals));

        },

        refresh() {

            window.dispatchEvent(
                new Event("focusgrow:rank-changed")
            );

        },

        getCompletedCount() {

            return manager.getPlans()

                .filter(plan => plan.grade === getGrade())

                .flatMap(plan => plan.goals)

                .flatMap(goal => goal.dailyPlans)

                .filter(day =>

                    day.completed &&
                    day.amount > 0

                ).length;

        }

    };

})();
