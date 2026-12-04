
// ========================================
// FocusGrow 공통 함수 및 상태 관리
// ========================================

(function () {
    "use strict";

    // FocusGrow 공통 객체 생성
    const FG = window.FocusGrow =
        window.FocusGrow || {};

    // ========================================
    // 1. DOM 요소 조회
    // ========================================

    FG.$ = function (id) {
        return document.getElementById(id);
    };

    FG.query = function (selector) {
        return document.querySelector(selector);
    };

    FG.queryAll = function (selector) {
        return document.querySelectorAll(selector);
    };

    // ========================================
    // 2. 공통 상태 관리
    // ========================================

    FG.state = {
        currentGrade: null,
        pendingAssessment: null,
        isLoggedIn: false
    };

    // ========================================
    // 3. 학습 단계별 설정
    // ========================================

    FG.gradeSettings = {

        BABY: {
            name: "아기",
            rank: "baby",
            character: "👶",
            focusMinutes: 5,

            description:
                "작은 목표 하나부터 차근차근 시작해 보세요.",

            method:
                "하루에 하나의 학습 목표를 설정해 보세요."
        },

        CHILD: {
            name: "어린이",
            rank: "teen",
            character: "🧒",
            focusMinutes: 15,

            description:
                "과목별로 학습 목표를 하나씩 늘려 보세요.",

            method:
                "과목마다 하나의 목표를 설정해 관리해 보세요."
        },

        ADULT: {
            name: "성인",
            rank: "adult",
            character: "🧑",
            focusMinutes: 25,

            description:
                "카테고리별로 여러 학습 목표를 관리해 보세요.",

            method:
                "카테고리 안의 모든 할 일을 완료해 보세요."
        }

    };

    // ========================================
    // 4. 저장소 키 관리
    // ========================================

    FG.storageKeys = {
        grade: "focusGrowPreviewGrade",
        nickname: "focusGrowNickname",
        studyExp: "focusGrowStudyExp",
        previousLevel: "focusGrowPreviousLevel",
        records: "focusGrowReactPreviewRecords",
        plans: "focusGrowGradePlans"
    };

    // ========================================
    // 5. 날짜 공통 함수
    // ========================================

    // YYYY-MM-DD 형식으로 날짜 반환
    FG.getLocalDateKey = function (date = new Date()) {

        const year = date.getFullYear();

        const month = String(
            date.getMonth() + 1
        ).padStart(2, "0");

        const day = String(
            date.getDate()
        ).padStart(2, "0");

        return `${year}-${month}-${day}`;
    };

    // 오늘 날짜 표시
    FG.getStudyDateKey = function (date = new Date()) {
        // 서울은 UTC+9이므로 UTC에 5시간을 더하면 오전 4시에 날짜가 바뀐다.
        return new Date(date.getTime() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    };

    FG.updateTodayDate = function () {

        const todayDate = FG.$("todayDate");

        if (!todayDate) return;

        todayDate.textContent =
            new Date().toLocaleDateString("ko-KR", {
                year: "numeric",
                month: "long",
                day: "numeric",
                weekday: "long"
            });
    };

    // ========================================
    // 6. LocalStorage 공통 함수
    // ========================================

    // JSON 데이터 읽기
    FG.readStorage = function (key, defaultValue = null) {

        try {
            return JSON.parse(
                localStorage.getItem(key)
            ) ?? defaultValue;

        } catch {
            return defaultValue;
        }
    };

    // JSON 데이터 저장
    FG.writeStorage = function (key, value) {

        try {
            localStorage.setItem(
                key,
                JSON.stringify(value)
            );

            return true;

        } catch (error) {
            console.error("데이터 저장 실패:", error);

            return false;
        }
    };

    // 문자열 데이터 읽기
    FG.readText = function (key, defaultValue = "") {

        return localStorage.getItem(key) ?? defaultValue;
    };

    // 문자열 데이터 저장
    FG.writeText = function (key, value) {

        localStorage.setItem(key, String(value));
    };

    // 저장 데이터 삭제
    FG.removeStorage = function (key) {

        localStorage.removeItem(key);
    };

    // ========================================
    // 7. 학습 단계 관리
    // ========================================

    FG.isValidGrade = function (grade) {

        return Object.prototype.hasOwnProperty.call(
            FG.gradeSettings,
            grade
        );
    };

    // 현재 학습 단계 불러오기
    FG.loadGrade = function () {

        const grade = FG.readText(
            FG.storageKeys.grade
        );

        FG.state.currentGrade =
            FG.isValidGrade(grade)
                ? grade
                : null;

        return FG.state.currentGrade;
    };

    // 학습 단계 저장
    FG.setGrade = function (grade) {

        if (!FG.isValidGrade(grade)) {
            return false;
        }

        FG.writeText(
            FG.storageKeys.grade,
            grade
        );

        FG.state.currentGrade = grade;

        return true;
    };

    // 현재 학습 단계 설정 가져오기
    FG.getCurrentGradeSetting = function () {

        return FG.gradeSettings[
            FG.state.currentGrade
        ] || null;
    };

    // ========================================
    // 8. 시간 형식 변환
    // ========================================

    // 스톱워치 HH:MM:SS
    FG.formatTimer = function (seconds) {

        seconds = Math.max(
            0,
            Math.floor(Number(seconds) || 0)
        );

        const hours = Math.floor(seconds / 3600);

        const minutes =
            Math.floor(seconds / 60) % 60;

        const remainingSeconds = seconds % 60;

        return [
            hours,
            minutes,
            remainingSeconds

        ].map(value =>

            String(value).padStart(2, "0")

        ).join(":");
    };

    // 학습 기록 시간 표시
    FG.formatStudyDuration = function (seconds) {

        seconds = Math.max(
            0,
            Math.floor(Number(seconds) || 0)
        );

        const hours = Math.floor(seconds / 3600);

        const minutes =
            Math.floor(seconds / 60) % 60;

        const remainingSeconds = seconds % 60;

        if (hours > 0) {
            return `${hours}시간 ${minutes}분`;
        }

        if (minutes > 0) {
            return `${minutes}분 ${remainingSeconds}초`;
        }

        return `${remainingSeconds}초`;
    };

    // ========================================
    // 9. 공통 초기화
    // ========================================

    FG.initCommon = function () {

        FG.loadGrade();

        FG.updateTodayDate();

        console.log("[FocusGrow] common.js 초기화 완료");
    };

})();
