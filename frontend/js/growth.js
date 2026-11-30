
// ========================================
// FocusGrow 경험치 및 성장 시스템
// ========================================

(function () {
    "use strict";

    const FG = window.FocusGrow;
    const $ = FG.$;

    let initialized = false;


    // ========================================
    // 1. 경험치 기본 설정
    // ========================================

    FG.EXP_PER_TASK = 20;

    FG.MAX_EXP = 100;


    // 공부 시간으로 획득한 경험치
    let studyExp = 0;


    // 현재 성장 상태
    FG.growthState = {
        totalExp: 0,
        currentExp: 0,
        level: 1,
        levelName: "새싹 🌱"
    };


    // ========================================
    // 2. 레벨별 성장 이름
    // ========================================

    FG.levelNames = {
        1: "새싹 🌱",
        2: "성장 중 🌿",
        3: "집중 달인 📚",
        4: "공부 고수 ⭐"
    };


    // ========================================
    // 3. 레벨별 공부방 아이템
    // ========================================

    FG.roomUnlocks = [

        {
            id: "windowItem",
            level: 2,
            name: "🪟 창문",
            image: "assets/pixel/window.png"
        },

        {
            id: "lampItem",
            level: 3,
            name: "💡 조명",
            image: "assets/pixel/lamp1.png"
        },

        {
            id: "catItem",
            level: 4,
            name: "🐱 고양이",
            image: "assets/pixel/cat1.png"
        },

        {
            id: "plantItem",
            level: 5,
            name: "🌿 화분",
            image: "assets/pixel/plant1.png"
        }

    ];


    // ========================================
    // 4. 공부 경험치 불러오기
    // ========================================

    FG.loadStudyExp = function () {

        const savedExp = Number(

            FG.readText(
                FG.storageKeys.studyExp,
                "0"
            )
        );


        studyExp =

            Number.isFinite(savedExp) &&
            savedExp >= 0

                ? savedExp

                : 0;


        return studyExp;
    };


    // ========================================
    // 5. 공부 경험치 조회
    // ========================================

    FG.getStudyExp = function () {

        return studyExp;

    };


    // ========================================
    // 6. 공부 경험치 추가
    // ========================================

    FG.addStudyExp = function (amount) {

        const exp = Number(amount);


        if (
            !Number.isFinite(exp) ||
            exp <= 0
        ) {
            return false;
        }


        studyExp += exp;


        FG.writeText(
            FG.storageKeys.studyExp,
            studyExp
        );


        FG.updateExperience(true);


        return true;
    };


    // ========================================
    // 7. 완료한 목표 개수 확인
    // ========================================

    FG.getCompletedGoalCount = function () {

        const count = Number(

            window.FocusGrowTodayGoals
                ?.getCompletedCount() ?? 0

        );


        return Number.isFinite(count)

            ? Math.max(0, count)

            : 0;
    };


    // ========================================
    // 8. 현재 경험치 및 레벨 계산
    // ========================================

    FG.calculateGrowth = function () {

        const completedCount =
            FG.getCompletedGoalCount();


        // 학습 목표 완료 경험치
        const taskExp =

            completedCount *
            FG.EXP_PER_TASK;


        // 전체 누적 경험치
        const totalExp =

            taskExp + studyExp;


        // 현재 레벨
        const level =

            Math.floor(
                totalExp / FG.MAX_EXP
            ) + 1;


        // 현재 레벨에서 획득한 경험치
        const currentExp =

            totalExp % FG.MAX_EXP;


        const levelName =

            FG.levelNames[level] ||
            "공부 마스터 👑";


        FG.growthState = {
            completedCount,
            taskExp,
            studyExp,
            totalExp,
            currentExp,
            level,
            levelName
        };


        return FG.growthState;
    };


    // ========================================
    // 9. 홈 화면 성장 정보 표시
    // ========================================

    FG.renderGrowth = function () {

        const growth = FG.growthState;


        function setText(id, value) {

            const element = $(id);

            if (element) {
                element.textContent = value;
            }
        }


        // 공부방 레벨
        setText(
            "roomLevel",
            `Lv.${growth.level}`
        );


        // 사용자 레벨 및 성장 이름
        setText(
            "userLevel",
            `Lv.${growth.level} ${growth.levelName}`
        );


        // 현재 경험치
        setText(
            "currentExp",
            growth.currentExp
        );


        // 레벨업에 필요한 경험치
        setText(
            "maxExp",
            FG.MAX_EXP
        );


        // 경험치 진행 막대
        const progressBar =
            $("expProgressBar");


        if (progressBar) {

            progressBar.style.width =

                `${growth.currentExp / FG.MAX_EXP * 100}%`;
        }


        // 다음 레벨까지 필요한 경험치
        setText(
            "nextLevelText",

            `Lv.${growth.level} · 다음 레벨까지 ${
                FG.MAX_EXP - growth.currentExp
            } EXP`
        );
    };


    // ========================================
    // 10. 공부방 아이템 해금 여부
    // ========================================

    FG.isRoomItemUnlocked = function (item) {

        const key =
            `focusGrowUnlocked-${item.id}`;


        return (

            FG.growthState.level >= item.level ||

            FG.readText(key) === "true"

        );
    };


    // ========================================
    // 11. 공부방 아이템 표시
    // ========================================

    FG.updateRoomItems = function () {

        FG.roomUnlocks.forEach(item => {

            const key =
                `focusGrowUnlocked-${item.id}`;


            const unlocked =
                FG.isRoomItemUnlocked(item);


            // 한번 해금한 아이템은 영구 보관
            if (unlocked) {

                FG.writeText(
                    key,
                    "true"
                );
            }


            const element = $(item.id);


            if (element) {

                element.hidden = !unlocked;

            }
        });
    };


    // ========================================
    // 12. 이전 최고 레벨 조회
    // ========================================

    FG.getPreviousLevel = function () {

        const level = Number(

            FG.readText(
                FG.storageKeys.previousLevel,
                "1"
            )
        );


        return Number.isFinite(level)

            ? Math.max(1, Math.floor(level))

            : 1;
    };


    // ========================================
    // 13. 레벨업 확인
    // ========================================

    FG.checkLevelUp = function (notify = false) {

        const previousLevel =
            FG.getPreviousLevel();


        const currentLevel =
            FG.growthState.level;


        // 처음으로 레벨이 상승했는지 확인
        const leveledUp =

            currentLevel > previousLevel;


        // 새롭게 해금된 아이템 확인
        const newItems = FG.roomUnlocks.filter(
            item =>

                item.level > previousLevel &&

                item.level <= currentLevel
        );


        // 레벨업 축하 팝업
        if (notify && leveledUp) {

            FG.showLevelUpModal(
                currentLevel,
                newItems
            );
        }


        // 이전 최고 레벨 저장
        FG.writeText(

            FG.storageKeys.previousLevel,

            Math.max(
                previousLevel,
                currentLevel
            )
        );


        return leveledUp;
    };


    // ========================================
    // 14. 전체 경험치 및 성장 상태 갱신
    // ========================================

    FG.updateExperience = function (notify = false) {

        // 경험치 및 레벨 계산
        FG.calculateGrowth();


        // 홈 화면 성장 정보 갱신
        FG.renderGrowth();


        // 레벨업 확인
        FG.checkLevelUp(notify);


        // 공부방 아이템 갱신
        FG.updateRoomItems();


        return FG.growthState;
    };


    // ========================================
    // 15. 성장 시스템 초기화
    // ========================================

    FG.initGrowth = function () {

        if (initialized) return;


        // 저장된 공부 경험치 불러오기
        FG.loadStudyExp();


        // React 학습 목표 변경 이벤트
        window.addEventListener(

            "focusgrow:plans-changed",

            () => {

                if (!FG.state.isLoggedIn) {
                    return;
                }


                // 경험치 및 성장 상태 갱신
                FG.updateExperience(true);


                // 학습 기록 화면 갱신
                const recordPage =
                    $("recordPage");


                if (
                    recordPage &&
                    !recordPage.hidden
                ) {

                    FG.renderStudyRecords?.();
                }


                // 마이페이지 갱신
                const myPage =
                    $("myPage");


                if (
                    myPage &&
                    !myPage.hidden
                ) {

                    FG.updateMyPage?.();
                }
            }
        );


        initialized = true;


        console.log(
            "[FocusGrow] growth.js 초기화 완료"
        );
    };

})();
