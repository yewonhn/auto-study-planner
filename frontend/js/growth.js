// ========================================
// FocusGrow 경험치 및 성장 시스템
// 공부방 보상은 room-rewards.js에서 관리
// ========================================
(function () {
    "use strict";

    const FG = window.FocusGrow;
    const $ = FG.$;
    let initialized = false;
    let studyExp = 0;
    let lastRoomUser;

    FG.EXP_PER_TASK = 20;
    FG.MAX_EXP = 100;

    FG.growthState = {
    totalExp: 0,
    currentExp: 0,
    level: 1,
    levelName: "🌱 새싹"
};

FG.levelNames = {
    1: "🌱 새싹",
    2: "🌿 성장 중",
    3: "📖 집중 달인",
    4: "🏅 공부 고수"
};

// 레벨별 공통 칭호 조회
FG.getLevelName = function (level) {
    return FG.levelNames[level] || "👑 공부 마스터";
};

    // 이전 레벨별 창문/조명/고양이/화분 보상 폐기.
    // 다른 기존 모듈과의 호환을 위해 공개 이름은 유지한다.
    FG.roomUnlocks = [];

    FG.loadStudyExp = function () {
        const savedExp = Number(FG.readText(FG.storageKeys.studyExp, "0"));
        studyExp = Number.isFinite(savedExp) && savedExp >= 0 ? savedExp : 0;
        return studyExp;
    };
    FG.getStudyExp = function () { return studyExp; };

    // 로컬 모드용. 서버 모드에서는 server-stats.js가 이 함수를 대체한다.
    FG.addStudyExp = function (amount) {
        const exp = Number(amount);
        if (!Number.isFinite(exp) || exp <= 0) return false;
        studyExp += exp;
        FG.writeText(FG.storageKeys.studyExp, studyExp);
        FG.updateExperience(true);
        return true;
    };
    FG.getCompletedGoalCount = function () {
        const count = Number(window.FocusGrowTodayGoals?.getCompletedCount() ?? 0);
        return Number.isFinite(count) ? Math.max(0, count) : 0;
    };
    FG.calculateGrowth = function () {
        const completedCount = FG.getCompletedGoalCount();
        const taskExp = completedCount * FG.EXP_PER_TASK;
        const totalExp = taskExp + studyExp;
        const level = Math.floor(totalExp / FG.MAX_EXP) + 1;
        FG.growthState = {
            completedCount, taskExp, studyExp, totalExp,
            currentExp: totalExp % FG.MAX_EXP,
            level,
            levelName: FG.getLevelName(level)
        };
        return FG.growthState;
    };

    FG.renderGrowth = function () {
        const growth = FG.growthState;
        function setText(id, value) {
            const element = $(id);
            if (element) element.textContent = value;
        }
        // 홈과 마이페이지는 같은 성장 스냅샷을 한 번에 렌더링한다.
        const available = growth.available !== false;
        const levelText = available ? `Lv.${growth.level} ${growth.levelName}` : "Lv. —";
        const expText = available ? growth.currentExp : "—";
        const percent = available ? growth.currentExp / FG.MAX_EXP * 100 : 0;
        setText("roomLevel", available ? `Lv.${growth.level}` : "Lv. —");
        setText("userLevel", levelText);
        setText("mypageLevel", levelText);
        setText("currentExp", expText);
        setText("maxExp", FG.MAX_EXP);
        setText("mypageExpText", `${expText} / ${FG.MAX_EXP} EXP`);
        for (const id of ["expProgressBar", "mypageExpProgress"]) {
            const bar = $(id);
            if (bar) bar.style.width = `${percent}%`;
        }
        setText("nextLevelText", available
            ? `Lv.${growth.level} · 다음 레벨까지 ${FG.MAX_EXP - growth.currentExp} EXP`
            : "성장 정보 확인 중 · 조회 실패 시 다시 접속해 주세요.");
    };

    FG.isRoomItemUnlocked = function (item) {
        const userId = FG.getRoomRewardUserId?.();
        const category = item?.category;
        if (userId == null || !category || typeof window.getRoomRewards !== "function") return false;
        return window.getRoomRewards(userId).some(reward => reward.category === category);
    };

    // 서버에서 확인한 실제 사용자 ID로 기존 보상만 복원한다.
    // 경험치 조회 또는 화면 이동으로 신규 보상을 지급하지 않는다.
    FG.updateRoomItems = function (force = false) {
        if (typeof window.renderRoomRewards !== "function" || !$('rewardRoom')) return;
        const userId = FG.state?.isLoggedIn ? (FG.getRoomRewardUserId?.() ?? null) : null;
        if (!force && userId === lastRoomUser) return;
        try {
            window.renderRoomRewards(userId);
            lastRoomUser = userId;
        } catch (error) {
            console.error("공부방 보상 복원 실패:", error);
        }
    };

    // 로컬 모드의 기존 레벨 관리. 서버 모드는 서버 응답의 변화로 알림을 표시한다.
    FG.getPreviousLevel = function () {
        const level = Number(FG.readText(FG.storageKeys.previousLevel, "1"));
        return Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
    };
    FG.checkLevelUp = function (notify = false) {
        const previousLevel = FG.getPreviousLevel();
        const currentLevel = FG.growthState.level;
        const leveledUp = currentLevel > previousLevel;
        if (notify && leveledUp) FG.showLevelUpModal(currentLevel, []);
        FG.writeText(FG.storageKeys.previousLevel, Math.max(previousLevel, currentLevel));
        return leveledUp;
    };
    FG.updateExperience = function (notify = false) {
        FG.calculateGrowth();
        FG.renderGrowth();
        FG.checkLevelUp(notify);
        FG.updateRoomItems();
        return FG.growthState;
    };

    FG.initGrowth = function () {
        if (initialized) return;
        FG.loadStudyExp();
        window.addEventListener("focusgrow:plans-changed", () => {
            if (!FG.state.isLoggedIn) return;
            FG.updateExperience(true);
            const myPage = $("myPage");
            if (myPage && !myPage.hidden) {
                FG.renderStudyRecords?.();
                FG.updateMyPage?.();
            }
        });
        initialized = true;
        console.log("[FocusGrow] growth.js 초기화 완료");
    };
})();
