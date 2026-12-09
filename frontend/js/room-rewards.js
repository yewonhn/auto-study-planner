/* ========================================
   FocusGrow 공부방 보상 및 캐릭터 관리
======================================== */
const ASSET_PATH = new URL("../assets/pixel/", document.currentScript.src).href;
const REWARD_ORDER = [
    { category: "room", element: "roomBackground", files: ["study-room-01.png"] },
    { category: "character", element: "characterReward", files: ["characters/character-01.png", "characters/character-02.png", "characters/character-03.png"] },
    { category: "cat", element: "catReward", files: ["cats/cat-01.png", "cats/cat-02.png", "cats/cat-03.png"] },
    { category: "light", element: "lightReward", files: ["lights/light-01.png", "lights/light-02.png", "lights/light-03.png"] },
    { category: "prop", element: "propReward", files: ["props/prop-01.png", "props/prop-02.png", "props/prop-03.png"] },
    { category: "wall", element: "wallReward", files: ["walls/wall-01.png", "walls/wall-02.png", "walls/wall-03.png"] }
];

// 기존 저장 키와 보상 자료 구조 유지. 실제 서버 보상 지급 API는 별도 연동 대상.
function getRoomRewards(userId) {
    if (userId == null) return [];
    try {
        const data = JSON.parse(localStorage.getItem(`focusGrowRewards-${userId}`) || "[]");
        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.error("공부방 보상 조회 실패:", error);
        return [];
    }
}

function unlockNextReward(userId, goalId) {
    if (userId == null || goalId == null) return null;
    const rewards = getRoomRewards(userId);
    if (rewards.some(item => String(item.goalId) === String(goalId))) return null;
    if (rewards.length >= REWARD_ORDER.length) return null;
    const reward = REWARD_ORDER[rewards.length];
    const newReward = {
        goalId,
        category: reward.category,
        file: reward.files[Math.floor(Math.random() * reward.files.length)]
    };
    rewards.push(newReward);
    localStorage.setItem(`focusGrowRewards-${userId}`, JSON.stringify(rewards));
    renderRoomRewards(userId);
    const rewardNames = {room:"공부방",character:"캐릭터",cat:"고양이",light:"천장 조명",prop:"바닥 꾸미기",wall:"벽꾸미기"};
    window.showFocusGrowToast?.({
        type: "reward",
        title: "REWARD.EXE",
        message: "NEW ITEM UNLOCKED!",
        description: `${rewardNames[newReward.category]} 획득! · COLLECTION ${rewards.length}/6`,
        image: ["prop", "wall"].includes(newReward.category) ? "" : ASSET_PATH + newReward.file,
        icon: "★"
    });
    return newReward;
}

let roomCharacter = null;
let roomUserId = null;
let studyOwner = null;
let studying = false;
let motionTimer = null;
let temporaryMotion = null;
let happyUntil = 0;
let happyOwner = null;
const MOTIONS = ["wave", "study", "walk", "happy"];
const MOTION_DURATION = 2500;
const WALK_DURATION = 3120; // 4프레임 × 130ms × 6회

function roomSessionKey() {
    const fg = window.FocusGrow;
    // 실제 로그인 세션을 메모리에서만 비교한다. 토큰은 저장하지 않는다.
    if (fg?.state) return fg.state.isLoggedIn ? (fg.getAccessToken?.() ?? null) : null;
    return roomUserId;
}

function isCurrentRoomOwner() {
    const fg = window.FocusGrow;
    if (!fg?.state) return roomUserId != null; // 서버 없는 디자인 미리보기
    const currentId = fg.getRoomRewardUserId?.();
    return Boolean(fg.state.isLoggedIn && currentId != null && roomUserId === String(currentId));
}

function clearRoomMotion() {
    clearTimeout(motionTimer);
    motionTimer = null;
    temporaryMotion = null;
}

// 버튼 표시 및 캐릭터 이미지 업데이트. 같은 GIF는 다시 로드하지 않는다.
function applyRoomMotion(motion) {
    const element = document.getElementById("characterReward");
    if (!element || !roomCharacter || !isCurrentRoomOwner()) return;
    const base = ASSET_PATH + roomCharacter.file;
    const reducedWalk = motion === "walk" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const path = motion === "idle" || reducedWalk ? base :
        ASSET_PATH + roomCharacter.file.replace(/\.png$/i, "") + "/" + motion + ".gif";
    if (element.src !== path) {
        element.onerror = motion === "idle" ? null : () => {
            element.onerror = null;
            element.src = base;
        };
        element.src = path;
    }
    const walking = motion === "walk" && !reducedWalk;
    if (walking && !element.classList.contains("walking")) {
        void element.offsetWidth;
        element.classList.add("walking");
    } else if (!walking) element.classList.remove("walking");
    document.querySelectorAll("#characterActions button").forEach(button => {
        button.classList.toggle("active", button.dataset.motion === motion);
    });
}

