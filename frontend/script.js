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


// ========================================
// 2. 목표 데이터 불러오기
// ========================================

// 브라우저에 저장된 목표 데이터
const savedTasks = localStorage.getItem("focusGrowTasks");

// 저장된 데이터가 있으면 불러오고,
// 없으면 테스트용 목표 3개 사용
let tasks = savedTasks !== null
    ? JSON.parse(savedTasks)
    : [
        {
            id: 1,
            name: "자료구조 공부하기",
            time: "30분",
            category: "전공",
            completed: false
        },
        {
            id: 2,
            name: "영어 단어 암기",
            time: "20분",
            category: "영어",
            completed: false
        },
        {
            id: 3,
            name: "알고리즘 문제 풀기",
            time: "40분",
            category: "코딩",
            completed: false
        }
    ];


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



// ========================================
// 4. 목표 저장 함수
// ========================================

//목표 데이터를 브라우저 저장 공간에 보관하라는 명령어
function saveTasks() {
    localStorage.setItem(
        "focusGrowTasks",
        JSON.stringify(tasks)
    );
}


// ========================================
// 5. 목표 목록 출력
// ========================================

function renderTasks() {

    const taskList = document.getElementById("taskList");

    // 기존 목록 지우기
    taskList.innerHTML = "";

    tasks.forEach((task) => {

        // 목표 한 줄 생성
        const taskElement = document.createElement("div");
        taskElement.className = "task";

        // 체크박스
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = task.completed;

        checkbox.addEventListener("change", () => {

            task.completed = checkbox.checked;

            // 변경된 체크 상태 저장
            saveTasks();

            // 완료 개수와 경험치 갱신
            updateCompletedCount();
            updateExperience();

        });

        // 목표 정보
        const taskInfo = document.createElement("div");
        taskInfo.className = "task-info";

        const taskName = document.createElement("div");
        taskName.className = "task-name";
        taskName.textContent = task.name;

        const taskTime = document.createElement("div");
        taskTime.className = "task-time";
        taskTime.textContent = task.time;

        const tag = document.createElement("span");
        tag.className = "tag";
        tag.textContent = task.category;

        taskInfo.appendChild(taskName);
        taskInfo.appendChild(taskTime);

        taskElement.appendChild(checkbox);
        // 수정 버튼 생성
const editButton = document.createElement("button");

editButton.type = "button";
editButton.className = "task-edit-btn";
editButton.textContent = "✏️";
editButton.title = "목표 수정";
editButton.setAttribute("aria-label", "목표 수정");

editButton.addEventListener("click", () => {
    editTask(task.id);
});


// 삭제 버튼 생성
const deleteButton = document.createElement("button");

deleteButton.type = "button";
deleteButton.className = "task-delete-btn";
deleteButton.textContent = "🗑️";
deleteButton.title = "목표 삭제";
deleteButton.setAttribute("aria-label", "목표 삭제");

deleteButton.addEventListener("click", () => {
    deleteTask(task.id);
});


// 수정·삭제 버튼을 묶는 영역
const taskActions = document.createElement("div");
taskActions.className = "task-actions";

taskActions.appendChild(editButton);
taskActions.appendChild(deleteButton);


// 목표 한 줄 완성
taskElement.appendChild(checkbox);
taskElement.appendChild(taskInfo);
taskElement.appendChild(tag);
taskElement.appendChild(taskActions);

taskList.appendChild(taskElement);

    });

    updateCompletedCount();
    updateExperience();
    
}


// ========================================
// 6. 완료 개수 업데이트
// ========================================
function updateCompletedCount() {

    const completedCount = tasks.filter(
        task => task.completed
    ).length;

    document.getElementById("completedCount").textContent =
        completedCount;

    document.getElementById("totalCount").textContent =
        tasks.length;
}


// ========================================
// 목표 수정 기능
// ========================================

