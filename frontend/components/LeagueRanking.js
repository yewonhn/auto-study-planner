
// ========================================
// FocusGrow 통합 리그 순위
// React Component
// ========================================

(function () {
    "use strict";

    const h = React.createElement;

    const {
        useState,
        useEffect,
        useCallback
    } = React;


    // ========================================
    // 1. 기본 설정
    // ========================================

    const RANKING_LIMIT = 10;

    const grades = {

        BABY: {
            name: "아기",
            icon: "👶"
        },

        CHILD: {
            name: "어린이",
            icon: "🧒"
        },

        ADULT: {
            name: "성인",
            icon: "🧑"
        }

    };

    const medals = {

        1: "🥇",

        2: "🥈",

        3: "🥉"

    };


    // ========================================
    // 2. 데이터 연결 설정
    // ========================================

    const config = {

        // API 연동 시 데이터 조회 함수 연결

        fetchRanking: null,

        // 로컬 누적 공부 시간 조회 함수

        getLocalStudySeconds: null

    };


    // ========================================
    // 3. 공부 시간 변환
    // ========================================

    function normalizeSeconds(value) {

        const seconds = Number(value);

        return Number.isFinite(seconds)
            ? Math.max(0, Math.floor(seconds))
            : 0;

    }


    function formatStudyTime(value) {

        const seconds = normalizeSeconds(value);

        const hours = Math.floor(seconds / 3600);

        const minutes = Math.floor(
            (seconds % 3600) / 60
        );

        const remainingSeconds = seconds % 60;


        if (hours > 0) {

            return `${hours}시간 ${minutes}분`;

        }


        if (minutes > 0) {

            return `${minutes}분 ${remainingSeconds}초`;

        }


        return `${remainingSeconds}초`;

    }


    // ========================================
    // 4. 현재 사용자 정보
    // ========================================

    function getCurrentUser() {

        const FG = window.FocusGrow;

        return {

            grade: FG?.state?.currentGrade,

            characterNickname:

                localStorage.getItem(
                    "focusGrowPreviewNickname"
                ) || "새싹",

            mine: true

        };

    }


    // ========================================
    // 5. 로컬 데이터 조회
    // ========================================

    async function fetchLocalRanking() {

        let totalStudySeconds = null;


        if (
            typeof config.getLocalStudySeconds
            === "function"
        ) {

            const value = await config.getLocalStudySeconds();

            totalStudySeconds = value == null
                ? null
                : normalizeSeconds(value);

        }


        // 서버 연동 전에는 가짜 순위를 생성하지 않음

        return {

            totalCount: null,

            myRank: null,

            myTotalStudySeconds: totalStudySeconds,

            items: [],

            local: true

        };

    }


    // ========================================
    // 6. 순위 데이터 조회
    // ========================================

    async function loadRanking(signal) {

        if (
            typeof config.fetchRanking === "function"
        ) {

            const result = await config.fetchRanking({

                limit: RANKING_LIMIT,

                signal

            });


            if (!result || !Array.isArray(result.items)) {

                throw new Error(
                    "순위 데이터 형식이 올바르지 않습니다."
                );

            }


            return {

                ...result,

                local: false

            };

        }


        return fetchLocalRanking();

    }


    // ========================================
    // 7. 순위 데이터 정렬
    // ========================================

    function sortRanking(items) {

        if (!Array.isArray(items)) {

            return [];

        }


        return items

            .map(item => ({

                ...item,

                totalStudySeconds: normalizeSeconds(
                    item.totalStudySeconds
                )

            }))

            .sort((a, b) =>

                b.totalStudySeconds -
                a.totalStudySeconds ||

                (a.rank || Infinity) -
                (b.rank || Infinity)

            )

            .slice(0, RANKING_LIMIT);

    }


    // ========================================
    // 8. 계급 표시
    // ========================================

    function GradeLabel({ grade }) {

        const info = grades[grade];


        return h(

            "span",

            {

                className: "ranking-grade",

                "data-grade": grade

            },

            info?.name || "미분류"

        );

    }


    // ========================================
    // 9. 개별 순위 항목
    // ========================================

    function RankingItem({ item }) {

        const grade = grades[item.grade];

        const rank = item.rank;


        return h(

            "div",

            {

                className:

                    "ranking-item" +

                    (item.mine ? " is-mine" : ""),

                "data-rank": rank

            },


            // 순위

            h(

                "div",

                {

                    className: "ranking-position",

                    "aria-label": `${rank}위`

                },

                medals[rank] || rank || "-"

            ),


            // 캐릭터

            h(

                "div",

                {

                    className: "ranking-avatar"

                },

                grade?.icon || "🌱"

            ),


            // 닉네임 및 학습 단계

            h(

                "div",

                {

                    className: "ranking-user-info"

                },


                h(

                    "div",

                    {

                        className: "ranking-nickname"

                    },

                    item.characterNickname || "익명",


                    item.mine

                        ? h(

                            "span",

                            {

                                className: "ranking-me-label"

                            },

                            "ME"

                        )

                        : null

                ),


                h(
                    "div",
                    {
                        className: "ranking-user-badges"
                    },

                    h(GradeLabel, {
                        grade: item.grade
                    }),

                    Number.isInteger(item.level) && item.level >= 1
                        ? h(
                            "span",
                            {
                                className: "ranking-level"
                            },
                            `Lv.${item.level} · ${
                                window.FocusGrow.getLevelName?.(item.level) || ""
                            }`
                        )
                        : null
                )

            ),


            // 누적 공부 시간

            h(

                "div",

                {

                    className: "ranking-study-time"

                },

                formatStudyTime(item.totalStudySeconds)

            )

        );

    }


    // ========================================
    // 10. 본인 순위 카드
    // ========================================

    function MyRankingCard({ rank, seconds }) {

        return h(

            "div",

            {

                className: "ranking-my-card"

            },


            h(

                "div",

                {

                    className: "ranking-my-stat"

                },

                h("span", null, "나의 순위"),

                h(

                    "strong",

                    null,

                    rank == null ? "-" : `${rank}위`

                )

            ),


            h(

                "div",

                {

                    className: "ranking-my-stat"

                },

                h("span", null, "누적 공부 시간"),

                h(

                    "strong",

                    null,

                    seconds == null

                        ? "-"

                        : formatStudyTime(seconds)

                )

            )

        );

    }


    // ========================================
    // 11. 빈 순위 목록
    // ========================================

    function EmptyRanking({ local }) {

        return h(

            "div",

            {

                className: "ranking-empty"

            },

            h("span", null, "🏆"),

            h(

                "strong",

                null,

                local

                    ? "아직 서버와 연결되지 않았어요."

                    : "아직 등록된 순위가 없어요."

            ),

            h(

                "p",

                null,

                local

                    ? "API 연결 후 전체 사용자의 순위가 표시돼요."

                    : "공부 시간을 쌓아 순위에 도전해 보세요!"

            )

        );

    }


    // ========================================
    // 12. 메인 React 컴포넌트
    // ========================================

    function LeagueRanking({ active }) {

        const [data, setData] = useState(null);

        const [loading, setLoading] = useState(false);

        const [error, setError] = useState("");

        const [updatedAt, setUpdatedAt] = useState(null);

        const [refreshKey, setRefreshKey] = useState(0);


        // ====================================
        // 순위 조회
        // ====================================

        useEffect(() => {

            if (!active) return;


            const controller = new AbortController();

            let cancelled = false;


            async function refreshRanking() {

                setLoading(true);

                setError("");

                setData(null);


                try {

                    const result = await loadRanking(
                        controller.signal
                    );


                    if (cancelled) return;


                    setData(result);

                    setUpdatedAt(new Date());


                } catch (error) {

                    if (
                        cancelled ||
                        error.name === "AbortError"
                    ) {

                        return;

                    }


                    console.error(
                        "[LeagueRanking]",
                        error
                    );


                    setError(
                        "순위 정보를 불러오지 못했어요."
                    );


                } finally {

                    if (!cancelled) {

                        setLoading(false);

                    }

                }

            }


            refreshRanking();


            return () => {

                cancelled = true;

                controller.abort();

            };

        }, [active, refreshKey]);


        // ====================================
        // 새로고침
        // ====================================

        const refresh = useCallback(() => {

            setRefreshKey(value => value + 1);

        }, []);


        if (!active) {

            return null;

        }


        // ====================================
        // 로딩 화면
        // ====================================

        if (loading) {

            return h(

                "div",

                {

                    className: "ranking-loading",

                    role: "status"

                },

                "순위 정보를 불러오는 중이에요."

            );

        }


        // ====================================
        // 오류 화면
        // ====================================

        if (error) {

            return h(

                "div",

                {

                    className: "ranking-error"

                },

                h("p", null, error),

                h(

                    "button",

                    {

                        type: "button",

                        className: "ranking-refresh-btn",

                        onClick: refresh

                    },

                    "다시 시도"

                )

            );

        }


        const items = sortRanking(data?.items);

        const myRank = data?.myRank ?? null;

        const mySeconds =
            data?.myTotalStudySeconds ?? null;

        const myUser = getCurrentUser();


        const outsideTop10 =

            myRank !== null &&

            myRank > RANKING_LIMIT &&

            !items.some(item => item.mine);


        // ====================================
        // 최종 순위 화면
        // ====================================

        return h(

            React.Fragment,

            null,


            // 본인 순위 카드

            h(MyRankingCard, {

                rank: myRank,

                seconds: mySeconds

            }),


            // TOP 10 목록 상단

            h(

                "div",

                {

                    className: "ranking-list-header"

                },

                h("h3", null, "🏅 리그 TOP 10"),

                h(

                    "span",

                    null,

                    data?.totalCount == null

                        ? "집계 전"

                        : `총 ${data.totalCount}명`

                )

            ),


            // 순위 목록

            items.length > 0

                ? h(

                    "div",

                    {

                        className: "ranking-list"

                    },

                    items.map((item, index) =>

                        h(RankingItem, {

                            key:

                                item.rankingId ??

                                `${item.rank}-${index}`,

                            item

                        })

                    )

                )

                : h(EmptyRanking, {

                    local: data?.local

                }),


            // TOP 10 밖의 본인 순위

            outsideTop10

                ? h(

                    "div",

                    {

                        className: "ranking-my-outside"

                    },


                    h(

                        "p",

                        {

                            className:
                                "ranking-my-outside-title"

                        },

                        "나의 현재 순위"

                    ),


                    h(RankingItem, {

                        item: {

                            ...myUser,

                            rank: myRank,

                            totalStudySeconds: mySeconds

                        }

                    })

                )

                : null,


            // 새로고침 영역

            h(

                "div",

                {

                    className: "ranking-refresh-area"

                },


                h(

                    "span",

                    {

                        className: "ranking-updated-at"

                    },

                    updatedAt

                        ? "마지막 조회 " +

                            updatedAt.toLocaleTimeString(

                                "ko-KR",

                                {

                                    hour: "2-digit",

                                    minute: "2-digit"

                                }

                            )

                        : "조회 전"

                ),


                h(

                    "button",

                    {

                        type: "button",

                        className: "ranking-refresh-btn",

                        disabled: loading,

                        onClick: refresh

                    },

                    "🔄 새로고침"

                )

            ),


            // 로컬 테스트 안내

            data?.local

                ? h(

                    "p",

                    {

                        className: "ranking-local-notice"

                    },

                    "현재는 로컬 테스트 상태예요. 전체 사용자 순위는 서버 연동 후 제공돼요."

                )

                : null

        );

    }


    // ========================================
    // 13. React 연결 관리
    // ========================================

    let root = null;

    let active = false;

    let renderVersion = 0;


    function renderComponent() {

        if (!root) return;


        root.render(

            h(LeagueRanking, {

                key: renderVersion,

                active

            })

        );

    }


    // ========================================
    // 14. 컴포넌트 연결
    // ========================================

    function mount() {

        if (root) return;


        const container = document.getElementById(

            "leagueRankingMount"

        );


        if (!container) {

            console.error(

                "[LeagueRanking] 연결 영역이 없습니다."

            );

            return;

        }


        root = ReactDOM.createRoot(container);

        renderComponent();

    }


    // ========================================
    // 15. 순위 화면 활성화
    // ========================================

    function show() {

        if (!root) mount();

        if (!root) return;


        active = true;

        renderVersion++;

        renderComponent();

    }


    // ========================================
    // 16. 순위 화면 비활성화
    // ========================================

    function hide() {

        active = false;

        renderComponent();

    }


    // ========================================
    // 17. 데이터 연결 설정
    // ========================================

    function configure(options = {}) {

        Object.assign(config, options);


        if (active) {

            renderVersion++;

            renderComponent();

        }

    }


    // ========================================
    // 18. 외부 사용 인터페이스
    // ========================================

    window.FocusGrowLeagueRanking = {

        mount,

        show,

        hide,

        configure,

        formatStudyTime

    };

})();
