
// ========================================
// FocusGrow 학습 기록 관리
// ========================================

(function () {
    "use strict";

    const FG = window.FocusGrow;
    const $ = FG.$;

    let initialized = false;


    // ========================================
    // 1. 학습 기록 불러오기
    // ========================================

    FG.getStudyRecords = function () {

        const records = FG.readStorage(

            FG.storageKeys.records,

            []

        );


        return Array.isArray(records)

            ? records

            : [];
    };


    // ========================================
    // 2. 학습 기록 저장
    // ========================================

    FG.saveStudyRecord = function (seconds) {

        const studySeconds =
            Math.floor(Number(seconds));


        // 잘못된 공부 시간 저장 방지
        if (
            !Number.isFinite(studySeconds) ||
            studySeconds <= 0
        ) {
            return false;
        }


        const records =
            FG.getStudyRecords();


        const today =
            FG.getLocalDateKey();


        // 오늘의 기존 기록 조회
        const record = records.find(

            item => item.date === today

        );


        if (record) {

            // 기존 기록에 공부 시간 추가
            record.seconds += studySeconds;

        } else {

            // 새로운 날짜의 기록 생성
            records.push({

                date: today,

                seconds: studySeconds

            });
        }


        // LocalStorage에 저장
        const saved = FG.writeStorage(

            FG.storageKeys.records,

            records

        );


        if (!saved) {

            FG.showToast(
                "학습 기록 저장에 실패했습니다.",
                "error"
            );

            return false;
        }


        // 공부 기록 변경 이벤트 발생

        window.dispatchEvent(

            new Event("focusgrow:records-changed")

        );


        return true;
    };


    // ========================================
    // 3. 특정 날짜의 공부 시간 조회
    // ========================================

    FG.getStudySeconds = function (date) {

        const records =
            FG.getStudyRecords();


        const record = records.find(

            item => item.date === date

        );


        return Number(record?.seconds) || 0;
    };


    // ========================================
    // 4. 전체 누적 공부 시간 조회
    // ========================================

    FG.getTotalStudySeconds = function () {

        return FG.getStudyRecords().reduce(

            (sum, record) =>

                sum + (Number(record.seconds) || 0),

            0

        );
    };


    // ========================================
    // 5. 오늘의 공부 시간 조회
    // ========================================

    FG.getTodayStudySeconds = function () {

        const today =
            FG.getLocalDateKey();


        return FG.getStudySeconds(today);
    };


    // ========================================
    // 6. 날짜별 완료 목표 개수
    // ========================================

    FG.getCompletedGoalsForDate = function (date) {

        const manager =
            window.FocusGrowGoalManager;


        if (!manager) return 0;


        const grade =
            FG.state.currentGrade;


        return manager.getPlans()

            // 현재 학습 단계의 계획만 조회
            .filter(plan =>

                plan.grade === grade

            )

            // 계획에 포함된 학습 목표
            .flatMap(plan =>

                plan.goals || []

            )

            // 목표별 날짜 계획
            .flatMap(goal =>

                goal.dailyPlans || []

            )

            // 선택 날짜에 완료한 학습 목표
            .filter(day =>

                day.date === date &&

                day.completed &&

                day.amount > 0

            ).length;
    };


    // ========================================
    // 7. 오늘 완료한 학습 목표
    // ========================================

    FG.getTodayCompletedGoals = function () {

        const today =
            FG.getLocalDateKey();


        return FG.getCompletedGoalsForDate(today);
    };


    // ========================================
    // 8. 최근 7일 학습 기록 가져오기
    // ========================================

    FG.getWeeklyRecords = function () {

        const weeklyRecords = [];


        for (let i = 6; i >= 0; i--) {

            const date = new Date();

            date.setHours(12, 0, 0, 0);

            date.setDate(

                date.getDate() - i

            );


            const key =
                FG.getLocalDateKey(date);


            weeklyRecords.push({

                date,

                key,

                seconds: FG.getStudySeconds(key)

            });
        }


        return weeklyRecords;
    };


    // ========================================
    // 9. 오늘의 학습 요약 표시
    // ========================================

    FG.renderRecordSummary = function () {

        const todayTime =
            $("recordTodayTime");


        const completedTasks =
            $("recordCompletedTasks");


        // 오늘 공부한 시간
        if (todayTime) {

            todayTime.textContent =

                FG.formatStudyDuration(

                    FG.getTodayStudySeconds()

                );
        }


        // 오늘 완료한 목표 개수
        if (completedTasks) {

            completedTasks.textContent =

                FG.getTodayCompletedGoals() + "개";

        }
    };


    // ========================================
    // 10. 최근 7일 학습 그래프 표시
    // ========================================

    FG.renderWeeklyChart = function (
        weeklyRecords
    ) {

        const chart =
            $("weeklyStudyChart");


        if (!chart) return;


        chart.replaceChildren();


        // 가장 긴 공부 시간을 그래프 기준으로 사용
        const maxSeconds = Math.max(

            ...weeklyRecords.map(

                record => record.seconds

            ),

            1
        );


        weeklyRecords.forEach(record => {

            // 날짜별 그래프 한 칸
            const item =
                document.createElement("div");

            item.className =
                "weekly-bar-item";


            // 공부 시간 표시
            const time =
                document.createElement("span");

            time.className =
                "weekly-bar-time";

            time.textContent =

                FG.formatStudyDuration(
                    record.seconds
                );


            // 그래프 배경
            const track =
                document.createElement("div");

            track.className =
                "weekly-bar-track";


            // 실제 공부 시간 막대
            const fill =
                document.createElement("div");

            fill.className =
                "weekly-bar-fill";


            const percent =

                record.seconds / maxSeconds * 100;


            fill.style.height =

                `${percent}%`;


            track.appendChild(fill);


            // 요일 표시
            const day =
                document.createElement("span");

            day.className =
                "weekly-bar-date";

            day.textContent =

                record.date.toLocaleDateString(

                    "ko-KR",

                    { weekday: "short" }

                );


            // 오늘 날짜 구분
            if (
                record.key === FG.getLocalDateKey()
            ) {

                item.classList.add("today");

            }


            // 그래프 요소 연결
            item.append(

                time,

                track,

                day

            );


            chart.appendChild(item);

        });
    };


    // ========================================
    // 11. 날짜별 학습 기록 목록
    // ========================================

    FG.renderStudyHistory = function (
        weeklyRecords
    ) {

        const history =
            $("studyHistoryList");


        if (!history) return;


        history.replaceChildren();


        // 최근 날짜부터 표시
        const sortedRecords =

            weeklyRecords.slice().reverse();


        sortedRecords.forEach(record => {

            const item =
                document.createElement("div");

            item.className =
                "study-history-item";


            // 날짜 표시
            const date =
                document.createElement("span");

            date.className =
                "study-history-date";

            date.textContent =

                record.date.toLocaleDateString(

                    "ko-KR",

                    {
                        month: "long",
                        day: "numeric",
                        weekday: "short"
                    }

                );


            // 공부 시간 표시
            const time =
                document.createElement("strong");

            time.className =
                "study-history-time";

            time.textContent =

                FG.formatStudyDuration(
                    record.seconds
                );


            item.append(

                date,

                time

            );


            history.appendChild(item);

        });
    };


    // ========================================
    // 12. 학습 기록 화면 전체 갱신
    // ========================================

    FG.renderStudyRecords = function () {

        const weeklyRecords =
            FG.getWeeklyRecords();


        // 오늘의 학습 요약
        FG.renderRecordSummary();


        // 최근 7일 그래프
        FG.renderWeeklyChart(
            weeklyRecords
        );


        // 날짜별 학습 기록
        FG.renderStudyHistory(
            weeklyRecords
        );
    };


    // ========================================
    // 13. 학습 기록 시스템 초기화
    // ========================================

    FG.initRecords = function () {

        if (initialized) return;


        initialized = true;


        console.log(

            "[FocusGrow] records.js 초기화 완료"

        );
    };

})();