function editTask(taskId) {

    // 수정할 목표 찾기
    const task = tasks.find(task => task.id === taskId);

    if (!task) {
        return;
    }

    // 새로운 목표 이름 입력
    const newName = prompt("목표 이름을 수정하세요.", task.name);

    // 취소 버튼을 누른 경우
    if (newName === null) {
        return;
    }

    // 빈 이름 방지
    if (newName.trim() === "") {
        alert("목표 이름을 입력해주세요.");
        return;
    }

    // 새로운 공부 시간 입력
    const newTime = prompt(
        "공부 시간을 입력해 줘. (분)",
        parseInt(task.time, 10)
    );

    if (newTime === null) {
        return;
    }

    const minutes = Number(newTime);

    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) {
        alert("공부 시간은 1분부터 600분까지 입력해주세요.");
        return;
    }

    // 새로운 분류 입력
    const newCategory = prompt(
        "분류를 입력하세요. (전공/영어/코딩/기타)",
        task.category
    );

    if (newCategory === null) {
        return;
    }

    const allowedCategories = ["전공", "영어", "코딩", "기타"];

    if (!allowedCategories.includes(newCategory.trim())) {
        alert("전공, 영어, 코딩, 기타 중 하나를 입력하세요.");
        return;
    }

    // 수정한 내용 반영
    task.name = newName.trim();
    task.time = minutes + "분";
    task.category = newCategory.trim();

    // 저장 및 화면 갱신
    saveTasks();
    renderTasks();
    showToast("✅ 목표 수정 완료");
}


// ========================================
// 목표 삭제 기능
// ========================================

