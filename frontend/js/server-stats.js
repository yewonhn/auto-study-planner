(function () {
    "use strict";

    const FG = window.FocusGrow;

    let ownerToken = null;
    let character = null;
    let summary = null;
    let requestId = 0;

    function syncOwner() {
        const token = FG.getAccessToken();

        if (ownerToken !== token) {
            ownerToken = token;
            character = null;
            summary = null;
            requestId++;
        }
    }

    // 서버 경험치 및 공부 기록 조회
    FG.refreshServerStats = async function () {

        syncOwner();

        if (!FG.state.isLoggedIn || !ownerToken) {
            return;
        }

        const token = ownerToken;
        const id = ++requestId;

        try {
            const [characterData, recordData] =
                await Promise.all([
                    FG.apiRequest("/character"),
                    FG.apiRequest("/records")
                ]);

            if (
                id !== requestId ||
                token !== FG.getAccessToken() ||
                !FG.state.isLoggedIn
            ) {
                return;
            }

            character = characterData;
            summary = recordData;

            FG.updateExperience();
            FG.renderStudyRecords();
            FG.updateMyPage();

            window.dispatchEvent(
                new Event("focusgrow:records-changed")
            );

        } catch (error) {
            console.error("서버 학습 정보 조회 실패:", error);
        }
    };

    FG.initServerStats = function () {

        // 서버 경험치 사용
        FG.calculateGrowth = function () {

            syncOwner();

            const totalExp =
                Number(character?.experience) || 0;

            const level =
                Number(character?.level) || 1;

            FG.growthState = {
                completedCount: FG.getCompletedGoalCount(),
                taskExp: 0,
                studyExp: totalExp,
                totalExp,
                currentExp: totalExp % FG.MAX_EXP,
                level,
                levelName:
                    FG.levelNames[level] || "공부 마스터 👑"
            };

            return FG.growthState;
        };

        // 프론트엔드 경험치 중복 지급 방지
        FG.addStudyExp = function () {
            return FG.refreshServerStats();
        };

        // 사용자별 서버 학습 기록
        FG.getStudyRecords = function () {

            syncOwner();

            return (summary?.records || []).map(
                record => ({
                    date: record.date,
                    seconds: Number(record.studyTime || 0) * 60,
                    completedCount:
                        Number(record.completedCount || 0)
                })
            );
        };

        // 전체 누적 공부 시간
        FG.getTotalStudySeconds = function () {
            syncOwner();
            return Number(summary?.totalStudyTime || 0) * 60;
        };

        // 완료한 전체 목표 개수
        FG.getCompletedGoalCount = function () {
            syncOwner();
            return Number(summary?.completedGoals || 0);
        };

        // 날짜별 완료 일정 개수
        FG.getCompletedGoalsForDate = function (date) {
            const record = FG.getStudyRecords().find(
                item => item.date === date
            );

            return record?.completedCount || 0;
        };

        // 서버 레벨 기준 공부방 아이템 해금
        FG.isRoomItemUnlocked = function (item) {
            return FG.growthState.level >= item.level;
        };

        // 화면 이동 시 서버 정보 갱신
        const originalShowPage = FG.showPage;

        FG.showPage = function (pageName) {

            syncOwner();

            const result = originalShowPage.call(FG, pageName);

            if (["home", "record", "my", "ranking"].includes(pageName)) {
                FG.refreshServerStats();
            }

            return result;
        };

        // 공부 종료 후 서버 기록 갱신
        const originalStopTimer = FG.stopTimer;

        FG.stopTimer = async function (...args) {

            const result =
                await originalStopTimer.apply(FG, args);

            if (typeof result === "number" && result >= 0) {

                await FG.refreshServerStats();

                window.FocusGrowTodayGoals?.refresh();
            }

            return result;
        };

        window.addEventListener(
            "focusgrow:plans-changed",
            () => FG.refreshServerStats()
        );

        console.log("[FocusGrow] 서버 학습 정보 연동 완료");
    };

})();