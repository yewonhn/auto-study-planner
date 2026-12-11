
// ========================================
// FocusGrow 실시간 집중 공부 랭킹
// React Component
// ========================================

(function () {
    "use strict";

    const h = React.createElement;

    const {
        useState,
        useEffect,
        useCallback,
        useRef
    } = React;


    // ========================================
    // 1. 서버 연결 설정
    // ========================================

    const config = {

        apiBaseUrl: "",

        wsBaseUrl: "",

        getAccessToken: () => null,

        limit: 10,

        refreshInterval: 30000,

        reconnectInterval: 5000

    };


    // ========================================
    // 2. 서버 API 요청
    // ========================================

    async function requestApi(path, options = {}) {

        const token = config.getAccessToken();

        if (!token) {
            throw new Error("서버 인증 토큰이 없습니다.");
        }

        if (!config.apiBaseUrl) {
            throw new Error("서버 주소가 설정되지 않았습니다.");
        }

        const baseUrl =
            config.apiBaseUrl.replace(/\/+$/, "");

        const response = await fetch(
            baseUrl + path,
            {
                ...options,

                headers: {
                    "Content-Type": "application/json",

                    ...options.headers,

                    "Authorization": `Bearer ${token}`
                }
            }
        );

        if (!response.ok) {

            throw new Error(
                `서버 요청 실패: ${response.status}`
            );

        }

        if (response.status === 204) {
            return null;
        }

        return response.json();

    }


    // ========================================
    // 3. 공부 중인 회원 목록 조회
    // ========================================

    async function fetchLiveUsers(signal) {

        return requestApi(

            `/api/study-sessions/live?limit=${config.limit}`,

            {
                method: "GET",
                signal
            }

        );

    }


    // ========================================
    // 4. WebSocket 연결 티켓 발급
    // ========================================

    async function fetchLiveTicket(signal) {

        return requestApi(

            "/api/study-sessions/live-ticket",

            {
                method: "POST",
                signal
            }

        );

    }


    // ========================================
    // 5. 경과 시간 계산
    // ========================================

    function getElapsedSeconds(startedAt, now) {

        const startTime = new Date(startedAt).getTime();

        if (!Number.isFinite(startTime)) {
            return 0;
        }

        return Math.max(

            0,

            Math.floor((now - startTime) / 1000)

        );

    }


    // ========================================
    // 6. 공부 시간 한국어 변환
    // ========================================

    function formatDuration(seconds) {

        const hours = Math.floor(seconds / 3600);

        const minutes = Math.floor(
            (seconds % 3600) / 60
        );

        const remainingSeconds = seconds % 60;


        if (hours > 0) {

            return `${hours}시간 ${minutes}분`;

        }

        if (minutes > 0) {

            return `${minutes}분`;

        }

        return `${remainingSeconds}초`;

    }


    // ========================================
    // 7. 마지막 갱신 시간 변환
    // ========================================

    function formatUpdatedTime(timestamp) {

        if (!timestamp) {
            return "-";
        }

        return new Date(timestamp).toLocaleTimeString(

            "ko-KR",

            {
                hour12: false,
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit"
            }

        );

    }


    // ========================================
    // 8. 집중 시간 기준 TOP 10 정렬
    // ========================================

    function sortUsers(users) {

        if (!Array.isArray(users)) {
            return [];
        }

        return users

            .filter(user =>

                user &&
                user.sessionId &&
                Number.isFinite(
                    new Date(user.startedAt).getTime()
                )

            )

            .sort((a, b) => {

                const timeDifference =

                    new Date(a.startedAt).getTime() -

                    new Date(b.startedAt).getTime();

                if (timeDifference !== 0) {
                    return timeDifference;
                }

                return String(a.sessionId).localeCompare(
                    String(b.sessionId)
                );

            })

            .slice(0, config.limit);

    }


    // ========================================
    // 9. 개별 회원 랭킹 컴포넌트
    // ========================================

    function RankingItem({ user, rank, now }) {

        const elapsedSeconds = getElapsedSeconds(

            user.startedAt,

            now

        );

        const duration = formatDuration(elapsedSeconds);

        const medals = {
            1: "🥇",
            2: "🥈",
            3: "🥉"
        };

        const rankText = medals[rank] || rank;

        const className = user.mine

            ? "live-ranking-item is-mine"

            : "live-ranking-item";


        return h(

            "li",

            {
                className,

                "data-rank": rank
            },


            // 순위 및 메달

            h(

                "div",

                {
                    className: "live-ranking-rank",
                    "aria-label": `${rank}위`
                },

                rankText

            ),


            // 회원 정보

            h(

                "div",

                {
                    className: "live-ranking-user"
                },


                // 닉네임

                h(

                    "div",

                    {
                        className:
                            "live-ranking-user-header"
                    },

                    h(

                        "strong",

                        {
                            className:
                                "live-ranking-nickname"
                        },

                        user.characterNickname || "회원"

                    ),


                    // 자신의 순위 강조

                    user.mine

                        ? h(

                            "span",

                            {
                                className:
                                    "live-ranking-me"
                            },

                            "나"

                        )

                        : null

                ),


                // 집중 공부 시간

                h(

                    "p",

                    {
                        className:
                            "live-ranking-message"
                    },

                    h(

                        "span",

                        {
                            className:
                                "live-ranking-duration"
                        },

                        duration

                    ),

                    "째 집중하고 있어요!"

                )

            )

        );

    }


    // ========================================
    // 10. 메인 React 컴포넌트
    // ========================================

    function StudyLive({ active }) {

        const [users, setUsers] = useState([]);
        const [friendUsers, setFriendUsers] = useState([]);
        const [friendStatus, setFriendStatus] = useState("loading");

        const [totalCount, setTotalCount] =
            useState(null);

        const [status, setStatus] =
            useState("offline");

        const [loading, setLoading] =
            useState(false);

        const [error, setError] =
            useState(false);

        const [updatedAt, setUpdatedAt] =
            useState(null);

        const [now, setNow] =
            useState(Date.now());

        const [retryVersion, setRetryVersion] =
            useState(0);


        // 서버 시간과 클라이언트 시간 차이

        const serverOffsetRef = useRef(0);


        // 이전 연결과 구분하기 위한 참조

        const refreshRef = useRef(null);


        // ========================================
        // 11. 서버 조회 및 실시간 연결 관리
        // ========================================

        useEffect(() => {

            if (!active) {

                setUsers([]);
                setFriendUsers([]);
                setFriendStatus("loading");
                setTotalCount(null);
                setStatus("offline");
                setLoading(false);
                setError(false);
                setUpdatedAt(null);

                return;

            }

            let disposed = false;

            let socket = null;

            let reconnectTimer = null;

            let refreshTimer = null;

            let refreshing = false;

            let refreshPending = false;

            let connectingSocket = false;

            let hasSnapshot = false;
            let friendsRefreshing = false;
            let friendsPending = false;


            const controller = new AbortController();

            const signal = controller.signal;


            setLoading(true);
            setFriendUsers([]);
            setFriendStatus("loading");
            setError(false);
            setStatus("connecting");


            // ========================================
            // 12. 서버 회원 목록 갱신
            // ========================================

            // A separate authenticated snapshot includes all active accepted friends,
            // not just the first ten. An unavailable endpoint never breaks TOP 10.
            async function refreshFriends() {
                if (disposed) return;
                if (friendsRefreshing) {
                    friendsPending = true;
                    return;
                }
                friendsRefreshing = true;
                try {
                    const data = await requestApi("/api/study-sessions/live/friends", { signal });
                    if (disposed) return;
                    if (!Array.isArray(data?.items)) throw new Error("Invalid friend snapshot");
                    const seen = new Set();
                    const valid = data.items.filter(user => {
                        if (!user || !user.sessionId || user.mine || seen.has(user.sessionId) ||
                            !Number.isFinite(new Date(user.startedAt).getTime())) return false;
                        seen.add(user.sessionId);
                        return true;
                    });
                    valid.sort((a,b) => new Date(a.startedAt) - new Date(b.startedAt) ||
                        String(a.sessionId).localeCompare(String(b.sessionId)));
                    setFriendUsers(valid);
                    setFriendStatus("ready");
                } catch (err) {
                    if (disposed || err.name === "AbortError") return;

                    console.error(
                        "[FocusGrow] 실시간 친구 공부 현황 조회 실패:",
                        err
                    );

                    setFriendUsers([]);
                    setFriendStatus("error");
                }
                finally {
                    friendsRefreshing = false;
                    if (friendsPending && !disposed) {
                        friendsPending = false;
                        void refreshFriends();
                    }
                }
            }

            async function refreshUsers() {

                if (disposed) {
                    return;
                }

                if (refreshing) {

                    refreshPending = true;

                    return;

                }

                refreshing = true;
                void refreshFriends();

                try {

                    const requestStartedAt = Date.now();

                    const data = await fetchLiveUsers(signal);

                    if (disposed) {
                        return;
                    }

                    if (
                        !data ||
                        !Array.isArray(data.items)
                    ) {

                        throw new Error(
                            "회원 목록 응답 형식이 올바르지 않습니다."
                        );

                    }


                    // 서버 시각 보정

                    const serverTime = new Date(
                        data.serverTime
                    ).getTime();

                    if (Number.isFinite(serverTime)) {

                        const midpoint =

                            (requestStartedAt + Date.now()) / 2;

                        serverOffsetRef.current =

                            serverTime - midpoint;

                    }


                    // TOP 10 순위 갱신

                    setUsers(sortUsers(data.items));


                    const count = Number(data.totalCount);

                    setTotalCount(

                        data.totalCount != null &&
                        Number.isFinite(count)

                            ? count

                            : null

                    );


                    setNow(

                        Date.now() +
                        serverOffsetRef.current

                    );

                    setUpdatedAt(Date.now());

                    setError(false);

                    setLoading(false);

                    hasSnapshot = true;


                    setStatus(

                        socket &&
                        socket.readyState === WebSocket.OPEN

                            ? "online"

                            : "offline"

                    );

                } catch (err) {

                    if (
                        disposed ||
                        err.name === "AbortError"
                    ) {

                        return;

                    }

                    console.error(

                        "[StudyLive] 회원 목록 조회 실패:",

                        err

                    );


                    // 오래된 목록을 현재 기록처럼
                    // 표시하지 않도록 초기화

                    setUsers([]);
                    setTotalCount(null);
                    setError(true);
                    setLoading(false);
                    setStatus("error");

                    hasSnapshot = false;

                } finally {

                    refreshing = false;

                    if (refreshPending && !disposed) {

                        refreshPending = false;

                        void refreshUsers();

                    }

                }

            }


            refreshRef.current = refreshUsers;


            // ========================================
            // 13. WebSocket 재연결 예약
            // ========================================

            function scheduleReconnect() {

                if (disposed || reconnectTimer !== null) {
                    return;
                }

                if (!config.wsBaseUrl) {
                    return;
                }

                reconnectTimer = setTimeout(() => {

                    reconnectTimer = null;

                    void connectWebSocket();

                }, config.reconnectInterval);

            }


            // ========================================
            // 14. WebSocket 연결
            // ========================================

            async function connectWebSocket() {

                if (
                    disposed ||
                    connectingSocket ||
                    !config.wsBaseUrl
                ) {

                    return;

                }

                if (
                    socket &&
                    (
                        socket.readyState === WebSocket.OPEN ||
                        socket.readyState === WebSocket.CONNECTING
                    )
                ) {

                    return;

                }

                connectingSocket = true;


                try {

                    const data = await fetchLiveTicket(signal);

                    if (disposed) {
                        return;
                    }

                    if (!data || !data.ticket) {

                        throw new Error(
                            "WebSocket 티켓을 받지 못했습니다."
                        );

                    }


                    const wsBaseUrl =

                        config.wsBaseUrl.replace(/\/+$/, "");


                    const wsUrl =

                        `${wsBaseUrl}/ws/study-live` +

                        `?ticket=${encodeURIComponent(data.ticket)}`;


                    const connection = new WebSocket(wsUrl);

                    socket = connection;


                    // 연결 성공

                    connection.onopen = () => {

                        if (
                            disposed ||
                            socket !== connection
                        ) {

                            return;

                        }

                        setStatus("connecting");


                        // 연결되지 않았던 동안의
                        // 순위 변경까지 다시 조회

                        void refreshUsers();

                    };


                    // 서버 메시지 수신

                    connection.onmessage = event => {

                        if (
                            disposed ||
                            socket !== connection
                        ) {

                            return;

                        }

                        try {

                            const message = JSON.parse(
                                event.data
                            );


                            // 공부 시작 및 종료 알림

                            if (
                                message.type === "STARTED" ||
                                message.type === "STOPPED"
                            ) {

                                void refreshUsers();

                            }

                        } catch (err) {

                            console.error(

                                "[StudyLive] 메시지 처리 오류:",

                                err

                            );

                        }

                    };


                    // 연결 종료

                    connection.onclose = () => {

                        if (
                            disposed ||
                            socket !== connection
                        ) {

                            return;

                        }

                        socket = null;

                        setStatus(

                            hasSnapshot
                                ? "offline"
                                : "error"

                        );

                        scheduleReconnect();

                    };


                    // 연결 오류

                    connection.onerror = () => {

                        if (
                            disposed ||
                            socket !== connection
                        ) {

                            return;

                        }

                        setStatus(

                            hasSnapshot
                                ? "offline"
                                : "error"

                        );

                        connection.close();

                    };


                } catch (err) {

                    if (
                        disposed ||
                        err.name === "AbortError"
                    ) {

                        return;

                    }

                    console.error(

                        "[StudyLive] WebSocket 연결 실패:",

                        err

                    );

                    setStatus(

                        hasSnapshot
                            ? "offline"
                            : "error"

                    );

                    scheduleReconnect();

                } finally {

                    connectingSocket = false;

                }

            }


            // ========================================
            // 15. 최초 조회 및 연결 시작
            // ========================================

            async function initializeConnection() {

                await refreshUsers();

                if (!disposed) {

                    await connectWebSocket();

                }

            }


            void initializeConnection();


            // ========================================
            // 16. 주기적인 서버 목록 갱신
            // ========================================

            refreshTimer = setInterval(() => {

                void refreshUsers();

            }, config.refreshInterval);


            // ========================================
            // 17. 연결 종료 및 자원 정리
            // ========================================

            return () => {

                disposed = true;

                controller.abort();

                clearTimeout(reconnectTimer);

                clearInterval(refreshTimer);

                refreshRef.current = null;


                if (socket) {

                    socket.onopen = null;

                    socket.onmessage = null;

                    socket.onclose = null;

                    socket.onerror = null;

                    socket.close();

                    socket = null;

                }

            };

        }, [active, retryVersion]);


        // ========================================
        // 18. 1초마다 경과 시간 갱신
        // ========================================

        useEffect(() => {

            if (!active) {
                return;
            }

            const timer = setInterval(() => {

                setNow(

                    Date.now() +
                    serverOffsetRef.current

                );

            }, 1000);


            return () => {

                clearInterval(timer);

            };

        }, [active]);


        // ========================================
        // 19. 다시 연결하기
        // ========================================

        const handleRetry = useCallback(() => {

            setRetryVersion(previous => previous + 1);

        }, []);


        // ========================================
        // 20. 연결 상태 문구
        // ========================================

        const statusText = {

            online: "LIVE",

            connecting: "연결 중",

            offline: active && updatedAt && !error

                ? "주기적 갱신"

                : "연결 대기",

            error: "연결 오류"

        };


        // ========================================
        // 21. React 화면 렌더링
        // ========================================

        return h(

            React.Fragment,

            null,


            // 랭킹 제목

            h(

                "div",

                {
                    className:
                        "live-ranking-header"
                },

                h(
                    "h3",
                    null,
                    "🏆 실시간 집중 랭킹"
                ),


                // 서버 연결 상태

                h(

                    "span",

                    {
                        id: "liveRankingStatus",

                        className:
                            "live-ranking-badge",

                        "data-status": status
                    },

                    h(

                        "span",

                        {
                            className:
                                "live-status-dot"
                        }

                    ),

                    h(

                        "span",

                        {
                            id:
                                "liveRankingStatusText"
                        },

                        statusText[status]

                    )

                )

            ),


            // 랭킹 설명

            h(

                "p",

                {
                    className:
                        "live-ranking-description"
                },

                "지금 함께 공부하고 있는 회원들이에요!"

            ),


            // 현재 공부 중인 회원 수

            h(

                "div",

                {
                    className:
                        "live-ranking-summary"
                },

                h(

                    "span",

                    null,

                    "🌱 현재 공부 중인 회원"

                ),

                h(

                    "strong",

                    {
                        id:
                            "liveRankingUserCount"
                    },

                    totalCount === null

                        ? "확인 중"

                        : `${totalCount}명`

                )

            ),


            // Friends are a separate view; the global TOP 10 remains unchanged.
            active && h("section", { className: "live-friends-panel", "aria-label": "지금 공부 중인 친구" },
                h("div", { className: "live-friends-title" },
                    h("strong", null, "지금 공부 중인 친구"),
                    h("span", null, friendStatus === "ready" ? `${friendUsers.length}명` : "FRIENDS")),
                friendStatus === "loading" ? h("p", { className: "live-friends-note" }, "친구 공부 현황을 확인하고 있어요.") :
                friendStatus === "error" ? h("p", { className: "live-friends-note" }, "친구 공부 현황을 불러올 수 없어요.") :
                !friendUsers.length ? h("p", { className: "live-friends-note" }, "지금 공부 중인 친구가 없어요.") :
                h("ul", { className: "live-friends-list" }, friendUsers.map(user =>
                    h("li", { key: user.sessionId, className: "live-friends-item" },
                        h("span", { className: "live-friends-dot", "aria-hidden": "true" }),
                        h("div", { className: "live-friends-info" },
                        h("strong", { className: "live-friends-name" },
                            user.characterNickname || "친구"
                        ),
                        h("span", {
                            className: "live-friends-grade",
                            "data-grade": user.grade
                        },
                            ({
                                BABY: "아기",
                                CHILD: "어린이",
                                ADULT: "어른"
                            })[user.grade] || "미분류"
                        )
                    ),
                        h("span", { className: "live-friends-duration" }, formatDuration(getElapsedSeconds(user.startedAt, now)))
                    )
                ))
            ),

            // TOP 10 제목

            h(

                "div",

                {
                    className:
                        "live-ranking-title"
                },

                h(
                    "strong",
                    null,
                    "집중 공부 TOP 10"
                ),

                h(
                    "span",
                    null,
                    "집중 시간순"
                )

            ),


            // 회원별 랭킹 목록

            h(

                "ol",

                {
                    id: "liveRankingList",

                    className:
                        "live-ranking-list",

                    hidden: users.length === 0
                },

                users.map((user, index) =>

                    h(

                        RankingItem,

                        {
                            key: user.sessionId,

                            user,

                            rank: index + 1,

                            now
                        }

                    )

                )

            ),


            // 공부 중인 회원이 없는 경우

            h(

                "div",

                {
                    id: "liveRankingEmpty",

                    className:
                        "live-ranking-empty",

                    hidden:

                        !active ||
                        loading ||
                        error ||
                        updatedAt === null ||
                        users.length > 0
                },

                h("span", null, "🌱"),

                h(

                    "strong",

                    null,

                    "아직 공부 중인 회원이 없어요."

                ),

                h(

                    "p",

                    null,

                    "가장 먼저 집중 공부를 시작해 보세요!"

                )

            ),


            // 로딩 화면

            h(

                "div",

                {
                    id: "liveRankingLoading",

                    className:
                        "live-ranking-loading",

                    hidden: active && !loading
                },

                active

                    ? "공부 현황을 불러오고 있어요."

                    : "공부 현황 연결을 기다리고 있어요."

            ),


            // 서버 연결 오류 화면

            h(

                "div",

                {
                    id: "liveRankingError",

                    className:
                        "live-ranking-error",

                    hidden: !active || !error
                },

                h(

                    "p",

                    null,

                    "실시간 공부 현황을 불러오지 못했어요."

                ),

                h(

                    "button",

                    {
                        type: "button",

                        id: "liveRankingRetryBtn",

                        className:
                            "live-ranking-retry-btn",

                        onClick: handleRetry
                    },

                    "다시 연결하기"

                )

            ),


            // 마지막 업데이트 시간

            h(

                "div",

                {
                    className:
                        "live-ranking-footer"
                },

                h(

                    "span",

                    null,

                    "마지막 업데이트"

                ),

                h(

                    "time",

                    {
                        id:
                            "liveRankingUpdatedAt"
                    },

                    formatUpdatedTime(updatedAt)

                )

            )

        );

    }


    // ========================================
    // 22. React 컴포넌트 연결
    // ========================================

    let root = null;

    let isActive = false;


    function renderComponent() {

        if (!root) {
            return;
        }

        root.render(

            h(

                StudyLive,

                {
                    active: isActive
                }

            )

        );

    }


    function mount() {

        if (root) {
            return;
        }

        const container = document.getElementById(

            "liveRankingSection"

        );

        if (!container) {

            console.error(

                "[StudyLive] 랭킹 영역을 찾지 못했습니다."

            );

            return;

        }

        root = ReactDOM.createRoot(container);

        renderComponent();


        console.log(

            "[StudyLive] React 컴포넌트 연결 완료"

        );

    }


    // ========================================
    // 23. 랭킹 조회 시작 및 종료
    // ========================================

    function start() {

        if (!root) {
            mount();
        }

        if (isActive) {
            return;
        }

        isActive = true;

        renderComponent();

    }


    function stop() {

        isActive = false;

        renderComponent();

    }


    // ========================================
    // 24. 외부 서버 설정 연결
    // ========================================

    function configure(options = {}) {

        Object.assign(config, options);

    }


    // ========================================
    // 25. 외부 사용 인터페이스
    // ========================================

    window.FocusGrowStudyLive = {

        mount,

        start,

        stop,

        configure

    };

})();
