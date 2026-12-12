
// ========================================
// FocusGrow 마이페이지 및 프로필 관리
// ========================================

(function () {
    "use strict";

    const FG = window.FocusGrow;
    const $ = FG.$;

    let initialized = false;


    // ========================================
    // 1. 사용자 닉네임 조회
    // ========================================

    FG.getNickname = function () {

        const nickname = FG.readText(

            FG.storageKeys.nickname,

            "테스트 사용자"

        );

        return nickname.trim() || "테스트 사용자";
    };


    // ========================================
    // 2. 사용자 닉네임 저장
    // ========================================

    FG.setNickname = function (nickname) {

        const value = String(
            nickname ?? ""
        ).trim();


        if (
            !value ||
            value.length > 20
        ) {

            return false;
        }


        FG.writeText(

            FG.storageKeys.nickname,

            value

        );


        return true;
    };


    // ========================================
    // 3. 프로필 기본 정보 표시
    // 계급과 캐릭터는 navigation.js의 공통 함수에서 함께 갱신한다.
    // ========================================
    FG.renderProfile = function () {
        const nickname = $("mypageNickname");
        if (nickname) nickname.textContent = FG.getNickname();
        FG.updateMyPageAvatar?.();
    };


    // ========================================
    // 4. 레벨 및 경험치 표시
    // ========================================

    FG.renderProfileGrowth = function () {
        FG.calculateGrowth();
        FG.renderGrowth();
    };


    // ========================================
    // 5. 누적 학습 정보 표시
    // ========================================

    FG.renderProfileStats = function () {

        const totalTime =
            $("mypageTotalTime");

        const completedGoals =
            $("mypageCompletedGoals");


        // 전체 누적 공부 시간
        const totalSeconds =
            FG.getTotalStudySeconds();


        // 전체 완료 목표 개수
        const completedCount =
            FG.getCompletedGoalCount();


        if (totalTime) {

            totalTime.textContent =

                FG.formatStudyDuration(
                    totalSeconds
                );

        }


        if (completedGoals) {

            completedGoals.textContent =

                `${completedCount}개`;

        }
    };


    // ========================================
    // 6. 마이페이지 전체 갱신
    // ========================================

    FG.updateMyPage = function () {

        // 닉네임, 계급 및 캐릭터 표시
        FG.renderProfile();

        // 레벨 및 경험치
        FG.renderProfileGrowth();

        // 누적 학습 정보
        FG.renderProfileStats();
    };



    // ========================================
    // 닉네임 수정 모달
    // ========================================

    function openNicknameModal(currentNickname) {

        return new Promise(resolve => {

            const dialog = document.createElement("dialog");

            dialog.className = "nickname-modal";

            dialog.innerHTML = `
                <form class="nickname-modal-form">

                    <div class="nickname-modal-header">
                        <h3>닉네임 수정</h3>

                        <button type="button"
                                class="nickname-modal-close"
                                aria-label="닫기">
                            ×
                        </button>
                    </div>

                    <p>새로운 닉네임을 입력해 주세요.</p>

                    <input
                        type="text"
                        class="nickname-modal-input"
                        aria-label="새 닉네임"
                        maxlength="20"
                        placeholder="닉네임 입력"
                        autocomplete="off"
                        required
                    >

                    <div class="nickname-modal-count">
                        0 / 20
                    </div>

                    <div class="nickname-modal-actions">

                        <button type="button"
                                class="nickname-modal-cancel">
                            취소
                        </button>

                        <button type="submit"
                                class="nickname-modal-save">
                            저장
                        </button>

                    </div>

                </form>
            `;

            document.body.appendChild(dialog);

            const input = dialog.querySelector("input");
            const count = dialog.querySelector(
                ".nickname-modal-count"
            );

            input.value = currentNickname;

            function updateCount() {
                count.textContent =
                    `${input.value.length} / 20`;
            }

            updateCount();

            input.addEventListener("input", () => {
                input.setCustomValidity("");
                updateCount();
            });

            let result = null;

            dialog.querySelector("form")
                .addEventListener("submit", event => {

                    event.preventDefault();

                    const value = input.value.trim();

                    if (!value) {
                        input.setCustomValidity(
                            "닉네임을 입력해 주세요."
                        );
                        input.reportValidity();
                        return;
                    }

                    result = value;

                    dialog.close();

                });

            dialog.querySelector(".nickname-modal-cancel")
                .addEventListener("click", () => {
                    dialog.close();
                });

            dialog.querySelector(".nickname-modal-close")
                .addEventListener("click", () => {
                    dialog.close();
                });

            dialog.addEventListener("close", () => {

                dialog.remove();

                resolve(result);

            }, { once: true });

            dialog.showModal();

            input.focus();

        });

    }


    // ========================================
    // 7. 프로필 수정
    // ========================================

    FG.editProfile = async function () {

        const currentNickname =
            FG.getNickname();


        const nickname = await openNicknameModal(currentNickname);



        // 취소 버튼을 누른 경우
        if (nickname === null) {

            return;
        }


        const trimmedNickname =
            nickname.trim();


        // 빈 닉네임 검사
        if (!trimmedNickname) {

            FG.showToast(

                "닉네임을 입력해 주세요.",

                "error"

            );

            return;
        }


        // 닉네임 길이 검사
        if (trimmedNickname.length > 20) {

            FG.showToast(

                "닉네임은 20자 이하로 입력해 주세요.",

                "error"

            );

            return;
        }


        // 닉네임이 동일한 경우
        if (
            trimmedNickname === currentNickname
        ) {

            return;
        }


        // 서버에 저장한다(가입 때와 같은 규칙, 금칙어 검사는 서버가 한다).
        try {
            const result = await FG.apiRequest("/users/me/nickname", {
                method: "PATCH",
                body: { characterNickname: trimmedNickname }
            });
            if (!FG.setNickname(result?.characterNickname || trimmedNickname)) {
                throw new Error("닉네임 변경에 실패했어요.");
            }
        } catch (error) {
            FG.showToast(error?.message || "닉네임 변경에 실패했어요.", "error");
            return;
        }


        // 마이페이지 갱신
        FG.updateMyPage();


        // 변경 완료 알림
        FG.showToast(

            "닉네임을 변경했어요."

        );
    };


    // ========================================
    // 8. 마이페이지 초기화
    // ========================================


    // ========================================
    // 8. 마이페이지 초기화
    // ========================================

    FG.initMyPage = function () {

        console.log("[마이페이지 초기화 확인]", {
            initialized: initialized,
            button: !!$("manageMaterialsBtn"),
            panel: !!$("materialManagementPanel")
    });

        // 중복 이벤트 등록 방지
        if (initialized) return;

        const editProfileBtn = $("editProfileBtn");
        const manageMaterialsBtn = $("manageMaterialsBtn");
        const materialManagementPanel = $("materialManagementPanel");
        const materialManagementBackBtn = $("materialManagementBackBtn");

        const materialUploadInput = $("materialUploadInput");
        const materialUploadBtn = $("materialUploadBtn");
        const materialManagementList = $("materialManagementList");

        const mypageAddressbar =
            document.querySelector(".mypage-addressbar");

        // 프로필 화면에서 표시할 영역
        const profileSections = [
            document.querySelector(".mypage-header"),
            document.querySelector(".mypage-profile"),
            document.querySelector('[data-window-title="STUDY STATUS.EXE"]'),
            document.querySelector(".record-section"),
            document.querySelector(".mypage-actions")
        ];

        // 파일 용량 표시
        function formatFileSize(bytes) {
            if (bytes < 1024) return bytes + " B";
            if (bytes < 1024 * 1024) {
                return (bytes / 1024).toFixed(1) + " KB";
            }
            return (bytes / (1024 * 1024)).toFixed(1) + " MB";
        }

        // 목록 안내 문구
        function showMaterialMessage(message) {
            if (!materialManagementList) return;

            const p = document.createElement("p");
            p.className = "material-list-message";
            p.textContent = message;

            materialManagementList.replaceChildren(p);
        }

        // 교재 목록 표시
        function renderMaterialList(items) {
            if (!materialManagementList) return;

            materialManagementList.replaceChildren();

            if (!items.length) {
                showMaterialMessage(
                    "아직 등록된 교재가 없어요. 파일을 업로드해 보세요! 📚"
                );
                return;
            }

            items.forEach(file => {
                const item = document.createElement("div");
                item.className = "material-item";

                const info = document.createElement("div");
                info.className = "material-item-info";

                const name = document.createElement("p");
                name.className = "material-item-name";
                name.textContent = "📄 " + file.originalName;

                const meta = document.createElement("p");
                meta.className = "material-item-meta";
                meta.textContent =
                    formatFileSize(file.sizeBytes);

                info.append(name, meta);

                const actions = document.createElement("div");
                actions.className = "material-item-actions";

                // 파일 열기
                const openBtn = document.createElement("button");
                openBtn.type = "button";
                openBtn.className = "material-open-btn";
                openBtn.textContent = "열기";

                openBtn.addEventListener("click", () => {
                    const studyDocs = window.FocusGrowStudyDocs;

                    if (!studyDocs?.openMaterial) {
                        FG.showToast(
                            "자료 열기 기능을 불러오지 못했어요.",
                            "error"
                        );
                        return;
                    }

                    studyDocs.openMaterial(file);
                });

                // 파일 삭제
                const deleteBtn = document.createElement("button");
                deleteBtn.type = "button";
                deleteBtn.className = "material-delete-btn";
                deleteBtn.textContent = "삭제";

                deleteBtn.addEventListener("click", async () => {
                    const confirmed = FG.confirmAction
                        ? await FG.confirmAction({
                            message: `"${file.originalName}" 교재를 삭제할까요?`,
                            confirmText: "삭제",
                            cancelText: "취소"
                        })
                        : window.confirm(
                            `"${file.originalName}" 교재를 삭제할까요?`
                        );

                    if (!confirmed) return;

                    deleteBtn.disabled = true;

                    try {
                        await window.FocusGrowFiles.deleteFile(file.fileId);

                        FG.showToast("교재를 삭제했어요.", "success");

                        await loadMaterialList();
                    } catch (error) {
                        FG.showToast(
                            error.message || "교재를 삭제하지 못했어요.",
                            "error"
                        );
                        deleteBtn.disabled = false;
                    }
                });

                actions.append(openBtn, deleteBtn);
                item.append(info, actions);

                materialManagementList.append(item);
            });
        }

        // 서버에서 교재 목록 불러오기
        async function loadMaterialList() {
            if (!materialManagementList) return;

            showMaterialMessage("교재 목록을 불러오는 중이에요...");

            try {
                const items = await window.FocusGrowFiles.listFiles("MATERIAL");
                renderMaterialList(items);
            } catch (error) {
                showMaterialMessage(
                    error.message || "교재 목록을 불러오지 못했어요."
                );
            }
        }

        // 교재 관리 화면 열기
        function openMaterialManagement() {
            profileSections.forEach(section => {
                if (section) section.hidden = true;
            });

            if (materialManagementPanel) {
                materialManagementPanel.hidden = false;
            }

            if (mypageAddressbar) {
                mypageAddressbar.textContent =
                    "▣ focusgrow / my-profile / materials";
            }

            loadMaterialList();
        }

        // 교재 관리 화면에서 마이페이지로 돌아가기
        function closeMaterialManagement() {
            if (materialManagementPanel) {
                materialManagementPanel.hidden = true;
            }

            profileSections.forEach(section => {
                if (section) section.hidden = false;
            });

            if (mypageAddressbar) {
                mypageAddressbar.textContent =
                    "▣ focusgrow / my-profile";
            }
        }

        // 업로드 버튼 연결
        if (materialUploadBtn && materialUploadInput) {
            materialUploadBtn.addEventListener("click", () => {
                materialUploadInput.click();
            });

            materialUploadInput.addEventListener("change", async () => {
                const file = materialUploadInput.files?.[0];

                if (!file) return;

                if (file.size > 10 * 1024 * 1024) {
                    FG.showToast(
                        "파일은 10MB까지 올릴 수 있어요.",
                        "error"
                    );
                    materialUploadInput.value = "";
                    return;
                }

                materialUploadBtn.disabled = true;
                materialUploadBtn.textContent = "업로드 중...";

                try {
                    await window.FocusGrowFiles.uploadMaterial(file, null);

                    materialUploadInput.value = "";

                    await loadMaterialList();
                } catch (error) {
                    FG.showToast(
                        error.message || "교재 업로드에 실패했어요.",
                        "error"
                    );
                } finally {
                    materialUploadBtn.disabled = false;
                    materialUploadBtn.textContent = "교재 업로드";
                }
            });
        }

        // 프로필 수정 버튼 연결
        if (editProfileBtn) {
            editProfileBtn.addEventListener(
                "click",
                FG.editProfile
            );
        }

        // 교재 관리 버튼 연결
        if (manageMaterialsBtn) {
            manageMaterialsBtn.addEventListener(
                "click",
                openMaterialManagement
            );
        }

        // 마이페이지로 돌아가기 버튼 연결
        if (materialManagementBackBtn) {
            materialManagementBackBtn.addEventListener(
                "click",
                closeMaterialManagement
            );
        }

        initialized = true;

        console.log(
            "[FocusGrow] mypage.js 초기화 완료"
        );
    };


})();