function deleteTask(taskId) {

    const task = tasks.find(task => task.id === taskId);

    if (!task) {
        return;
    }

    const confirmed = confirm(
        `"${task.name}" 목표를 삭제하시겠습니까?`
    );

    // 취소를 누르면 삭제하지 않음
    if (!confirmed) {
        return;
    }

    // 해당 목표를 제외한 목록으로 변경
    tasks = tasks.filter(task => task.id !== taskId);

    // 변경 내용 저장
    saveTasks();

    // 화면 갱신
    renderTasks();
    showToast("🗑️ 목표 삭제완료");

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

function updateExperience() {

    const completedCount = getCompletedPlanCount();

    // 목표 완료로 획득한 경험치
    const taskExp = completedCount * EXP_PER_TASK;
    // 목표 경험치 + 타이머 경험치 합산
    const totalExp = taskExp + studyExp;


    // 현재 레벨 계산
    const currentLevel = Math.floor(totalExp / maxExp) + 1;

    // ========================================
    // 레벨업 감지 및 축하 알림
    // ========================================

    // 현재 레벨이 이전 레벨보다 높아졌는지 확인
    if (currentLevel > previousLevel) {

        // 레벨별 해금 아이템
        const unlockNames = {
            2: "🪟 창문",
            3: "💡 조명",
            4: "🐱 고양이",
            5: "🌿 화분"
        };

        // 이번에 새로 해금한 아이템 확인
        const unlockedItems = [];

        for (let level = previousLevel + 1; level <= currentLevel; level++) {
            if (unlockNames[level]) {
                unlockedItems.push(unlockNames[level]);
            }
        }

        // 축하 메시지 만들기
        let message = `🎉 레벨업!\nLv.${currentLevel} 달성`;

        if (unlockedItems.length > 0) {
            message += `\n\n아이템 획득\n${unlockedItems.join(", ")}`;
        }

        showToast(message, "reward");
    }

    // 현재 레벨 저장
    previousLevel = currentLevel;

    localStorage.setItem(
        "focusGrowPreviousLevel",
        String(previousLevel)
    );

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
        renderTodayPlans();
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

// 기본 집중 시간: 25분
//const FOCUS_TIME = 25 * 60;
// 테스트용 타이머 (10초)
const FOCUS_TIME = 10;

// 타이머 상태
let remainingSeconds = FOCUS_TIME;
let timerInterval = null;
let isPaused = false;

// 실제 집중한 시간(초)
let studiedSeconds = 0;

// 오늘 공부한 시간 불러오기
const studyDateKey = new Date().toLocaleDateString("en-CA");

const studyStorageKey = `focusGrowStudyTime-${studyDateKey}`;

let todayStudiedSeconds = Number(
    localStorage.getItem(studyStorageKey) || 0
);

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


// HTML 요소 가져오기
const startStudyBtn = document.getElementById("startStudyBtn");
const timerPage = document.getElementById("timerPage");
const timerDisplay = document.getElementById("timerDisplay");
const timerStatus = document.getElementById("timerStatus");
const timerProgressBar = document.getElementById("timerProgressBar");
const pauseTimerBtn = document.getElementById("pauseTimerBtn");
const endTimerBtn = document.getElementById("endTimerBtn");
const todayStudyTime = document.getElementById("todayStudyTime");


// ========================================
// 1. 시간을 00:00 형식으로 표시
// ========================================

function formatTime(seconds) {

    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;

    return (
        String(minutes).padStart(2, "0") +
        ":" +
        String(secs).padStart(2, "0")
    );
}


// ========================================
// 2. 타이머 화면 업데이트
// ========================================

function updateTimerDisplay() {

    timerDisplay.textContent = formatTime(remainingSeconds);

    // 남은 시간 비율
    const percentage = (remainingSeconds / FOCUS_TIME) * 100;

    timerProgressBar.style.width = percentage + "%";

    // 오늘 누적 공부 시간 표시
    const totalSeconds = todayStudiedSeconds + studiedSeconds;

    const totalMinutes = Math.floor(totalSeconds / 60);

    if (todayStudyTime) {
    todayStudyTime.textContent = totalMinutes + "분";
}
}


// ========================================
// 3. 타이머 실행
// ========================================

function runTimer() {

    // 중복 실행 방지
    if (timerInterval !== null) {
        return;
    }

    timerInterval = setInterval(() => {

        if (remainingSeconds > 0) {

            remainingSeconds--;
            studiedSeconds++;

            updateTimerDisplay();

        }

        // 25분이 끝났을 때
        if (remainingSeconds <= 0) {

            finishStudy(true);

        }

    }, 1000);
}


// ========================================
// 4. 공부 시작
// ========================================

startStudyBtn.addEventListener("click", () => {

    // 타이머 초기화
    remainingSeconds = FOCUS_TIME;
    studiedSeconds = 0;
    isPaused = false;

    // 버튼과 안내 문구 초기화
    pauseTimerBtn.textContent = "⏸ 일시정지";
    timerStatus.textContent = "🌱 집중하고 있어요!";

    // 홈 화면 숨기기
    showPage("timer");

    // 타이머 화면 표시
    timerPage.hidden = false;

    // 타이머 숫자 업데이트
    updateTimerDisplay();

    // 타이머 시작
    runTimer();

    // 캐릭터 공부 상태로 변경
    changeCharacter("study");

});

// ========================================
// 5. 일시정지 / 다시 시작
// ========================================

pauseTimerBtn.addEventListener("click", () => {

    if (isPaused) {

        // 다시 시작
        isPaused = false;

        pauseTimerBtn.textContent = "⏸ 일시정지";
        timerStatus.textContent = "🌱 집중하고 있어요!";

        // 캐릭터 공부 상태
        changeCharacter("study");

        // 타이머 다시 실행
        runTimer();

    } else {

        // 일시정지
        isPaused = true;

        clearInterval(timerInterval);
        timerInterval = null;

        pauseTimerBtn.textContent = "▶ 다시 시작";
        timerStatus.textContent = "☕ 잠시 쉬고 있어요!";

        // 캐릭터 피곤한 상태
        changeCharacter("tired");

    }

});


// ========================================
// 6. 공부 종료
// ========================================

endTimerBtn.addEventListener("click", () => {

    const confirmed = confirm(
        "공부를 종료할까? 지금까지 공부한 시간은 저장돼."
    );

    if (!confirmed) {
        return;
    }

    finishStudy(false);

});


// ========================================
// 7. 공부 기록 저장 및 종료
// ========================================

function finishStudy(isCompleted) {

    // 타이머 정지
    clearInterval(timerInterval);
    timerInterval = null;

    // 이번에 공부한 시간을 오늘 기록에 추가
    todayStudiedSeconds += studiedSeconds;

    localStorage.setItem(
        studyStorageKey,
        String(todayStudiedSeconds)
    );

    // 이번 공부 시간 초기화
    studiedSeconds = 0;

    // 공부를 끝까지 완료한 경우
    if (isCompleted) {
        // 타이머 완료 보상 지급
        studyExp += EXP_PER_STUDY;

        // 획득한 경험치 저장
        saveStudyExp();

        // 경험치 및 레벨 갱신
        updateExperience();

        // 기쁜 표정으로 변경
        changeCharacter("happy");

    // 타이머 화면 캐릭터 가져오기
    const timerCharacterImage =
        document.getElementById("timerCharacterImage");

    // 점프 애니메이션 시작
    if (timerCharacterImage) {
        timerCharacterImage.classList.remove("studying");
        timerCharacterImage.classList.add("celebrating");
    }

    timerStatus.textContent = "🎉 공부 완료!";

    // 3초 동안 점프한 뒤 홈 화면으로 이동
    setTimeout(() => {

        if (timerCharacterImage) {
            timerCharacterImage.classList.remove("celebrating");
        }

        timerPage.hidden = true;
        showPage("home");
        showToast("🎉 집중 공부 완료! +20 EXP", "reward");

    }, 3000);

    } else {

        // 중간 종료 시에는 바로 홈으로 이동
        changeCharacter("idle");

        timerPage.hidden = true;
        showPage("home");
        showToast("🌱 공부 시간 저장완료");
    }

}


// ========================================
// 8. 처음 공부 시간 표시
// ========================================

updateTimerDisplay();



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

    const totalMinutes = Math.floor(seconds / 60);

    const hours = Math.floor(totalMinutes / 60);

    const minutes = totalMinutes % 60;

    if (hours > 0) {
        return `${hours}시간 ${minutes}분`;
    }

    return `${minutes}분`;
}


// 저장된 날짜별 공부 시간 불러오기
function getStudySeconds(dateKey) {

    const storageKey = `focusGrowStudyTime-${dateKey}`;

    return Number(
        localStorage.getItem(storageKey) || 0
    );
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
    const completedCount = getTodayPlans().filter(
    plan => plan.completed
    ).length;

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

renderTasks();
showPage("home");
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




/* ========================================
   임시 로그인 기능
======================================== */

loginForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const loginId = document.getElementById("loginId").value.trim();
    const loginPassword = document.getElementById("loginPassword").value;

    if (!loginId || !loginPassword) {
        showToast("아이디와 비밀번호를 입력해 주세요.", "error");
        return;
    }

    // 실제 계정 인증은 추후 서버와 연결할 예정입니다.
    showMainPage();
});

