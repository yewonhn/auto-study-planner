(function () {
    "use strict";

    const FG = window.FocusGrow;
    let ownerToken = null;
    let roomUserId = null;
    let character = null;
    let summary = null;
    let requestId = 0;
    let initialized = false;

    function syncOwner() {
        const token = FG.state.isLoggedIn ? (FG.getAccessToken() || null) : null;
        if (ownerToken !== token) {
            ownerToken = token;
            roomUserId = null;
            character = null;
            summary = null;
            requestId++;
        }
    }

    // 인증 토큰 자체를 보상 저장 키로 사용하지 않는다.
    FG.getRoomRewardUserId = function () {
        syncOwner();
        return roomUserId;
    };

    async function getRoomUserId() {
        if (roomUserId != null) return roomUserId;
        try {
            // 이전 planning.js에서 확인한 사용자 조회 API.
            const me = await FG.apiRequest("/users/me");
            const id = me?.userId;
            return (typeof id === "string" && id.trim()) ||
                   (typeof id === "number" && Number.isFinite(id)) ? id : null;
        } catch (error) {
            console.warn("공부방 사용자 ID 조회 실패:", error);
            return null;
        }
    }

    FG.refreshServerStats = async function () {
        syncOwner();
        // 계정이 바뀌면 이전 계정의 공부방을 우선 숨긴다.
        FG.updateRoomItems?.();
        if (!FG.state.isLoggedIn || !ownerToken) return;

        const token = ownerToken;
        const id = ++requestId;
        try {
            const [characterData, recordData, userId] = await Promise.all([
                FG.apiRequest("/character"),
                FG.apiRequest("/records"),
                getRoomUserId()
            ]);
            if (id !== requestId || token !== FG.getAccessToken() || !FG.state.isLoggedIn) return;

            // 첫 조회(로그인/새로고침)는 알림 없이 현재 레벨을 복원한다.
            const previousLevel = character == null ? null : Number(character.level);
            character = characterData;
            summary = recordData;
            roomUserId = userId;

            FG.updateExperience(false);
            const currentLevel = FG.growthState.level;
            if (Number.isFinite(previousLevel) && previousLevel >= 1 && currentLevel > previousLevel) {
                FG.showLevelUpModal?.(currentLevel, []);
            }

            FG.renderStudyRecords();
            FG.updateMyPage();
            window.dispatchEvent(new Event("focusgrow:records-changed"));
        } catch (error) {
            console.error("서버 학습 정보 조회 실패:", error);
        }
    };

    FG.initServerStats = function () {
        if (initialized) return;
        initialized = true;

        // 서버가 결정한 경험치와 레벨만 사용한다.
        FG.calculateGrowth = function () {
            syncOwner();
            const totalExp = Number(character?.experience) || 0;
            const level = Number(character?.level) || 1;
            FG.growthState = {
                completedCount: FG.getCompletedGoalCount(),
                taskExp: 0,
                studyExp: totalExp,
                totalExp,
                currentExp: totalExp % FG.MAX_EXP,
                level,
                levelName: FG.levelNames[level] || "공부 마스터 👑"
            };
            return FG.growthState;
        };

        FG.addStudyExp = function () { return FG.refreshServerStats(); };
        FG.getStudyExp = function () {
            syncOwner();
            return Number(character?.experience) || 0;
        };
        // 기존 공용 localStorage 최고 레벨 기록으로 알림을 판단하지 않는다.
        // 레벨업 알림은 위 서버 응답 비교에서만 발생한다.
        FG.checkLevelUp = function () { return false; };

        FG.getStudyRecords = function () {
            syncOwner();
            return (summary?.records || []).map(record => ({
                date: record.date,
                seconds: Number(record.studyTime || 0) * 60,
                completedCount: Number(record.completedCount || 0)
            }));
        };
        FG.getTotalStudySeconds = function () {
            syncOwner();
            return Number(summary?.totalStudyTime || 0) * 60;
        };
        FG.getCompletedGoalCount = function () {
            syncOwner();
            return Number(summary?.completedGoals || 0);
        };
        FG.getCompletedGoalsForDate = function (date) {
            const record = FG.getStudyRecords().find(item => item.date === date);
            return record?.completedCount || 0;
        };

        // 기존 레벨 기준의 아이템 해금 함수는 더 이상 덮어쓰지 않는다.
        const originalShowPage = FG.showPage;
        FG.showPage = function (pageName, ...args) {
            syncOwner();
            const result = originalShowPage.call(this, pageName, ...args);
            FG.updateRoomItems?.(pageName === "home");
            if (["home", "record", "my", "ranking"].includes(pageName)) FG.refreshServerStats();
            return result;
        };

        const originalStopTimer = FG.stopTimer;
        FG.stopTimer = async function (...args) {
            const result = await originalStopTimer.apply(this, args);
            if (typeof result === "number" && result >= 0) {
                await FG.refreshServerStats();
                // 기존 GoalManager의 서버 일정 목록도 새로 조회한다.
                await window.FocusGrowGoalManager?.refreshServer?.();
                window.FocusGrowTodayGoals?.refresh();
            }
            return result;
        };

        window.addEventListener("focusgrow:plans-changed", () => FG.refreshServerStats());
        console.log("[FocusGrow] 서버 학습 정보 연동 완료");
    };
})();
