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

const maxExp = 100; //레벨업에 필요한 경험치 100
//목표 6개 완료하면 6*20 =120 exp
//레벨이 올라가도 누적 경험치가 사라지는게 아니라 다음레벨을 계산하는데 사용함



function renderTasks(notify = false) {
    const taskList = document.getElementById("taskList");
    taskList.replaceChildren();

    if (tasks.length === 0) {
        const empty = document.createElement("p");
        empty.className = "plan-empty";
        empty.textContent = "오늘 등록된 학습 목표가 없어요.";
        taskList.append(empty);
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
        const info = document.createElement("div");
        info.className = "task-info";
        const title = document.createElement("div");
        title.className = "task-name";
        title.textContent = schedule.title;
        const summary = document.createElement("div");
        summary.className = "task-time";
        summary.textContent = "오늘의 학습량";
        const amount = document.createElement("span");
        amount.className = "tag";
        amount.textContent = `${schedule.amount}${schedule.unit || ""}`;
        info.append(title, summary);
        row.append(checkbox, info, amount);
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
    const character = FocusGrowPlanning.character?.();
    const totalExp = FocusGrowPlanning.character ? (character?.experience ?? 0) : taskExp + FocusGrowTimer.experience();


    // 현재 레벨 계산
    const currentLevel = character?.level ?? Math.floor(totalExp / maxExp) + 1;

    // ========================================
    // 레벨업 감지 및 축하 알림
    // ========================================

    // 현재 레벨이 이전 레벨보다 높아졌는지 확인
    const levelKey = `focusGrowPreviousLevel-${FocusGrowPlanning.userId()}${FocusGrowTimer.progressSuffix}`;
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

        if (notify === "timer") {
            document.getElementById("timerLevelNotice").textContent = message;
        } else {
            alert(message);
        }
    }

    // 현재 레벨 저장
    previousLevel = currentLevel;

    if (FocusGrowPlanning.userId()) {
        const latest = String(Math.max(acknowledged, currentLevel));
        if (localStorage.getItem(levelKey) !== latest) localStorage.setItem(levelKey, latest);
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
        Math.floor(currentExp);

    document.getElementById("maxExp").textContent =
        maxExp;

    // 경험치 막대 업데이트
    document.getElementById("expProgressBar").style.width =
        expPercentage + "%";
    document.getElementById("timerProgressBar").style.width =
        expPercentage + "%";
    document.getElementById("timerExp").textContent =
        `Lv.${currentLevel} · ${Math.floor(currentExp)} / ${maxExp} EXP`;

    // 다음 레벨까지 필요한 경험치
    const remainingExp = character ? character.nextLevelExperience - totalExp : Math.ceil(maxExp - currentExp);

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
    const storageKey = `focusGrowUnlocked-${item.id}${FocusGrowTimer.progressSuffix}`;

    // 이전에 획득한 적이 있는지 확인
    let unlocked =
        localStorage.getItem(storageKey) === "true";

    // 현재 레벨이 해금 레벨 이상이면 획득
    if (!unlocked && currentLevel >= item.level) {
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
    FocusGrowAdultGoals.hide();
    timerPage.hidden = true;
    recordPage.hidden = true;
    boardPage.hidden = true;
    document.getElementById("myPage").hidden = true;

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

        if (FocusGrowPlanning.grade() === "ADULT") {
            FocusGrowPlanning.openAdultGoals();
        } else {
            goalPage.hidden = false;
        }

    }

    else if (pageName === "timer") {
        document.querySelector(".header").hidden = false;
        document.querySelector(".top-menu").hidden = false;
        timerPage.hidden = false;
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


    FocusGrowTimer.syncControls();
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

    const badge = document.getElementById("homeStudyRank");
    const grade = FocusGrowPlanning.grade();
    const setting = grade ? gradeSettings[grade] : null;
    badge.textContent = setting ? `${setting.character} ${setting.name}` : "미분류";
    badge.dataset.rank = grade?.toLowerCase() || "";

    // 기존 홈 화면 표시
    showPage("home");

    window.scrollTo(0, 0);
}

let toastTimeout;
function showToast(message, type = "success") {
    const toast = document.getElementById("toastMessage");
    clearTimeout(toastTimeout);
    toast.textContent = message;
    toast.className = "toast-message show";
    if (type === "error") toast.classList.add("error");
    toastTimeout = setTimeout(() => toast.classList.remove("show"), 3000);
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
logoutBtn.addEventListener("click", async function() {
    if (!await FocusGrowTimer.finishBeforeLogout()) return;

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

// 제출: 캐릭터 닉네임 + 20개 답변을 서버로 보내고, 서버가 정한 등급을 보여 준다.
assessmentForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    if (assessmentSubmitBtn.disabled) {
        return;
    }

    const nickname = document.getElementById("assessmentNickname").value.trim();

    if (nickname === "") {
        alert("캐릭터 닉네임을 입력해 주세요.");
        document.getElementById("assessmentNickname").focus();
        return;
    }

    const formData = new FormData(assessmentForm);
    const answers = [];

    for (let i = 0; i < assessmentQuestionCount; i++) {

        const answer = formData.get(`question${i}`);

        if (answer === null) {
            alert(`${i + 1}번 질문에 답변해 주세요.`);
            return;
        }

        answers.push(Number(answer));
    }

    assessmentSubmitBtn.disabled = true;

    try {
        const result = await FocusGrowPlanning.submitDiagnosis(answers, nickname);
        showAssessmentResult(result);
    } catch (error) {
        FocusGrowPlanning.showError(error);
    } finally {
        assessmentSubmitBtn.disabled = false;
    }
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
    document.getElementById("assessmentScore").textContent = `집중력 점수 ${result.score}점 (20~100점)`;
    document.getElementById("assessmentResultDescription").textContent = setting.description;
    document.getElementById("recommendedFocusTime").textContent = setting.focusMinutes + "분";
    document.getElementById("recommendedStudyMethod").textContent = setting.method;

    assessmentResultPage.hidden = false;
    window.scrollTo(0, 0);
}

// 결과 확인 후 홈 화면으로 이동
assessmentCompleteBtn.addEventListener("click", async function() {

    assessmentPage.hidden = true;
    assessmentResultPage.hidden = true;

    showMainPage();

    try {
        await FocusGrowPlanning.refresh();
    } catch (error) {
        FocusGrowPlanning.showError(error);
    }
});
