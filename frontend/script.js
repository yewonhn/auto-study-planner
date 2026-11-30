// 로컬 UI 확인 전용: 실제 로그인/API 검증용 아님. 배포 및 push 금지.
let toastTimeout = null;

// ========================================
// FocusGrow
// 목표 관리 및 화면 전환
// ========================================


// 1. 오늘 날짜 표시
const todayDate = document.getElementById("todayDate");

const today = new Date();

todayDate.textContent = today.toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long"
});


// 오늘의 일정은 서버 조회 결과로 채운다.
let tasks = [];
let completedScheduleCount = 0;

// ========================================
// 3. 경험치 설정
// ========================================

const EXP_PER_TASK = 20; //하나 완료시 경험치 20 획득

// 타이머 완료 시 지급하는 경험치
const EXP_PER_STUDY = 20;

// 타이머로 획득한 누적 경험치 불러오기
let studyExp = Number(
    localStorage.getItem("focusGrowStudyExp") || 0
);

// 타이머 경험치 저장 함수
function saveStudyExp() {
    localStorage.setItem("focusGrowStudyExp", String(studyExp));
}

const maxExp = 100; //레벨업에 필요한 경험치 100
//목표 6개 완료하면 6*20 =120 exp
//레벨이 올라가도 누적 경험치가 사라지는게 아니라 다음레벨을 계산하는데 사용함



function renderTasks(notify = false) {
    renderTodayPlans();
    updateExperience(notify);
}

// ========================================
// 경험치 및 레벨업 시스템
// ========================================

// 이전에 확인한 레벨 저장
let previousLevel = Number(
    localStorage.getItem("focusGrowPreviousLevel") || 1
);

// ========================================
// 레벨업 축하 팝업 기능
// ========================================

function showLevelUpModal(level, unlockedItems) {

    // 팝업 요소 가져오기
    const modal = document.getElementById("levelUpModal");
    const levelNumber = document.getElementById("levelUpNumber");
    const levelName = document.getElementById("levelUpName");
    const levelItem = document.getElementById("levelUpItem");

    // 레벨업 아이템 이미지 요소
    const levelItemImage =
        document.getElementById("levelUpItemImage");

    // 레벨별 성장 이름
    const levelNames = {
        1: "새싹 🌱",
        2: "성장 중 🌿",
        3: "집중 달인 📚",
        4: "공부 고수 ⭐"
    };

    // 레벨 표시
    levelNumber.textContent = `⭐ Lv.${level} ⭐`;

    // 성장 이름 표시
    levelName.textContent =
        levelNames[level] || "공부 마스터 👑";

    // 새로 해금한 아이템 표시
    if (unlockedItems.length > 0) {
        levelItem.textContent = unlockedItems.join(", ");
    } else {
        levelItem.textContent = "⭐ 레벨 상승!";
    }

    // ========================================
    // 레벨별 해금 아이템 이미지
    // ========================================

    const unlockImages = {
        2: "assets/pixel/window.png",
        3: "assets/pixel/lamp1.png",
        4: "assets/pixel/cat1.png",
        5: "assets/pixel/plant1.png"
    };

    // 이번 레벨에 해당하는 이미지 확인
    const itemImagePath = unlockImages[level];

    if (levelItemImage) {

        if (itemImagePath && unlockedItems.length > 0) {

            // 아이템 이미지 설정
            levelItemImage.src = itemImagePath;

            // 이미지 설명
            levelItemImage.alt = unlockedItems.join(", ");

            // 숨겨진 이미지 표시
            levelItemImage.hidden = false;

        } else {

            // 해금 아이템이 없다면 이미지 숨기기
            levelItemImage.hidden = true;
        }
    }

    // 팝업 표시
    modal.hidden = false;
}

    // 확인 버튼을 누르면 팝업 닫기
    const levelUpCloseBtn =
        document.getElementById("levelUpCloseBtn");

    levelUpCloseBtn.addEventListener("click", () => {

        document.getElementById("levelUpModal").hidden = true;

    });

function updateExperience(notify = false) {

    // 서버에서 조회한 완료 일정 기반 경험치
    const taskExp = getCompletedPlanCount() * EXP_PER_TASK;
    // 목표 경험치 + 타이머 경험치 합산
    const totalExp = taskExp + studyExp;


    // 현재 레벨 계산
    const currentLevel = Math.floor(totalExp / maxExp) + 1;

    // ========================================
    // 레벨업 감지 및 축하 알림
    // ========================================

    // 현재 레벨이 이전 레벨보다 높아졌는지 확인
    const levelKey = "focusGrowPreviousLevel";
    const acknowledged = Number(localStorage.getItem(levelKey) || previousLevel);
    if (notify && currentLevel > acknowledged) {

        // 레벨별 해금 아이템
        const unlockNames = {
            2: "🪟 창문",
            3: "💡 조명",
            4: "🐱 고양이",
            5: "🌿 화분"
        };

        // 이번에 새로 해금한 아이템 확인
        const unlockedItems = [];

        for (let level = acknowledged + 1; level <= currentLevel; level++) {
            if (unlockNames[level]) {
                unlockedItems.push(unlockNames[level]);
            }
        }

        // 축하 메시지 만들기
        let message = `🎉 레벨업!\nLv.${currentLevel} 달성`;

        if (unlockedItems.length > 0) {
            message += `\n\n아이템 획득\n${unlockedItems.join(", ")}`;
        }


        localStorage.setItem(levelKey, String(currentLevel));
        showToast(message, "reward");
    }

    // 현재 레벨 저장
    previousLevel = currentLevel;

    {
        localStorage.setItem(levelKey, String(Math.max(acknowledged, currentLevel)));
    }

    // ========================================
    // 화면에 현재 레벨 표시
    // ========================================

    // 공부방 레벨 표시
    const roomLevel = document.getElementById("roomLevel");

    if (roomLevel) {
        roomLevel.textContent = `Lv.${currentLevel}`;
    }

    // 나의 성장 레벨 표시
    const userLevel = document.getElementById("userLevel");

    if (userLevel) {
        // 레벨별 성장 이름
        const levelNames = {
            1: "새싹 🌱",
            2: "성장 중 🌿",
            3: "집중 달인 📚",
            4: "공부 고수 ⭐"
        };

        // Lv.5 이상은 공부 마스터
        const levelName = levelNames[currentLevel] || "공부 마스터 👑";

        userLevel.textContent = `Lv.${currentLevel} ${levelName}`;
    }

    // 현재 레벨에서 쌓인 경험치
    const currentExp = totalExp % maxExp;

    // 경험치 진행률
    const expPercentage = (currentExp / maxExp) * 100;

    // 경험치 숫자 표시
    document.getElementById("currentExp").textContent =
        currentExp;

    document.getElementById("maxExp").textContent =
        maxExp;

    // 경험치 막대 업데이트
    document.getElementById("expProgressBar").style.width =
        expPercentage + "%";

    // 다음 레벨까지 필요한 경험치
    const remainingExp = maxExp - currentExp;

    document.getElementById("nextLevelText").textContent =
        `Lv.${currentLevel} · 다음 레벨까지 ${remainingExp} EXP`;

// ========================================
// 레벨에 따른 공부방 아이템 해금
// ========================================

// ========================================
// 레벨별 공부방 아이템 영구 해금
// ========================================

// 아이템 ID와 해금 레벨 설정
const roomUnlocks = [
    { id: "windowItem", level: 2 },
    { id: "lampItem", level: 3 },
    { id: "catItem", level: 4 },
    { id: "plantItem", level: 5 }
];

// 아이템마다 해금 여부 확인
roomUnlocks.forEach(item => {

    // HTML에서 해당 아이템 찾기
    const element = document.getElementById(item.id);

    // 아이템 획득 기록을 저장할 이름
    const storageKey = `focusGrowUnlocked-${item.id}`;

    // 이전에 획득한 적이 있는지 확인
    let unlocked =
        localStorage.getItem(storageKey) === "true";

    // 현재 레벨이 해금 레벨 이상이면 획득
    if (currentLevel >= item.level) {
        unlocked = true;

        // 획득 기록 저장
        localStorage.setItem(storageKey, "true");
    }

    // 획득한 아이템만 화면에 표시
    if (element) {
        element.hidden = !unlocked;
    }

});

}