/* 회원가입 버튼 클릭 */
signupMoveBtn.addEventListener("click", function() {
    showSignupPage();
});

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
showWelcomePage();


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
        localStorage.getItem("focusGrowNickname") || "FocusGrow 사용자";

    // 공부 시간과 완료 목표는 기존 기록 데이터 연결 전까지 임시 표시
    document.getElementById("mypageTotalTime").textContent = "0분";
    document.getElementById("mypageCompletedGoals").textContent = "0개";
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

    // 시작 화면 표시
    showWelcomePage();
});

/* 마이페이지에서 홈으로 돌아가기 */
document.getElementById("mypageBackBtn").addEventListener("click", function() {
    showMainPage();
});



// ========================================
// FocusGrow 학습 성향 체크리스트
// ========================================

// 1. 화면 요소 가져오기
const assessmentPage =
    document.getElementById("assessmentPage");

const assessmentForm =
    document.getElementById("assessmentForm");

const assessmentResultPage =
    document.getElementById("assessmentResultPage");

const assessmentCompleteBtn =
    document.getElementById("assessmentCompleteBtn");


// ========================================
// 2. 체크리스트 문항
// 서울아산병원 성인 ADHD 자가보고척도 참고
// 학습 상황에 맞게 재구성
// ========================================

const assessmentQuestions = [
    "공부를 시작했지만 끝까지 마무리하지 못하는 경우가 있나요?",
    "공부할 내용의 순서를 정하거나 계획을 세우기 어려운가요?",
    "공부해야 할 내용이나 학습 일정을 잊어버리나요?",
    "어렵거나 부담스러운 공부를 미루는 경우가 있나요?",
    "공부하는 동안 가만히 앉아 있기 어려운가요?",
    "공부 중 다른 행동을 하고 싶은 충동을 조절하기 어려운가요?"
];


// ========================================
// 3. 답변 및 배점 설정
// ========================================

const assessmentOptions = [
    { text: "거의 그렇지 않아요", score: 3 },
    { text: "가끔 그래요", score: 2 },
    { text: "자주 그래요", score: 1 }
];


// ========================================
// 4. 계급별 학습 지원 설정
// ========================================

const rankSettings = [
    {
        minScore: 6,
        maxScore: 9,
        rank: "baby",
        name: "아기",
        character: "👶",
        focusMinutes: 5,
        description:
            "작은 목표부터 하나씩 달성해 보세요.",
        method:
            "하나의 학습 목표와 짧은 집중 시간을 추천해요."
    },
    {
        minScore: 10,
        maxScore: 13,
        rank: "teen",
        name: "청소년",
        character: "🧑",
        focusMinutes: 15,
        description:
            "조금씩 학습 범위를 넓혀 보세요.",
        method:
            "여러 학습 목표를 나누어 관리해 보세요."
    },
    {
        minScore: 14,
        maxScore: 18,
        rank: "adult",
        name: "어른",
        character: "👨",
        focusMinutes: 25,
        description:
            "자신에게 맞는 학습 계획을 만들어 보세요.",
        method:
            "과목별 세부 목표와 자기주도 학습을 추천해요."
    }
];

