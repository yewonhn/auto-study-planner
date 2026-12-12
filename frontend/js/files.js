// ========================================
// FocusGrow 학습 자료 업로드 도우미
// 목표 저장 화면에서 고른 자료(PDF/이미지)를 서버에 올리고, 공부 화면(study-docs.js)이 목록을 불러올 때 쓴다.
// 파일은 올린 본인만 볼 수 있다.
// ========================================
(function () {
    const FG = window.FocusGrow;
    if (!FG || window.focusGrowFilesLoaded) return;
    window.focusGrowFilesLoaded = true;

    const MAX_BYTES = 10 * 1024 * 1024;

    // 파일은 JSON이 아니라서 apiRequest 대신 fetch를 직접 쓴다.
    async function request(path, options = {}) {
        const token = FG.getAccessToken?.();
        if (!token) throw new Error("먼저 로그인해 주세요.");
        let response;
        try {
            response = await fetch(FG.apiBaseUrl + "/files" + path, {
                ...options,
                headers: { Authorization: "Bearer " + token }
            });
        } catch (error) {
            throw new Error("서버에 연결할 수 없습니다.");
        }
        if (!response.ok) {
            const result = await response.json().catch(() => null);
            throw new Error(result?.message || `요청 실패 (${response.status})`);
        }
        return response;
    }

    async function listFiles(kind) {
        const response = await request("?kind=" + kind);
        return (await response.json()).items || [];
    }

    // 목표 저장 화면에서 부른다: 고른 자료를 그 목표의 학습 자료로 올린다.
    async function uploadMaterial(file, goalId) {
        if (!file) {
            throw new Error("학습 자료를 선택해 주세요.");
        }

        if (file.size > MAX_BYTES) {
            throw new Error("파일은 10MB까지 올릴 수 있어요.");
        }

        const form = new FormData();

        form.append("file", file);
        form.append("kind", "MATERIAL");

        // 목표에서 업로드하면 목표 ID를 연결하고,
        // 마이페이지에서 업로드하면 독립 교재로 저장한다.
        if (goalId != null && String(goalId).trim() !== "") {
            form.append("goalId", String(goalId));
        }

        const result = await (
            await request("", {
                method: "POST",
                body: form
            })
        ).json();

        FG.showToast?.(
            "학습 자료를 올렸어요! 공부를 시작하면 옆 화면에서 볼 수 있어요.",
            "success"
        );

        return result;
    }

// 마이페이지 교재 관리에서 파일 삭제
async function deleteFile(fileId) {
    await request("/" + fileId, {
        method: "DELETE"
    });
    return true;
}

window.FocusGrowFiles = {
    uploadMaterial,
    listFiles,
    deleteFile,
    request
};
})();