// ========================================
// 8. 화면 전환 기능
// ========================================

// 홈 화면에 있는 영역들
const homeSections = document.querySelectorAll(
    ".room-section, .card:not(.goal-page):not(.timer-page):not(.record-page):not(.my-page):not(.board-page)"
);

const boardPage = document.getElementById("boardPage");

// 목표 설정 화면
const goalPage = document.getElementById("goalPage");
const timerPage = document.getElementById("timerPage");

// 하단 메뉴
const menuItems = document.querySelectorAll(".menu-item");

// ========================================
// 화면 전환 기능
// ========================================

function showPage(pageName) {

    // 모든 화면 숨기기
    homeSections.forEach((section) => {
        section.hidden = true;
    });

    goalPage.hidden = true;
    timerPage.hidden = true;
    recordPage.hidden = true;
    boardPage.hidden = true;

    // 메뉴 선택 표시 초기화
    menuItems.forEach((menu) => {
        menu.classList.remove("active");
    });

    // 현재 선택한 메뉴 표시
    const selectedMenu = document.querySelector(
        `.menu-item[data-menu="${pageName}"]`
    );

    if (selectedMenu) {
        selectedMenu.classList.add("active");
    }

    // 홈 화면
    if (pageName === "home") {
        homeSections.forEach((section) => {
            section.hidden = false;
        });

        // 오늘 날짜의 학습 목표 표시
        renderTasks();
        }

    // 목표 설정 화면
    else if (pageName === "goal") {

        goalPage.hidden = false;

    }

    // 기록 조회 화면
    else if (pageName === "record") {

        recordPage.hidden = false;

        // 저장된 공부 기록을 불러와서 출력
        renderStudyRecords();

    }

    else if (pageName === "timer") {
        timerPage.hidden = false;
    }

    // 게시판 화면
    else if (pageName === "board") {

        boardPage.hidden = false;

    }


    window.scrollTo(0, 0);
}


// ========================================
// 9. 메뉴 클릭 이벤트
// ========================================

menuItems.forEach((menu) => {

    menu.addEventListener("click", (event) => {

        event.preventDefault();

        const pageName = menu.dataset.menu;

        showPage(pageName);

    });

});


// ========================================
// 10. 목표 추가 기능
// ========================================// ========================================
// 10. 학습 계획 설정 기능
// ========================================

const goalForm = document.getElementById("goalForm");

const goalNameInput = document.getElementById("goalName");
const goalAmountInput = document.getElementById("goalAmount");
const goalUnitInput = document.getElementById("goalUnit");

const goalStartDate = document.getElementById("goalStartDate");
const goalEndDate = document.getElementById("goalEndDate");

const planCalendar = document.getElementById("planCalendar");
const calendarMonth = document.getElementById("calendarMonth");

const prevMonthBtn = document.getElementById("prevMonthBtn");
const nextMonthBtn = document.getElementById("nextMonthBtn");

// 현재 달력의 연도와 월
let planYear = new Date().getFullYear();
let planMonth = new Date().getMonth();

// 공부에서 제외할 날짜
let excludedDates = new Set();

// 자동 생성된 날짜별 학습 계획
let dailyPlans = [];

// 시작일과 종료일 초기 설정
goalStartDate.value = getLocalDateKey(new Date());
goalEndDate.value = getLocalDateKey(new Date());

// ========================================
// 공부 기간에 포함되는 날짜 구하기
// ========================================

function getPlanDates() {

    const start = goalStartDate.value;
    const end = goalEndDate.value;

    if (!start || !end || start > end) {
        return [];
    }

    const dates = [];

    const currentDate = new Date(start + "T12:00:00");
    const endDate = new Date(end + "T12:00:00");

    while (currentDate <= endDate) {

        dates.push(getLocalDateKey(currentDate));

        currentDate.setDate(
            currentDate.getDate() + 1
        );
    }

    return dates;
}


// ========================================
// 학습 계획 달력 생성
// ========================================