// 브라우저에 저장된 계급 불러오기
let currentStudyRank = rankSettings.find(rank =>
    rank.rank === localStorage.getItem("focusGrowStudyRank")
) || null;


// ========================================
// 5. 체크리스트 문항 생성
// ========================================

function renderAssessmentQuestions() {

    const container =
        document.getElementById("assessmentQuestions");

    container.innerHTML = "";

    assessmentQuestions.forEach((question, index) => {

        // 질문 카드 생성
        const questionBox =
            document.createElement("fieldset");

        questionBox.className = "assessment-question";

        // 질문 제목 생성
        const title = document.createElement("legend");

        title.className = "assessment-question-title";

        title.textContent = `${index + 1}. ${question}`;

        questionBox.appendChild(title);

        // 답변 영역 생성
        const optionsBox = document.createElement("div");

        optionsBox.className = "assessment-options";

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

}


// ========================================
// 6. 체크리스트 화면으로 이동
// ========================================

function showAssessmentPage() {

    // 기존 화면 숨기기
    document.querySelectorAll(".app > *")
        .forEach(element => {
            element.hidden = true;
        });

    // 체크리스트 문항 생성
    renderAssessmentQuestions();

    // 체크리스트 화면 표시
    assessmentPage.hidden = false;

    window.scrollTo(0, 0);
}


// ========================================
// 7. 체크리스트 점수 계산
// ========================================

assessmentForm.addEventListener("submit", function(event) {

    event.preventDefault();

    const formData = new FormData(assessmentForm);

    let totalScore = 0;

    for (let i = 0; i < assessmentQuestions.length; i++) {

        const answer = formData.get(`question${i}`);

        if (answer === null) {
            showToast("모든 질문에 답변해 주세요.", "error");
            return;
        }

        totalScore += Number(answer);
    }

    // 점수에 맞는 계급 찾기
    currentStudyRank = rankSettings.find(rank =>
        totalScore >= rank.minScore &&
        totalScore <= rank.maxScore
    );

    if (!currentStudyRank) {
        showToast("점수를 다시 확인해 주세요.", "error");
        return;
    }

    // 결과 화면 표시
    showAssessmentResult(currentStudyRank);

});


// ========================================
// 8. 계급 결과 화면 표시
// ========================================

function showAssessmentResult(result) {

    assessmentPage.hidden = true;

    document.getElementById("assessmentCharacter")
        .textContent = result.character;

    document.getElementById("assessmentLevel")
        .textContent = result.name;

    document.getElementById("assessmentResultDescription")
        .textContent = result.description;

    document.getElementById("recommendedFocusTime")
        .textContent = result.focusMinutes + "분";

    document.getElementById("recommendedStudyMethod")
        .textContent = result.method;

    assessmentResultPage.hidden = false;

    window.scrollTo(0, 0);
}


// ========================================
// 9. 체크리스트 완료 및 홈 화면 이동
// ========================================

assessmentCompleteBtn.addEventListener("click", function() {

    // 계급 분류 여부 확인
    if (!currentStudyRank) {
        return;
    }

    // 닉네임 입력값 가져오기
    const nickname = document
        .getElementById("assessmentNickname")
        .value.trim();

    // 닉네임 빈칸 검사
    if (nickname === "") {
        showToast("닉네임을 입력해 주세요.", "error");
        document.getElementById("assessmentNickname").focus();
        return;
    }

    // 닉네임 임시 저장
    localStorage.setItem("focusGrowNickname", nickname);

    // 사용자 학습 계급 저장
    localStorage.setItem(
        "focusGrowStudyRank",
        currentStudyRank.rank
    );

    // 체크리스트 화면 및 결과 화면 숨기기
    assessmentPage.hidden = true;
    assessmentResultPage.hidden = true;

    // 입력창 초기화
    signupForm.reset();

    document.getElementById("assessmentNickname").value = "";

    // 메인 화면 표시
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
    updateExperience();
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

