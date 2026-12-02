(function () {
    "use strict";

    const FG = window.FocusGrow;

    const liveServer =
        ["5500", "5501"].includes(location.port) ||
        location.protocol === "file:";

    const TOKEN_KEY = "focusGrowApiToken";

    FG.apiBaseUrl = liveServer
        ? "http://localhost:8081/api"
        : "/api";


    // 서버 주소 변경
    FG.setApiBaseUrl = function (url) {
        FG.apiBaseUrl = url.replace(/\/+$/, "");
    };


    // JWT 토큰 조회
    FG.getAccessToken = function () {
        return sessionStorage.getItem(TOKEN_KEY);
    };


    // JWT 토큰 저장
    FG.setAccessToken = function (token) {

        if (typeof token !== "string" || !token.trim()) {
            throw new Error("인증 토큰이 올바르지 않습니다.");
        }

        sessionStorage.setItem(TOKEN_KEY, token);
    };


    // JWT 토큰 삭제
    FG.clearAccessToken = function () {
        sessionStorage.removeItem(TOKEN_KEY);
    };


    // 공통 API 요청
    FG.apiRequest = async function (
        path,
        options = {}
    ) {

        const {
            method = "GET",
            body,
            publicApi = false,
            signal
        } = options;

        const headers = {
            Accept: "application/json"
        };


        // 로그인 인증이 필요한 API
        if (!publicApi) {

            const token = FG.getAccessToken();

            if (!token) {
                throw new Error(
                    "먼저 로그인해 주세요."
                );
            }

            headers.Authorization =
                "Bearer " + token;
        }


        // JSON 요청 데이터
        if (body !== undefined) {

            headers["Content-Type"] =
                "application/json";
        }


        let response;

        try {

            response = await fetch(
                FG.apiBaseUrl + path,
                {
                    method,
                    headers,

                    body: body === undefined
                        ? undefined
                        : JSON.stringify(body),

                    signal
                }
            );

        } catch (error) {

            if (error.name === "AbortError") {
                throw error;
            }

            throw new Error(
                "서버에 연결할 수 없습니다."
            );
        }


        // 응답 데이터
        const result = await response
            .json()
            .catch(() => null);


        // 인증 만료
        if (
            response.status === 401 &&
            !publicApi
        ) {

            FG.clearAccessToken();

            FG.state.isLoggedIn = false;
            FG.state.currentUserId = null;
            FG.state.currentGrade = null;

            FG.state.pendingAssessment = null;

            window.FocusGrowStudyLive?.stop();

            FG.closeBoard?.();
            FG.closeRanking?.();

            FG.showLoginPage?.();

            FG.showToast?.(
                "로그인이 만료됐어요. 다시 로그인해 주세요.",
                "error"
            );

            FG.showToast?.(
                "로그인이 만료됐어요. 다시 로그인해 주세요.",
                "error"
            );
        }


        if (!response.ok) {

            const error = new Error(
                response.status === 401 && !publicApi
                    ? "로그인이 만료됐어요. 다시 로그인해 주세요."
                    : result?.message ||
                    `요청 실패 (${response.status})`
            );

            error.status = response.status;

            throw error;
        }

        return result;
    };


    console.log(
        "[FocusGrow] api.js 로딩 완료"
    );

})();