function renderPlanCalendar() {

    planCalendar.innerHTML = "";

    calendarMonth.textContent =
        `${planYear}년 ${planMonth + 1}월`;

    // 선택한 공부 기간
    const validDates = new Set(getPlanDates());

    // 해당 월의 첫 번째 요일
    const firstDay = new Date(
        planYear, planMonth, 1
    ).getDay();

    // 해당 월의 마지막 날짜
    const lastDate = new Date(
        planYear, planMonth + 1, 0
    ).getDate();

    // 달력 앞부분 빈칸 생성
    for (let i = 0; i < firstDay; i++) {

        const empty = document.createElement("div");

        empty.className = "calendar-empty";

        planCalendar.appendChild(empty);
    }

    // 날짜 버튼 생성
    for (let day = 1; day <= lastDate; day++) {

        const date = new Date(
            planYear, planMonth, day
        );

        const dateKey = getLocalDateKey(date);

        const button = document.createElement("button");

        button.type = "button";
        button.className = "calendar-day";
        button.textContent = day;

        // 공부 기간에 포함되는 날짜
        if (validDates.has(dateKey)) {

            button.classList.add("in-range");

        } else {

            button.disabled = true;
        }

        // 제외한 날짜 디자인 적용
        if (excludedDates.has(dateKey)) {

            button.classList.add("excluded");
        }

        // 날짜 클릭 시 제외 또는 다시 선택
        button.addEventListener("click", () => {

            if (excludedDates.has(dateKey)) {

                excludedDates.delete(dateKey);

            } else {

                excludedDates.add(dateKey);
            }

            renderPlanCalendar();
            calculateDailyPlan();

        });

        planCalendar.appendChild(button);
    }
}


// ========================================
// 날짜별 학습량 자동 배분
// ========================================

function calculateDailyPlan() {

    const subject = goalNameInput.value.trim();

    const totalAmount = Number(
        goalAmountInput.value
    );

    const unit = goalUnitInput.value;

    // 전체 공부 기간
    const allDates = getPlanDates();

    // 제외한 날짜를 제거
    const availableDates = allDates.filter(date =>
        !excludedDates.has(date)
    );

    const totalDays = allDates.length;
    const studyDays = availableDates.length;

    const excludedCount = totalDays - studyDays;

    // 화면에 날짜 수 표시
    document.getElementById("totalDays")
        .textContent = totalDays + "일";

    document.getElementById("excludedDays")
        .textContent = excludedCount + "일";

    document.getElementById("studyDays")
        .textContent = studyDays + "일";

    // 기존 계획 초기화
    dailyPlans = [];

    const dailyAmount =
        document.getElementById("dailyAmount");

    const dailyPlanList =
        document.getElementById("dailyPlanList");

    dailyPlanList.innerHTML = "";

    // 입력값 검사
    if (
        studyDays === 0 ||
        !Number.isSafeInteger(totalAmount) ||
        totalAmount <= 0
    ) {

        dailyAmount.textContent =
            "학습량과 날짜를 입력해 주세요.";

        return;
    }

    // 하루 평균 학습량
    const average = totalAmount / studyDays;

    dailyAmount.textContent =
        `하루 평균 ${Number(average.toFixed(2))}${unit}`;

    // 기본 학습량
    const baseAmount = Math.floor(
        totalAmount / studyDays
    );

    // 나머지 학습량
    const remainder = totalAmount % studyDays;

    // 날짜별 학습량 생성
    availableDates.forEach((date, index) => {

        const amount = baseAmount +
            (index < remainder ? 1 : 0);

        const plan = {
            date: date,
            subject: subject,
            amount: amount,
            unit: unit,
            completed: false
        };

        dailyPlans.push(plan);

        // 날짜별 계획 화면 생성
        const item = document.createElement("div");

        item.className = "daily-plan-item";

        const dateText = document.createElement("span");
        dateText.textContent = date;

        const amountText = document.createElement("strong");

        amountText.textContent =
            `${subject || "학습"} ${amount}${unit}`;

        item.appendChild(dateText);
        item.appendChild(amountText);

        dailyPlanList.appendChild(item);

    });
}


// ========================================
// 달력 및 입력창 이벤트
// ========================================

// 이전 달
prevMonthBtn.addEventListener("click", () => {

    const date = new Date(planYear, planMonth - 1, 1);

    planYear = date.getFullYear();
    planMonth = date.getMonth();

    renderPlanCalendar();
});

// 다음 달
nextMonthBtn.addEventListener("click", () => {

    const date = new Date(planYear, planMonth + 1, 1);

    planYear = date.getFullYear();
    planMonth = date.getMonth();

    renderPlanCalendar();
});

// 공부 기간 변경
function updatePlanPeriod() {

    const validDates = new Set(getPlanDates());

    // 기존 공부 기간을 벗어난 제외 날짜 제거
    excludedDates = new Set(
        [...excludedDates].filter(date =>
            validDates.has(date)
        )
    );

    renderPlanCalendar();
    calculateDailyPlan();
}

// 시작일 변경
goalStartDate.addEventListener("change", () => {

    if (goalStartDate.value) {

        const date = new Date(
            goalStartDate.value + "T12:00:00"
        );

        planYear = date.getFullYear();
        planMonth = date.getMonth();

        goalEndDate.min = goalStartDate.value;

        if (goalEndDate.value < goalStartDate.value) {
            goalEndDate.value = goalStartDate.value;
        }
    }

    updatePlanPeriod();
});

// 종료일 변경
goalEndDate.addEventListener(
    "change", updatePlanPeriod
);

// 전체 학습량 변경
goalAmountInput.addEventListener(
    "input", calculateDailyPlan
);

// 과목 변경
goalNameInput.addEventListener(
    "input", calculateDailyPlan
);

// 단위 변경
goalUnitInput.addEventListener(
    "change", calculateDailyPlan
);


// ========================================
// 학습 계획 저장 기능
// ========================================

