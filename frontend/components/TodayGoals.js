
// ========================================
// FocusGrow React 오늘의 학습 목표
// 로컬 UI 테스트용
// ========================================

(function () {

    const h = React.createElement;
    const { useState, useEffect } = React;

    const manager = window.FocusGrowGoalManager;


    // 현재 사용자 계급
    function getGrade() {

        return window.FocusGrow?.state?.currentGrade;

    }


    // 오늘의 학습 목표 불러오기
    function getTodayGoals(plans) {

        const today = window.FocusGrow.getStudyDateKey();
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

                            scheduleId: day.scheduleId,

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

    // 과거 미달성 학습 일정 조회
    function getMissedGoals(plans) {
        const today = window.FocusGrow.getStudyDateKey();
        const grade = getGrade();

        return plans
            .filter(plan => plan.grade === grade)
            .flatMap(plan => plan.goals)
            .filter(goal => goal.status === "IN_PROGRESS")
            .flatMap(goal =>
                goal.dailyPlans.filter(day =>
                    !day.completed &&
                    day.amount > 0 &&
                    day.date < today
                )
            );
    }


// 중복 완료 요청 방지
const pendingGoals = new Set();

// 학습 목표 완료 상태 변경
async function toggleGoal(goal, checked) {

    const FG = window.FocusGrow;

    if (!FG?.state?.isLoggedIn ||
        !checked ||
        goal.completed) {
        return;
    }

    if (goal.scheduleId == null) {

        FG.showToast(
            "학습 일정 정보를 확인해 주세요.",
            "error"
        );

        return;
    }

    const token = FG.getAccessToken();
    const key = `${token}:${goal.scheduleId}`;

    if (pendingGoals.has(key)) return;

    pendingGoals.add(key);

    window.FocusGrowTodayGoals.refresh();

    try {

        // 서버에 완료 요청
        await FG.goalApi.complete(goal.scheduleId);

        if (token !== FG.getAccessToken()) return;

        // 서버에서 최신 학습 계획 불러오기

        await manager.refreshServer();

        if (token !== FG.getAccessToken()) return;

        // 서버에서 완료 상태가 확인된 일정
        const completed = manager.getPlans().some(plan =>
            plan.goals.some(item =>
                item.dailyPlans.some(day =>
                    String(day.scheduleId) === String(goal.scheduleId)
                    && day.completed
                )
            )
        );

        // 공부방 보상 지급
        const userId = FG.state.currentUserId;

        if (completed && userId != null) {
            try {
                if (typeof unlockNextReward === "function") {
                    unlockNextReward(
                        userId,
                        "schedule-" + goal.scheduleId
                    );

                    renderRoomRewards(userId);
                }
            } catch (error) {
                console.error("[FocusGrow] 보상 지급 실패:", error);
            }
        }

        FG.showToast("학습 목표를 완료했어요!", "success");


    } catch (error) {

        console.error(
            "[FocusGrow] 목표 완료 실패:",
            error
        );

        if (token === FG.getAccessToken()) {

            FG.showToast(
                error.message || "목표 완료에 실패했어요.",
                "error"
            );

            await manager.refreshServer();
        }

    } finally {

        pendingGoals.delete(key);

        window.FocusGrowTodayGoals.refresh();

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

                disabled:
                    goal.completed ||
                    goal.scheduleId == null ||
                    pendingGoals.has(
                        `${window.FocusGrow.getAccessToken()}:${goal.scheduleId}`
                    ),

                title: goal.completed
                    ? "완료된 학습 목표"
                    : "학습 목표 완료하기",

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

                }, goal.subject || goal.name),

                h("div", {

                    className: "task-time"

                }, goal.subject ? goal.name : "")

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

        const remainingGoals = goals.filter(
            goal => !goal.completed
        );

        // 모두 완료한 카테고리는 기본 목록에서 숨김
        if (remainingGoals.length === 0) {
            return null;
        }

        return h("div", {
            className: "adult-category-card"
        },

            h("div", {
                className: "adult-category-header"
            },

                h("input", {
                    type: "checkbox",
                    checked: false,
                    disabled: true,
                    "aria-label": category + " 전체 완료"
                }),

                h("strong", null, "📂 " + category),

                h("span", null,
                    `${completedCount}/${goals.length}`
                )
            ),

            h("progress", {
                className: "category-progress",
                max: goals.length,
                value: completedCount
            }),

            ...remainingGoals.map(goal =>
                h(GoalItem, {
                    key: String(
                        goal.scheduleId ??
                        `${goal.planId}-${goal.goalIndex}-${goal.date}`
                    ),
                    goal: goal
                })
            )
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

                setPlans([...manager.getPlans()]);

            }

            window.addEventListener(
                "focusgrow:plans-changed",
                refresh
            );

            window.addEventListener(
                "focusgrow:rank-changed",
                refresh
            );

            let rolloverTimer;
            let disposed = false;

            function scheduleRollover() {

                if (disposed) return;

                const date = window.FocusGrow.getStudyDateKey();
                const nextReset = Date.parse(date + "T19:00:00Z");

                rolloverTimer = setTimeout(async () => {

                    try {

                        if (window.FocusGrow?.state?.isLoggedIn) {
                            await manager.refreshServer();
                        }

                    } catch (error) {

                        console.error(
                            "[FocusGrow] 학습일 갱신 실패:",
                            error
                        );

                    } finally {

                        if (!disposed) {
                            refresh();
                            scheduleRollover();
                        }

                    }

                }, Math.max(1000, nextReset - Date.now()));

            }

            scheduleRollover();

            return () => {
                disposed = true;
                clearTimeout(rolloverTimer);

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


        // 오늘의 완료 및 미완료 일정 분리
        const remainingGoals = goals.filter(
            goal => !goal.completed
        );

        const completedGoals = goals.filter(
            goal => goal.completed
        );

        // 과거 미달성 일정 조회
        const missedGoals = getMissedGoals(plans);

        const isAdult = getGrade() === "ADULT";
        const isBaby = getGrade() === "BABY";

        // 학습 일정 고유 키
        function goalKey(goal) {
            return String(
                goal.scheduleId ??
                `${goal.planId}-${goal.goalIndex}-${goal.date}`
            );
        }

        // 성인 카테고리별 학습 목표 분류
        const categories = new Map();

        if (isAdult) {

            goals.forEach(goal => {

                const category = goal.category || "기타";

                if (!categories.has(category)) {
                    categories.set(category, []);
                }

                categories.get(category).push(goal);
            });
        }

        // 오늘의 학습 일정 표시
        let activeContent;

        if (goals.length === 0) {

            activeContent = h("p", {
                className: "plan-empty"
            }, "오늘 등록된 학습 목표가 없어요.");

        } else if (remainingGoals.length === 0) {

            // 오늘의 모든 학습 일정 완료
            activeContent = h("div", {
                className: "quest-clear"
            },

                h("strong", {
                    className: "quest-clear-title"
                }, "QUEST CLEAR!"),

                h("p", null,
                    "오늘의 학습을 모두 완료했어요!"
                ),

                h("small", null,
                    `${completedGoals.length}/${goals.length} 완료`
                )
            );

        } else if (isAdult) {

            // 성인: 카테고리별 미완료 일정 표시
            activeContent = Array.from(categories.entries())
                .filter(([, categoryGoals]) =>
                    categoryGoals.some(goal => !goal.completed)
                )
                .map(([category, categoryGoals]) =>
                    h(CategoryItem, {
                        key: category,
                        category: category,
                        goals: categoryGoals
                    })
                );

        } else if (isBaby) {

    // 아기 계급 전용 작은 퀘스트
    activeContent = h("div", {

        className: "baby-focus-quest"

    },

        h("strong", {

            className: "baby-focus-quest-title"

        }, "오늘의 작은 퀘스트"),

        ...remainingGoals.map(goal =>
            h(GoalItem, {
                key: goalKey(goal),
                goal: goal
            })
        ),

        h("p", {

            className: "baby-focus-message"

        }, "한 번에 전부 끝내지 않아도 괜찮아요. " +
           "조금씩 시작해 보세요!")

    );

} else {

    // 어린이: 기존 미완료 일정 표시
    activeContent = remainingGoals.map(goal =>
        h(GoalItem, {
            key: goalKey(goal),
            goal: goal
        })
    );
}

        // 완료한 학습 목록
        const completedContent = completedGoals.length > 0

            ? h("details", {
                className: "completed-quest-list",
                key: window.FocusGrow.getStudyDateKey()
            },

                h("summary", null,
                    `완료한 학습 ${completedGoals.length}개`
                ),

                h("div", {
                    className: "completed-quest-items"
                },

                    ...completedGoals.map(goal =>
                        h("div", {
                            key: goalKey(goal)
                        },

                            isAdult
                                ? h("small", {
                                    className: "completed-category-label"
                                }, goal.category || "기타")
                                : null,

                            h(GoalItem, {
                                goal: goal
                            })
                        )
                    )
                )
            )

            : null;


        // 다시 도전할 학습 일정 안내
        const missedContent = missedGoals.length > 0

            ? h("div", {
                className: "missed-quest-notice"
            },

                h("strong", {
                    className: "missed-quest-title"
                }, `다시 도전할 학습 ${missedGoals.length}건`),

                h("p", null,
                    "아직 남아 있는 학습 일정이 있어요. " +
                    "남은 계획을 다시 나눠 보세요."
                ),

                h("button", {
                    type: "button",
                    className: "missed-quest-btn",

                    onClick: () => {
                        window.FocusGrow.showPage("goal");
                    }

                }, "다시 도전할 계획 확인하기 →")
            )

            : null;

        // 최종 화면 출력
        return h(
            React.Fragment,
            null,

            activeContent,
            completedContent,
            missedContent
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