function restoreRoomMotion() {
    const session = roomSessionKey();
    if (!isCurrentRoomOwner()) return;
    if (temporaryMotion) {
        applyRoomMotion(temporaryMotion);
        return;
    }
    if (happyOwner != null && happyOwner === session && Date.now() < happyUntil) {
        applyRoomMotion("happy");
        return;
    }
    applyRoomMotion(studying && session != null && studyOwner === session ? "study" : "idle");
}

// 기존 성장 시스템, 미리보기와 동일한 함수명 유지.
function renderRoomRewards(userId) {
    const nextUser = userId == null ? null : String(userId);
    if (roomUserId !== nextUser) {
        // 계정 변경 시 수동 액션 초기화. 같은 로그인 세션의 종료 축하는 유지.
        if (temporaryMotion || happyOwner !== roomSessionKey()) {
            clearRoomMotion();
            happyOwner = null;
            happyUntil = 0;
        }
    }
    roomUserId = nextUser;
    const rewards = getRoomRewards(userId);
    REWARD_ORDER.forEach(item => {
        const element = document.getElementById(item.element);
        if (!element) return;
        const owned = rewards.find(reward => reward.category === item.category && item.files.includes(reward.file));
        element.hidden = !owned;
        if (!owned) {
            element.onerror = null;
            element.classList.remove("walking");
            element.removeAttribute("src");
        } else if (item.category !== "character") {
            const path = ASSET_PATH + owned.file;
            if (element.src !== path) element.src = path;
        }
    });
    const lockedRoom = document.getElementById("lockedRoom");
    if (lockedRoom) lockedRoom.hidden = rewards.some(item => item.category === "room");
    roomCharacter = rewards.find(item => item.category === "character" && REWARD_ORDER[1].files.includes(item.file)) || null;
    if (!roomCharacter && temporaryMotion) clearRoomMotion();
    const actionLock = document.getElementById("characterActionLock");
    if (actionLock) actionLock.hidden = Boolean(roomCharacter);
    const actionStatus = document.getElementById("actionStatusText");
    if (actionStatus) {
        actionStatus.textContent = roomCharacter ? "STATUS: READY" : "STATUS: LOCKED";
        actionStatus.classList.toggle("is-ready", Boolean(roomCharacter));
    }
    document.querySelectorAll("#characterActions button").forEach(button => {
        button.disabled = !roomCharacter;
        button.classList.remove("active");
    });
    restoreRoomMotion();
}

// ACTION.EXE 버튼: 액션 재생 후 현재 공부/대기 상태로 복귀.
function playCharacterMotion(motion) {
    if (!roomCharacter || !isCurrentRoomOwner() || !MOTIONS.includes(motion)) return;
    if (motion === "walk" && temporaryMotion === "walk") return;
    clearRoomMotion();
    happyUntil = 0;
    happyOwner = null;
    temporaryMotion = motion;
    applyRoomMotion(motion);
    motionTimer = setTimeout(() => {
        clearRoomMotion();
        restoreRoomMotion();
    }, motion === "walk" ? WALK_DURATION : MOTION_DURATION);
}

// 타이머 상태 연결. STUDY는 타이머가 종료될 때까지 지속한다.
function setRoomCharacterState(state) {
    const session = roomSessionKey();
    clearRoomMotion();
    happyUntil = 0;
    happyOwner = null;
    studying = state === "study" && session != null;
    studyOwner = studying ? session : null;
    if (state === "happy" && session != null) {
        happyOwner = session;
        happyUntil = Date.now() + MOTION_DURATION;
        motionTimer = setTimeout(() => {
            happyOwner = null;
            happyUntil = 0;
            motionTimer = null;
            restoreRoomMotion();
        }, MOTION_DURATION);
    }
    restoreRoomMotion();
}

// 기존 전역 함수 사용 방식 유지.
window.setRoomCharacterState = setRoomCharacterState;
document.addEventListener("click", event => {
    const button = event.target.closest("#characterActions button[data-motion]");
    if (!button || button.disabled) return;
    playCharacterMotion(button.dataset.motion);
});
console.log("FocusGrow 공부방 보상 시스템 연결 완료");