goalForm.addEventListener("submit", event => {

    event.preventDefault();

    const subject = goalNameInput.value.trim();

    if (!subject) {
        showToast("과목을 입력해 주세요.", "error");
        return;
    }

    // 최신 학습량 계산
    calculateDailyPlan();

    if (dailyPlans.length === 0) {
        showToast("학습량과 공부 기간을 확인해 주세요.", "error");
        return;
    }

    // 기존에 저장한 학습 계획 불러오기
    const savedPlans = JSON.parse(
        localStorage.getItem("focusGrowPlans") || "[]"
    );

    // 새로운 학습 계획 생성
    const newPlan = {
        id: Date.now(),
        subject: subject,
        totalAmount: Number(goalAmountInput.value),
        unit: goalUnitInput.value,
        startDate: goalStartDate.value,
        endDate: goalEndDate.value,
        excludedDates: [...excludedDates],
        dailyPlans: dailyPlans.map(plan => ({ ...plan }))
    };

    // 기존 계획에 추가
    savedPlans.push(newPlan);

    // 브라우저에 저장
    localStorage.setItem(
        "focusGrowPlans",
        JSON.stringify(savedPlans)
    );

    showToast("✅ 학습 계획이 저장되었어요!");

    // 입력창 초기화
    goalForm.reset();

    excludedDates.clear();

    goalStartDate.value = getLocalDateKey(new Date());
    goalEndDate.value = getLocalDateKey(new Date());
    goalEndDate.min = goalStartDate.value;

    planYear = new Date().getFullYear();
    planMonth = new Date().getMonth();

    renderPlanCalendar();
    calculateDailyPlan();

    // 홈 화면 이동
    showPage("home");
});


// 최초 달력 및 계획 표시
renderPlanCalendar();
calculateDailyPlan();


// ========================================
// 11. 공부 시작 버튼
// ========================================

// ========================================
// 집중 공부 타이머
// ========================================

// 서버 기록은 분 단위이며 화면의 날짜별 합계는 GET /api/records로 갱신한다.
let studySummary = { totalStudyTime: 0, completedGoals: 0, records: [] };

// ========================================
// 캐릭터 상태 변경 기능
// ========================================


function changeCharacter(state) {

    const characterImage =
        document.getElementById("characterImage");

    const timerCharacterImage =
        document.getElementById("timerCharacterImage");

    const characterImages = {
        idle: "assets/pixel/character_idle.png",
        study: "assets/pixel/character_study.png",
        happy: "assets/pixel/character_happy.png",
        tired: "assets/pixel/character_tired.png"
    };

    const imagePath = characterImages[state];

    if (!imagePath) {
        return;
    }

    if (characterImage) {
        characterImage.src = imagePath;
    }

    if (timerCharacterImage) {
        timerCharacterImage.src = imagePath;
        timerCharacterImage.classList.remove("studying");

        if (state === "study") {
            timerCharacterImage.classList.add("studying");
        }
    }
}


// ========================================
// 학습 기록 조회 기능
// ========================================

// 기록 조회 화면
const recordPage = document.getElementById("recordPage");

