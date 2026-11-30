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
    localStorage.setItem(`focusGrowStudyExp-${FocusGrowPlanning.userId()}`, String(studyExp));
}

const maxExp = 100; //레벨업에 필요한 경험치 100
//목표 6개 완료하면 6*20 =120 exp
//레벨이 올라가도 누적 경험치가 사라지는게 아니라 다음레벨을 계산하는데 사용함



function renderTasks(notify = false) {
    const taskList = document.getElementById("taskList");
    taskList.replaceChildren();

    if (tasks.length === 0) {
        taskList.textContent = "오늘 배정된 일정이 없습니다.";
    }

    for (const schedule of tasks) {
        const row = document.createElement("label");
        row.className = "task";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = schedule.completed;
        checkbox.disabled = schedule.completed;
        checkbox.setAttribute("aria-label", schedule.title + " 완료");
        checkbox.addEventListener("change", async () => {
            checkbox.disabled = true;
            try {
                await FocusGrowPlanning.complete(schedule.scheduleId);
            } catch (error) {
                checkbox.checked = schedule.completed;
                checkbox.disabled = schedule.completed;
                FocusGrowPlanning.showError(error);
            }
        });
        const title = document.createElement("span");
        title.className = "task-name";
        title.textContent = schedule.title + " · 배정량 " + schedule.amount;
        row.append(checkbox, title);
        taskList.append(row);
    }

    document.getElementById("completedCount").textContent =
        tasks.filter(schedule => schedule.completed).length;
    document.getElementById("totalCount").textContent = tasks.length;
    updateExperience(notify);
    FocusGrowTimer.refreshOptions();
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

    // 완료한 일정으로 획득한 화면 경험치
    const taskExp = completedScheduleCount * EXP_PER_TASK;

    // 목표 경험치 + 타이머 경험치 합산
    const totalExp = taskExp + studyExp;


    // 현재 레벨 계산
    const currentLevel = Math.floor(totalExp / maxExp) + 1;

    // ========================================
    // 레벨업 감지 및 축하 알림
    // ========================================

    // 현재 레벨이 이전 레벨보다 높아졌는지 확인
    const levelKey = `focusGrowPreviousLevel-${FocusGrowPlanning.userId()}`;
    const acknowledged = Number(localStorage.getItem(levelKey) || currentLevel);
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
        alert(message);
    }

    // 현재 레벨 저장
    previousLevel = currentLevel;

    if (FocusGrowPlanning.userId()) {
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

    // 모든 화면 숨기기
    document.querySelectorAll(".app > *")
        .forEach(element => {
            element.hidden = true;
        });

    // 메인 화면의 상단 영역 표시
    document.querySelector(".header").hidden = false;

    // 하단 메뉴 표시
    document.querySelector(".top-menu").hidden = false;

    // 기존 홈 화면 표시
    showPage("home");

    window.scrollTo(0, 0);
}

loginForm.addEventListener("submit", FocusGrowPlanning.login);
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
showWelcomePage();


/* ========================================
   FocusGrow 회원가입 입력값 검사
======================================== */

signupForm.addEventListener("submit", FocusGrowPlanning.signup);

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
        FocusGrowPlanning.nickname();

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

    FocusGrowPlanning.logout();
    showWelcomePage();
});

/* 마이페이지에서 홈으로 돌아가기 */
document.getElementById("mypageBackBtn").addEventListener("click", function() {
    showMainPage();
});

FocusGrowTimer.initialize();
FocusGrowPlanning.initialize();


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

// 현재 사용자의 학습 지원 계급
let currentStudyRank = null;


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
            alert("모든 질문에 답변해 주세요.");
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
        alert("점수를 다시 확인해 주세요.");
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
        alert("닉네임을 입력해 주세요.");
        document.getElementById("assessmentNickname").focus();
        return;
    }

    // 닉네임 임시 저장
    localStorage.setItem("focusGrowNickname", nickname);

    // 체크리스트 화면 및 결과 화면 숨기기
    assessmentPage.hidden = true;
    assessmentResultPage.hidden = true;

    // 입력창 초기화
    signupForm.reset();

    document.getElementById("assessmentNickname").value = "";

    // 메인 화면 표시
    showMainPage();

});



