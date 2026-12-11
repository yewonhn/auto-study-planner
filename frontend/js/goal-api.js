(function () {
    "use strict";

    const FG = window.FocusGrow;

    FG.goalApi = {

        // 전체 목표 조회
        getAll() {
            return FG.apiRequest("/goals");
        },

        // 목표 상세 조회
        get(goalId) {
            return FG.apiRequest(`/goals/${goalId}`);
        },

        // 단일 목표 등록
        create(body) {
            return FG.apiRequest("/goals", {
                method: "POST",
                body
            });
        },

        // 성인 카테고리별 목표 등록
        createCategoryPlans(plans) {
            return FG.apiRequest("/goals/category-plans", {
                method: "POST",
                body: plans
            });
        },

        // 목표 수정
        update(goalId, body) {
            return FG.apiRequest(`/goals/${goalId}`, {
                method: "PATCH",
                body
            });
        },

        updateCategoryPeriod(goalId, body) {
            return FG.apiRequest(`/goals/${encodeURIComponent(goalId)}/category-period`, {
                method: "PATCH",
                body
            });
        },

        // 목표 삭제
        remove(goalId) {
            return FG.apiRequest(`/goals/${goalId}`, {
                method: "DELETE"
            });
        },

        // 자연어 학습 목표 AI 분석 (DB 저장 없음)
        analyzeWithAI(prompt, grade, signal) {
            return FG.apiRequest("/ai/goals/analyze", {
                method: "POST",
                body: { prompt, grade },
                signal
            });
        },

        // 오늘의 학습 일정
        getToday() {
            return FG.apiRequest("/schedules/today");
        },

        // 학습 일정 완료 처리
        complete(scheduleId) {
            return FG.apiRequest(
                `/schedules/${encodeURIComponent(scheduleId)}/complete`,
                {
                    method: "PATCH"
                }
            );
        },

        // 목표별 학습 일정
        getSchedules(goalId) {
            return FG.apiRequest(
                `/schedules/goal/${goalId}`
            );
        },

        // 일정 재분배
        replan(goalId, completedAmounts) {
            return FG.apiRequest(
                `/schedules/replan/${goalId}`,
                {
                    method: "POST",
                    body: { completedAmounts }
                }
            );
        }

    };

    console.log("[FocusGrow] goal-api.js 로딩 완료");

})();