// 오늘 날짜를 YYYY-MM-DD 형식으로 변환
function getLocalDateKey(date) {

    const year = date.getFullYear();

    const month = String(
        date.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        date.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


// 초 단위를 공부 시간 문자열로 변환
function formatStudyDuration(seconds) {
    return `${Math.floor(seconds / 60)}분`;
}

// 저장된 날짜별 공부 시간 불러오기
function getStudySeconds(dateKey) {
    const record = studySummary.records.find(record => record.date === dateKey);
    return (record?.studyTime || 0) * 60;
}

// ========================================
// 기록 조회 화면 출력
// ========================================

function renderStudyRecords() {

    const todayKey = getLocalDateKey(new Date());

    // 오늘 공부한 시간
    const todaySeconds = getStudySeconds(todayKey);

    document.getElementById("recordTodayTime").textContent =
        formatStudyDuration(todaySeconds);

    // 완료한 목표 개수
    const completedCount = studySummary.records.find(record => record.date === todayKey)?.completedCount || 0;

    document.getElementById("recordCompletedTasks").textContent =
        completedCount + "개";


    // ========================================
    // 최근 7일 기록 준비
    // ========================================

    const weeklyRecords = [];

    for (let i = 6; i >= 0; i--) {

        const date = new Date();

        date.setHours(12, 0, 0, 0);
        date.setDate(date.getDate() - i);

        const dateKey = getLocalDateKey(date);

        const seconds = getStudySeconds(dateKey);

        weeklyRecords.push({
            date: date,
            seconds: seconds
        });

    }


    // ========================================
    // 최근 7일 막대그래프
    // ========================================

    const weeklyStudyChart =
        document.getElementById("weeklyStudyChart");

    weeklyStudyChart.innerHTML = "";

    // 7일 중 가장 긴 공부 시간을 기준으로 막대 높이 계산
    const maxSeconds = Math.max(
        ...weeklyRecords.map(record => record.seconds),
        1
    );

    weeklyRecords.forEach((record) => {

        const barItem = document.createElement("div");
        barItem.className = "weekly-bar-item";

        // 공부 시간
        const barTime = document.createElement("span");
        barTime.className = "weekly-bar-time";
        barTime.textContent = formatStudyDuration(record.seconds);

        // 막대 배경
        const barTrack = document.createElement("div");
        barTrack.className = "weekly-bar-track";

        // 실제 공부 시간 막대
        const barFill = document.createElement("div");
        barFill.className = "weekly-bar-fill";

        const heightPercentage =
            (record.seconds / maxSeconds) * 100;

        barFill.style.height = heightPercentage + "%";

        barTrack.appendChild(barFill);

        // 요일 표시
        const barDate = document.createElement("span");
        barDate.className = "weekly-bar-date";

        barDate.textContent = record.date.toLocaleDateString(
            "ko-KR",
            { weekday: "short" }
        );

        // 화면에 추가
        barItem.appendChild(barTime);
        barItem.appendChild(barTrack);
        barItem.appendChild(barDate);

        weeklyStudyChart.appendChild(barItem);

    });


    // ========================================
    // 날짜별 공부 시간 목록
    // ========================================

    const studyHistoryList =
        document.getElementById("studyHistoryList");

    studyHistoryList.innerHTML = "";

    weeklyRecords.slice().reverse().forEach((record) => {

        const historyItem = document.createElement("div");
        historyItem.className = "study-history-item";

        const historyDate = document.createElement("span");
        historyDate.className = "study-history-date";

        historyDate.textContent = record.date.toLocaleDateString(
            "ko-KR",
            {
                month: "long",
                day: "numeric",
                weekday: "short"
            }
        );

        const historyTime = document.createElement("strong");
        historyTime.className = "study-history-time";

        historyTime.textContent =
            formatStudyDuration(record.seconds);

        historyItem.appendChild(historyDate);
        historyItem.appendChild(historyTime);

        studyHistoryList.appendChild(historyItem);

    });

}

// ========================================
// 최초 화면 실행
// ========================================

// 최초 화면 실행은 파일 마지막에서 처리
/* ========================================
   FocusGrow 로그인 화면 표시
======================================== */

const loginPage = document.getElementById("loginPage");
const loginForm = document.getElementById("loginForm");
const signupMoveBtn = document.getElementById("signupMoveBtn");

/* 로그인 화면 표시 */
function showLoginPage() {
    // 기존 앱 화면 숨기기
    document.querySelectorAll(".app > :not(#loginPage)").forEach(element => {
        element.hidden = true;
    });

    // 로그인 화면 보이기
    loginPage.hidden = false;
}

/* ========================================
   FocusGrow 메인 화면 표시
======================================== */

    

function showMainPage() {

    document.querySelectorAll(".app > *")
        .forEach(element => {
            element.hidden = true;
        });

    document.querySelector(".header").hidden = false;

    document.querySelector(".top-menu").hidden = false;

    showPage("home");

    updateStudyRankDisplay();

    window.scrollTo(0, 0);
}

loginForm.addEventListener("submit", event => {
    event.preventDefault();
    showToast("로컬 화면 확인 모드입니다. 실제 로그인은 아닙니다.");
    showMainPage();
});
signupMoveBtn.addEventListener("click", showSignupPage);

/* ========================================
   FocusGrow 시작 화면 이동
======================================== */

const welcomePage = document.getElementById("welcomePage");
const welcomeLoginBtn = document.getElementById("welcomeLoginBtn");
const welcomeSignupBtn = document.getElementById("welcomeSignupBtn");

console.log("시작 화면:", welcomePage);
console.log("로그인 버튼:", welcomeLoginBtn);
console.log("회원가입 버튼:", welcomeSignupBtn);

/* 시작 화면 표시 */
function showWelcomePage() {
    document.querySelectorAll(".app > :not(#welcomePage)").forEach(element => {
        element.hidden = true;
    });

    loginPage.hidden = true;
    welcomePage.hidden = false;
}

/* 시작 화면에서 로그인 화면으로 이동 */
welcomeLoginBtn.addEventListener("click", function() {
    welcomePage.hidden = true;
    showLoginPage();
});

/* 회원가입 화면 요소 */
const signupPage = document.getElementById("signupPage");
const signupForm = document.getElementById("signupForm");
const signupBackLoginBtn = document.getElementById("signupBackLoginBtn");

/* 회원가입 화면 표시 */
function showSignupPage() {
    document.querySelectorAll(".app > :not(#signupPage)").forEach(element => {
        element.hidden = true;
    });

    signupPage.hidden = false;
}

/* 시작 화면에서 회원가입 화면으로 이동 */
welcomeSignupBtn.addEventListener("click", function() {
    showSignupPage();
});

/* 회원가입 화면에서 로그인 화면으로 이동 */
signupBackLoginBtn.addEventListener("click", function() {
    showLoginPage();
});

/* 처음 접속하면 시작 화면 표시 */
// 최초 화면은 파일 마지막에서 표시


/* ========================================
   FocusGrow 회원가입 입력값 검사
======================================== */

signupForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const userId = document.getElementById("signupId").value.trim();
    const password = document.getElementById("signupPassword").value;
    const passwordConfirm = document.getElementById("signupPasswordConfirm").value;

    /* 빈칸 검사 */
    if (!userId || !password || !passwordConfirm) {
    showToast("모든 항목을 입력해 주세요.", "error");
    return;
}

    /* 비밀번호 길이 검사 */
    if (password.length < 8) {
        showToast("비밀번호는 8자 이상 입력해 주세요.", "error");
        return;
    }

    /* 비밀번호 일치 검사 */
    if (password !== passwordConfirm) {
        showToast("비밀번호가 일치하지 않습니다. 다시 확인해 주세요.", "error");
        return;
    }

    /* 입력값 검사 완료 */
    showAssessmentPage();

});

/* ========================================
   FocusGrow 마이페이지
======================================== */

const myPage = document.getElementById("myPage");
const profileBtn = document.getElementById("profileBtn");
const editProfileBtn = document.getElementById("editProfileBtn");
const logoutBtn = document.getElementById("logoutBtn");

/* 마이페이지 정보 표시 */
function updateMyPage() {

    // 기존 메인 화면에 표시되는 레벨과 경험치 사용
    const levelText = document.getElementById("userLevel").textContent;
    const currentExp = document.getElementById("currentExp").textContent;
    const maxExp = document.getElementById("maxExp").textContent;

    document.getElementById("mypageLevel").textContent = levelText;

    document.getElementById("mypageExpText").textContent =
        `${currentExp} / ${maxExp} EXP`;

    const progress = Number(maxExp) > 0
        ? (Number(currentExp) / Number(maxExp)) * 100
        : 0;

    document.getElementById("mypageExpProgress").style.width =
        `${Math.min(100, Math.max(0, progress))}%`;

    // 닉네임은 추후 실제 계정 정보와 연결
    document.getElementById("mypageNickname").textContent =
        localStorage.getItem("focusGrowNickname") || "테스트 사용자";

    // 공부 시간과 완료 목표는 기존 기록 데이터 연결 전까지 임시 표시
    document.getElementById("mypageTotalTime").textContent = `${studySummary.totalStudyTime}분`;
    document.getElementById("mypageCompletedGoals").textContent = `${studySummary.completedGoals}개`;
}

/* MY 버튼 클릭 */
profileBtn.addEventListener("click", function() {

    // 기존 화면 숨기기
    document.querySelectorAll(".app > :not(#myPage)").forEach(element => {
        element.hidden = true;
    });

    // 마이페이지 정보 갱신
    updateMyPage();

    // 마이페이지 표시
    myPage.hidden = false;
});

/* 프로필 수정 버튼 */
editProfileBtn.addEventListener("click", function() {
    alert("프로필 수정 기능은 다음 단계에서 연결할 예정입니다.");
});

/* 로그아웃 버튼 */
logoutBtn.addEventListener("click", function() {

    myPage.hidden = true;

    stopPreviewTimer(false);
    showWelcomePage();
});

/* 마이페이지에서 홈으로 돌아가기 */
document.getElementById("mypageBackBtn").addEventListener("click", function() {
    showMainPage();
});




// ========================================
// FocusGrow 집중력 Test (20문항, 제안서 v1.4 7-1-1)
// 가입 직후 1회. 등급은 서버가 계산하고, 화면은 답변과 캐릭터 닉네임만 보낸다.
// ========================================

const assessmentPage = document.getElementById("assessmentPage");
const assessmentForm = document.getElementById("assessmentForm");
const assessmentResultPage = document.getElementById("assessmentResultPage");
const assessmentCompleteBtn = document.getElementById("assessmentCompleteBtn");
const assessmentSubmitBtn = document.getElementById("assessmentSubmitBtn");

// DSM-5 부주의 증상 영역을 참고해 팀이 학습 상황에 맞게 구성한 자가점검 문항 (의학적 진단 도구가 아님)
const assessmentGroups = [
    {
        name: "① 지속 집중",
        questions: [
            "강의나 책을 볼 때 10~15분만 지나도 집중이 흐트러진다",
            "한 과목을 끝까지 하지 못하고 중간에 다른 일로 넘어간다",
            "글이나 문제를 읽다가 내용을 놓쳐 다시 읽는 일이 잦다",
            "암기·복습처럼 반복적인 공부는 오래 버티기 어렵다",
            "수업을 듣다가 다른 생각에 빠져 설명을 놓친다"
        ]
    },
    {
        name: "② 주의 산만",
        questions: [
            "공부 중 휴대폰 알림이 오면 바로 확인한다",
            "주변 대화나 소음 때문에 공부 흐름이 쉽게 끊긴다",
            "공부와 상관없는 생각(할 일·걱정)이 자주 떠오른다",
            "공부하려고 앉았다가 SNS·영상으로 새는 일이 있다",
            "흐름이 한 번 끊기면 다시 집중하기까지 오래 걸린다"
        ]
    },
    {
        name: "③ 계획·실행",
        questions: [
            "해야 할 공부가 있어도 시작을 계속 미룬다",
            "과제가 여러 개면 무엇부터 할지 정하기 어렵다",
            "공부 계획을 세워도 계획대로 지키지 못한다",
            "걸리는 시간을 짧게 예상해 마감에 쫓기곤 한다",
            "어렵거나 귀찮은 과제는 마감 직전까지 손대지 않는다"
        ]
    },
    {
        name: "④ 기억·마무리",
        questions: [
            "과제 마감일이나 시험 일정을 잊어버린 적이 있다",
            "필기·자료·준비물을 자주 빠뜨리거나 잃어버린다",
            "시작한 과제를 마무리하지 못하고 중간에 손을 놓는다",
            "문제를 잘못 읽거나 계산 실수 같은 사소한 실수가 잦다",
            "방금 공부한 내용이나 해야 할 일을 금방 잊어버린다"
        ]
    }
];

const assessmentQuestionCount = assessmentGroups.reduce((sum, group) => sum + group.questions.length, 0);

// ① 매우 그렇다(1점) ~ ⑤ 전혀 아니다(5점). 총점이 높을수록 집중력이 높다.
const assessmentOptions = [
    { text: "매우 그렇다", score: 1 },
    { text: "그렇다", score: 2 },
    { text: "보통", score: 3 },
    { text: "아니다", score: 4 },
    { text: "전혀 아니다", score: 5 }
];

// 서버가 돌려준 등급(BABY/CHILD/ADULT)에 맞는 안내 문구
const gradeSettings = {
    BABY: {
        name: "아기",
        character: "👶",
        focusMinutes: 5,
        description: "작은 목표 하나부터 차근차근 시작해 보세요.",
        method: "하루에 하나의 학습 목표와 짧은 집중 시간을 추천해요."
    },
    CHILD: {
        name: "어린이",
        character: "🧒",
        focusMinutes: 15,
        description: "과목별로 목표를 하나씩 늘려 보세요.",
        method: "과목마다 목표를 하나씩 정해 여러 과목을 관리해 보세요."
    },
    ADULT: {
        name: "성인",
        character: "🧑",
        focusMinutes: 25,
        description: "카테고리별로 여러 할 일을 묶어 계획해 보세요.",
        method: "카테고리 안의 할 일을 모두 끝내는 자기주도 학습을 추천해요."
    }
};

// 브라우저에 저장된 계급 불러오기
let currentStudyRank = null;
let pendingAssessment = null;
const savedGrade = localStorage.getItem("focusGrowPreviewGrade");
if (gradeSettings[savedGrade]) currentStudyRank = {...gradeSettings[savedGrade], rank: {BABY:"baby",CHILD:"teen",ADULT:"adult"}[savedGrade]};


// ========================================
// 5. 체크리스트 문항 생성
// ========================================

// 문항 생성 (영역 제목 + 문항 + 5개 선택지)
function renderAssessmentQuestions() {

    const container = document.getElementById("assessmentQuestions");
    container.replaceChildren();

    let number = 0;

    assessmentGroups.forEach(group => {

        const heading = document.createElement("h3");
        heading.className = "assessment-group-title";
        heading.textContent = group.name;
        container.appendChild(heading);

        group.questions.forEach(question => {

            const index = number++;

            const questionBox = document.createElement("fieldset");
            questionBox.className = "assessment-question";

            const title = document.createElement("legend");
            title.className = "assessment-question-title";
            title.textContent = `Q${index + 1}. ${question}`;
            questionBox.appendChild(title);

            const optionsBox = document.createElement("div");
            optionsBox.className = "assessment-options assessment-options-scale";

            assessmentOptions.forEach(option => {

                const label = document.createElement("label");
                label.className = "assessment-option";

                const radio = document.createElement("input");
                radio.type = "radio";
                radio.name = `question${index}`;
                radio.value = option.score;
                radio.required = true;

                const text = document.createElement("span");
                text.textContent = option.text;

                label.appendChild(radio);
                label.appendChild(text);
                optionsBox.appendChild(label);
            });

            questionBox.appendChild(optionsBox);
            container.appendChild(questionBox);
        });
    });
}

// 집중력 Test 화면 표시
function showAssessmentPage() {

    document.querySelectorAll(".app > *").forEach(element => {
        element.hidden = true;
    });

    renderAssessmentQuestions();
    assessmentForm.reset();

    assessmentPage.hidden = false;
    window.scrollTo(0, 0);
}

// 로컬 미리보기: 임시 등급 기준 (서버 기준 아님)
assessmentForm.addEventListener("submit", event => {
    event.preventDefault();
    const formData = new FormData(assessmentForm);
    const answers = Array.from({length: assessmentQuestionCount}, (_, i) => Number(formData.get(`question${i}`)));
    if (answers.some(n => !Number.isInteger(n) || n < 1 || n > 5)) return showToast("모든 문항에 답해 주세요.", "error");
    const score = answers.reduce((a,b) => a+b, 0);
    const grade = score < 47 ? "BABY" : score < 74 ? "CHILD" : "ADULT";
    pendingAssessment = {score, grade, characterNickname: "테스트 사용자"};
    showAssessmentResult(pendingAssessment);
});

// 결과 화면 표시 (점수·등급은 서버 응답)
function showAssessmentResult(result) {

    const setting = gradeSettings[result.grade];

    if (!setting) {
        alert("등급을 확인할 수 없습니다. 다시 시도해 주세요.");
        return;
    }

    assessmentPage.hidden = true;

    document.getElementById("assessmentCharacter").textContent = setting.character;
    document.getElementById("assessmentLevel").textContent = `${result.characterNickname}님은 ${setting.name} 단계예요`;
    const scoreElement = document.getElementById("assessmentScore");
    if (scoreElement) scoreElement.textContent = `임시 점수 ${result.score}점 (20~100점)`;
    document.getElementById("assessmentResultDescription").textContent = setting.description;
    document.getElementById("recommendedFocusTime").textContent = setting.focusMinutes + "분";
    document.getElementById("recommendedStudyMethod").textContent = setting.method;

    assessmentResultPage.hidden = false;
    window.scrollTo(0, 0);
}

// 결과 확인 후 닉네임 저장 (로컬 미리보기)
assessmentCompleteBtn.addEventListener("click", () => {
    const nickname = document.getElementById("assessmentNickname").value.trim();
    if (!nickname) return showToast("닉네임을 입력해 주세요.", "error");
    if (!pendingAssessment) return;
    const grade = pendingAssessment.grade;
    currentStudyRank = {...gradeSettings[grade], rank: {BABY:"baby",CHILD:"teen",ADULT:"adult"}[grade]};
    localStorage.setItem("focusGrowNickname", nickname);
    localStorage.setItem("focusGrowPreviewGrade", grade);
    showMainPage();
});

// ========================================
// FocusGrow 앱 내부 알림 기능
// ========================================


function showToast(message, type = "success") {

    const toast = document.getElementById("toastMessage");

    if (!toast) {
        return;
    }

    // 이전 알림 타이머 제거
    clearTimeout(toastTimeout);

    // 알림 문구 설정
    toast.textContent = message;

    // 기존 알림 스타일 초기화
    toast.className = "toast-message";

    // 알림 유형에 따른 색상 변경
    if (type === "error") {
        toast.classList.add("error");
    }

    if (type === "reward") {
        toast.classList.add("reward");
    }

    // 알림 표시
    toast.classList.add("show");

    // 3초 뒤 자동으로 숨기기
    toastTimeout = setTimeout(() => {

        toast.classList.remove("show");

    }, 3000);

}

// ========================================
// 사용자 학습 계급 화면 표시
// ========================================

function updateStudyRankDisplay() {

    const rankBadge = document.getElementById("homeStudyRank");

    if (!rankBadge) {
        return;
    }

    if (!currentStudyRank) {
        rankBadge.textContent = "미분류";
        return;
    }

    rankBadge.textContent =
        currentStudyRank.character + " " +
        currentStudyRank.name;

    rankBadge.dataset.rank = currentStudyRank.rank;
}


// ========================================
// 오늘 날짜에 해당하는 학습 목표 불러오기
// ========================================

function getTodayPlans() {

    // 오늘 날짜
    const todayKey = getLocalDateKey(new Date());

    // 저장된 학습 계획 불러오기
    const savedPlans = JSON.parse(
        localStorage.getItem("focusGrowPlans") || "[]"
    );


    const todayPlans = [];

    savedPlans.forEach(plan => {

        plan.dailyPlans.forEach(dailyPlan => {

            // 오늘 날짜이고 공부량이 있는 경우
            if (
                dailyPlan.date === todayKey &&
                dailyPlan.amount > 0
            ) {

                todayPlans.push({
                    planId: plan.id,
                    date: dailyPlan.date,
                    subject: plan.subject,
                    amount: dailyPlan.amount,
                    unit: plan.unit,
                    completed: dailyPlan.completed
                });

            }

        });

    });

    return todayPlans;
}


// ========================================
// 홈 화면 오늘의 학습 목표 표시
// ========================================

function renderTodayPlans() {

    const taskList = document.getElementById("taskList");

    const todayPlans = getTodayPlans();

    // 기존 화면의 목표 목록 지우기
    taskList.innerHTML = "";

    // 오늘 공부할 목표가 없는 경우
    if (todayPlans.length === 0) {

        const empty = document.createElement("p");

        empty.className = "plan-empty";

        empty.textContent =
            "오늘 등록된 학습 목표가 없어요.";

        taskList.appendChild(empty);
    }

    // 오늘의 학습 목표 생성
    todayPlans.forEach(plan => {

        const taskElement = document.createElement("div");

        taskElement.className = "task";

        // 완료 체크박스
        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.checked = plan.completed;

        checkbox.addEventListener("change", () => {

            updateDailyPlanCompletion(
                plan.planId,
                plan.date,
                checkbox.checked
            );

        });

        // 과목 정보
        const taskInfo = document.createElement("div");

        taskInfo.className = "task-info";

        const taskName = document.createElement("div");

        taskName.className = "task-name";
        taskName.textContent = plan.subject;

        const taskTime = document.createElement("div");

        taskTime.className = "task-time";
        taskTime.textContent = "오늘의 학습량";

        // 학습량 표시
        const tag = document.createElement("span");

        tag.className = "tag";

        tag.textContent =
            `${plan.amount}${plan.unit}`;

        // 화면에 요소 배치
        taskInfo.appendChild(taskName);
        taskInfo.appendChild(taskTime);

        taskElement.appendChild(checkbox);
        taskElement.appendChild(taskInfo);
        taskElement.appendChild(tag);

        taskList.appendChild(taskElement);

    });

    // 오늘 완료한 목표 개수
    const completedCount = todayPlans.filter(
        plan => plan.completed
    ).length;

    document.getElementById("completedCount")
        .textContent = completedCount;

    document.getElementById("totalCount")
        .textContent = todayPlans.length;

}


// ========================================
// 날짜별 학습 목표 완료 상태 저장
// ========================================

function updateDailyPlanCompletion(
    planId,
    date,
    completed
) {

    const savedPlans = JSON.parse(
        localStorage.getItem("focusGrowPlans") || "[]"
    );

    // 해당 학습 계획 찾기
    const targetPlan = savedPlans.find(
        plan => plan.id === planId
    );

    if (!targetPlan) {
        return;
    }

    // 해당 날짜의 목표 찾기
    const dailyPlan = targetPlan.dailyPlans.find(
        plan => plan.date === date
    );

    if (!dailyPlan) {
        return;
    }

    // 체크박스 완료 상태 저장
    dailyPlan.completed = completed;

    localStorage.setItem(
        "focusGrowPlans",
        JSON.stringify(savedPlans)
    );

    // 홈 화면 갱신
    renderTodayPlans();

    // 완료 여부에 따른 알림
    if (completed) {

        showToast("🎉 학습 목표 달성! +20 EXP", "reward");

    } else {

        showToast("학습 목표 완료 취소");

    }

    // 경험치 및 레벨 갱신
    updateExperience(true);
}

// ========================================
// 전체 학습 계획의 누적 완료 개수
// ========================================

function getCompletedPlanCount() {

    const savedPlans = JSON.parse(
        localStorage.getItem("focusGrowPlans") || "[]"
    );

    let completedCount = 0;

    savedPlans.forEach(plan => {

        plan.dailyPlans.forEach(dailyPlan => {

            if (
                dailyPlan.completed &&
                dailyPlan.amount > 0
            ) {
                completedCount++;
            }

        });

    });

    return completedCount;
}


// ===== 로컬 UI 확인용 스톱워치 =====
let previewStarted = null;
let previewElapsed = 0;
let previewInterval = null;
const previewDisplay = document.getElementById("timerDisplay");
const previewPause = document.getElementById("pauseTimerBtn");
const previewStart = document.getElementById("startStudyBtn");
function previewSeconds() {
    return Math.floor((previewElapsed + (previewStarted === null ? 0 : Date.now()-previewStarted))/1000);
}
function drawPreviewTimer() {
    const n = previewSeconds();
    previewDisplay.textContent = [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(v=>String(v).padStart(2,"0")).join(":");
    document.getElementById("timerProgressBar").style.width = Math.min(100,n/1500*100)+"%";
}
function stopPreviewTimer(save) {
    const seconds = previewSeconds();
    clearInterval(previewInterval);
    previewInterval = null;
    previewStarted = null;
    previewElapsed = 0;
    if (save && seconds > 0) {
        const key = getLocalDateKey(new Date());
        let record = studySummary.records.find(r=>r.date===key);
        if (!record) { record = {date:key,studyTime:0,completedCount:0}; studySummary.records.push(record); }
        record.studyTime += seconds/60;
        studySummary.totalStudyTime += seconds/60;
        localStorage.setItem("focusGrowPreviewSummary",JSON.stringify(studySummary));
        showToast("테스트 공부 시간 저장 완료");
    }
    previewPause.textContent = "⏸ 일시정지";
    previewStart.textContent = "▶ 공부 시작하기";
    drawPreviewTimer();
    changeCharacter("idle");
}
previewStart.addEventListener("click",()=>{
    showPage("timer");
    if (previewInterval === null) {
        previewStarted = Date.now();
        previewInterval = setInterval(drawPreviewTimer,250);
        previewStart.textContent = "공부 화면으로 돌아가기";
        changeCharacter("study");
    }
    drawPreviewTimer();
});
previewPause.addEventListener("click",()=>{
    if (previewInterval === null) return;
    if (previewStarted !== null) {
        previewElapsed += Date.now()-previewStarted; previewStarted = null;
        previewPause.textContent = "▶ 계속 공부하기";
    } else { previewStarted = Date.now(); previewPause.textContent = "⏸ 일시정지"; }
    drawPreviewTimer();
});
document.getElementById("endTimerBtn").addEventListener("click",()=>{stopPreviewTimer(true);showPage("home");});
try { studySummary = JSON.parse(localStorage.getItem("focusGrowPreviewSummary")) || studySummary; } catch {} 
// 계획 관리 UI가 있는 경우 목록 표시
const previewPlansSection = document.getElementById("myPlansSection");
if (previewPlansSection) {
    const newTab = document.getElementById("newPlanTab");
    const myTab = document.getElementById("myPlansTab");
    newTab.addEventListener("click",()=>{goalForm.hidden=false;previewPlansSection.hidden=true;newTab.classList.add("active");myTab.classList.remove("active");});
    myTab.addEventListener("click",()=>{
        goalForm.hidden=true;previewPlansSection.hidden=false;myTab.classList.add("active");newTab.classList.remove("active");
        const plans=JSON.parse(localStorage.getItem("focusGrowPlans")||"[]");
        document.getElementById("savedPlanCount").textContent=`총 ${plans.length}개`;
        const list=document.getElementById("savedPlanList"); list.replaceChildren();
        for(const p of plans){const row=document.createElement("div");row.className="daily-plan-item";row.textContent=`${p.subject} · ${p.totalAmount}${p.unit} · ${p.startDate} ~ ${p.endDate}`;list.appendChild(row);}
    });
}
showWelcomePage();
