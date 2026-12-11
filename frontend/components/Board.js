
// ========================================
// FocusGrow 계급별 커뮤니티 게시판
// React Component
// ========================================

(function () {
    "use strict";

    const h = React.createElement;

    const {
        useState,
        useEffect,
        useRef
    } = React;


    // ========================================
    // 1. 게시판 기본 설정
    // ========================================

    const MAX_TITLE_LENGTH = 50;

    const MAX_CONTENT_LENGTH = 1000;

    const MAX_COMMENT_LENGTH = 300;
    // 한 페이지에 표시할 게시글 개수
    const POSTS_PER_PAGE = 5;


    const gradeNames = {

        BABY: "아기",

        CHILD: "어린이",

        ADULT: "성인"

    };


    const categoryNames = {

        FREE: "자유게시판",

        SUCCESS: "성공 후기",

        FAILURE: "다시 도전"

    };


    // ========================================
    // 2. 현재 사용자 정보
    // ========================================

    function getCurrentUser() {

        const FG = window.FocusGrow;

        return {

            loggedIn:
                FG?.state?.isLoggedIn === true,

            grade: FG?.state?.currentGrade || null
        };

    }


    // ========================================
    // 3. 계급별 게시판 접근 권한
    // ========================================

    function canAccessBoard(boardGrade) {

        const user = getCurrentUser();


        if (!user.loggedIn) {

            return false;

        }


        // 아기 단계는 접근 불가능

        if (user.grade === "BABY") {

            return false;

        }


        // 어린이는 어린이 게시판만 이용 가능

        if (user.grade === "CHILD") {

            return boardGrade === "CHILD";

        }


        // 성인은 어린이와 성인 게시판 이용 가능

        if (user.grade === "ADULT") {

            return (

                boardGrade === "CHILD" ||

                boardGrade === "ADULT"

            );

        }


        return false;

    }


    // 게시판 데이터는 서버를 단일 원본으로 사용한다.
    function request(path, method = "GET", body) {
        return window.FocusGrow.apiRequest(path, {
            method, ...(body === undefined ? {} : { body })
        });
    }

    // ========================================
    // 7. 날짜 표시
    // ========================================

    function formatDate(value) {

        const date = new Date(value);


        if (!Number.isFinite(date.getTime())) {

            return "-";

        }


        return date.toLocaleString("ko-KR", {

            year: "numeric",

            month: "2-digit",

            day: "2-digit",

            hour: "2-digit",

            minute: "2-digit",

            hour12: false

        });

    }


    // 소유권은 서버 응답의 mine 값만 사용한다.
    function isOwner(item) {
        return getCurrentUser().loggedIn && item?.mine === true;
    }

    // ========================================
    // 신고 버튼 (글/댓글 공통)
    // 누르면 사유 4개가 펼쳐지고, 하나를 고르면 onReport(reason)을 부른다.
    // ========================================

    const reportReasons = [
        ["ABUSE", "욕설·비방"],
        ["SEXUAL", "선정적"],
        ["SPAM", "도배·광고"],
        ["OTHER", "기타"]
    ];

    function ReportButton({ onReport, busy, className }) {
        const [open, setOpen] = useState(false);

        if (!open) {
            return h("button", {
                type: "button",
                className: className || "board-report-btn",
                disabled: busy,
                onClick: () => setOpen(true)
            }, "신고");
        }

        return h("span", { className: "board-report-reasons" },
            reportReasons.map(([reason, label]) => h("button", {
                key: reason,
                type: "button",
                className: "board-report-reason-btn",
                disabled: busy,
                onClick: () => { setOpen(false); onReport(reason); }
            }, label)),
            h("button", {
                type: "button",
                className: "board-report-reason-btn board-report-cancel",
                onClick: () => setOpen(false)
            }, "취소"));
    }

    // ========================================
    // 10. 사용자 계급 표시
    // ========================================

    function AuthorGrade({ grade }) {

        return h(

            "span",

            {

                className: "board-author-grade",

                "data-grade": grade

            },

            gradeNames[grade] || "미분류"

        );

    }


    // ========================================
    // 11. 게시글 작성자 정보
    // ========================================

    function PostMeta({ post, showComments = true }) {

        return h(

            "div",

            {

                className: "board-post-meta"

            },


            h(AuthorGrade, {

                grade: post.authorGrade

            }),


            h(

                "span",

                {

                    className: "board-post-author"

                },

                post.authorNickname

            ),


            h(

                "span",

                {

                    className: "board-post-date"

                },

                formatDate(post.createdAt)

            ),


            showComments

                ? h(

                    "span",

                    {

                        className: "board-post-stats"

                    },

                    `💬 ${post.commentCount ?? 0}`

                )

                : null

        );

    }


    // ========================================
    // 12. 개별 게시글 목록
    // ========================================

    function PostItem({ post, onOpen }) {

        return h(

            "article",

            {

                className: "board-post-item"

            },


            // 제목

            h(

                "button",

                {

                    type: "button",

                    className: "board-post-title",

                    onClick: () => onOpen(post.postId)

                },

                post.title

            ),


            // 내용 미리보기

            h(

                "p",

                {

                    className: "board-post-preview"

                },

                post.content

            ),


            // 작성자 및 댓글 정보

            h(PostMeta, {

                post

            })

        );

    }


    // ========================================
    // 13. 게시글 작성 / 수정 컴포넌트
    // ========================================

    function PostForm({

        boardGrade,

        category,

        editingPost,

        onSubmit,

        onCancel,
        busy

    }) {

        const [title, setTitle] = useState(

            editingPost?.title || ""

        );


        const [content, setContent] = useState(

            editingPost?.content || ""

        );


        function handleSubmit(event) {

            event.preventDefault();


            if (!title.trim() || !content.trim()) {

                window.FocusGrow?.showToast(

                    "제목과 내용을 입력해 주세요.", "error"

                );

                return;

            }


            onSubmit({

                title: title.trim(),

                content: content.trim()

            });

        }


        return h(

            "form",

            {

                className: "board-write-form",

                onSubmit: handleSubmit

            },


            h(

                "h3",

                null,

                editingPost

                    ? "게시글 수정"

                    : "✏️ 새 게시글 작성"

            ),


            // 글을 작성할 게시판

            h(

                "div",

                {

                    className: "board-write-target"

                },

                `${categoryNames[category]}`

            ),


            // 제목

            h(

                "div",

                {

                    className: "board-form-group"

                },


                h(

                    "label",

                    {

                        htmlFor: "boardPostTitleInput"

                    },

                    "제목"

                ),


                h(

                    "input",

                    {

                        id: "boardPostTitleInput",

                        type: "text",

                        value: title,

                        maxLength: MAX_TITLE_LENGTH,

                        placeholder: "제목을 입력해 주세요.",

                        required: true,

                        onChange: event =>

                            setTitle(event.target.value)

                    }

                ),


                h(

                    "span",

                    {

                        className: "board-character-count"

                    },

                    `${title.length}/${MAX_TITLE_LENGTH}`

                )

            ),


            // 내용

            h(

                "div",

                {

                    className: "board-form-group"

                },


                h(

                    "label",

                    {

                        htmlFor: "boardPostContentInput"

                    },

                    "내용"

                ),


                h(

                    "textarea",

                    {

                        id: "boardPostContentInput",

                        value: content,

                        maxLength: MAX_CONTENT_LENGTH,

                        placeholder:
                            "공부 이야기와 경험을 나누어 보세요.",

                        required: true,

                        onChange: event =>

                            setContent(event.target.value)

                    }

                ),


                h(

                    "span",

                    {

                        className: "board-character-count"

                    },

                    `${content.length}/${MAX_CONTENT_LENGTH}`

                )

            ),


            // 등록 / 취소 버튼

            h(

                "div",

                {

                    className: "board-form-actions"

                },


                h(

                    "button",

                    {

                        type: "button",

                        className: "board-cancel-btn",

                        onClick: onCancel

                    },

                    "취소"

                ),


                h(

                    "button",

                    {

                        type: "submit",

                        className: "board-submit-btn",

                        disabled:

                            busy || !title.trim() ||

                            !content.trim()

                    },

                    editingPost

                        ? "수정하기"

                        : "등록하기"

                )

            )

        );

    }


    // ========================================
    // 14. 댓글 컴포넌트
    // ========================================

    function CommentSection({

        post,

        onAddComment,

        onDeleteComment,

        onReportComment,
        busy

    }) {

        const [comment, setComment] = useState("");


        const comments = Array.isArray(post.comments)

            ? post.comments

            : [];


        async function handleSubmit(event) {

            event.preventDefault();


            if (!comment.trim()) {

                return;

            }


            const success = await onAddComment(

                post.postId,

                comment.trim()

            );


            if (success) {

                setComment("");

            }

        }


        return h(

            "section",

            {

                className: "board-comments"

            },


            h(

                "h4",

                null,

                `💬 댓글 ${comments.length}개`

            ),


            // 댓글 목록

            h(

                "div",

                {

                    className: "board-comment-list"

                },


                comments.length === 0

                    ? h(

                        "p",

                        {

                            className: "board-comment-empty"

                        },

                        "아직 댓글이 없어요."

                    )

                    : comments.map(item =>

                        h(

                            "article",

                            {

                                key: item.commentId,

                                className: "board-comment-item"

                            },


                            // 댓글 작성자 정보

                            h(

                                "div",

                                {

                                    className: "board-post-meta"

                                },


                                h(AuthorGrade, {

                                    grade: item.authorGrade

                                }),


                                h(

                                    "span",

                                    {

                                        className: "board-post-author"

                                    },

                                    item.authorNickname

                                ),


                                h(

                                    "span",

                                    {

                                        className: "board-post-date"

                                    },

                                    formatDate(item.createdAt)

                                ),


                                // 본인 댓글만 삭제 가능

                                isOwner(item)

                                    ? h(

                                        "button",

                                        {

                                            type: "button",

                                            className:
                                                "board-comment-delete-btn",

                                            onClick: () =>

                                                onDeleteComment(

                                                    post.postId,

                                                    item.commentId

                                                )

                                        },

                                        "삭제"

                                    )

                                    : h(ReportButton, {
                                        busy,
                                        className: "board-comment-delete-btn",
                                        onReport: reason => onReportComment(post.postId, item.commentId, reason)
                                    })

                            ),


                            h(

                                "p",

                                {

                                    className: "board-comment-content"

                                },

                                item.content

                            )

                        )

                    )

            ),


            // 댓글 작성

            h(

                "form",

                {

                    className: "board-comment-form",

                    onSubmit: handleSubmit

                },


                h(

                    "textarea",

                    {

                        value: comment,

                        maxLength: MAX_COMMENT_LENGTH,

                        placeholder:
                            "따뜻한 응원의 댓글을 남겨 주세요.",

                        "aria-label": "댓글 내용",

                        required: true,

                        onChange: event =>

                            setComment(event.target.value)

                    }

                ),


                h(

                    "span",

                    {

                        className: "board-character-count"

                    },

                    `${comment.length}/${MAX_COMMENT_LENGTH}`

                ),


                h(

                    "button",

                    {

                        type: "submit",

                        className: "board-comment-submit-btn",

                        disabled: busy || !comment.trim()

                    },

                    "댓글 등록"

                )

            )

        );

    }


    // ========================================
    // 15. 게시글 상세 화면
    // ========================================

    function PostDetail({

        post,

        onBack,

        onEdit,

        onDelete,

        onAddComment,

        onDeleteComment,

        onReportPost,

        onReportComment,
        busy

    }) {

        return h(

            "article",

            {

                className: "board-post-detail"

            },


            h(

                "p",

                {

                    className: "board-detail-category"

                },

                `${gradeNames[post.boardGrade]} 게시판 · ${categoryNames[post.category]}`

            ),


            h(

                "h3",

                {

                    className: "board-detail-title"

                },

                post.title

            ),


            h(PostMeta, {

                post,

                showComments: false

            }),


            h(

                "div",

                {

                    className: "board-detail-content"

                },

                post.content

            ),


            // 상세 화면 버튼

            h(

                "div",

                {

                    className: "board-detail-actions"

                },


                h(

                    "button",

                    {

                        type: "button",

                        className: "board-list-btn",

                        onClick: onBack

                    },

                    "목록으로"

                ),


                // 자신의 게시글만 수정 / 삭제

                isOwner(post)

                    ? h(

                        React.Fragment,

                        null,


                        h(

                            "button",

                            {

                                type: "button",

                                className: "board-edit-btn",

                                onClick: () => onEdit(post)

                            },

                            "수정"

                        ),


                        h(

                            "button",

                            {

                                type: "button",

                                className: "board-delete-btn",

                                onClick: () => onDelete(post.postId)

                            },

                            "삭제"

                        )

                    )

                    : h(ReportButton, {
                        busy,
                        className: "board-delete-btn",
                        onReport: reason => onReportPost(post.postId, reason)
                    })

            ),


            h(CommentSection, {

                key: post.postId,

                post,

                onAddComment,

                onDeleteComment,

                onReportComment,
                busy

            })

        );

    }


    // ========================================
    // 16. 메인 게시판 컴포넌트
    // ========================================

    function Board({ active, boardGrade, category, viewVersion }) {
        const [posts, setPosts] = useState([]);
        const [mode, setMode] = useState("list");
        const [selectedPost, setSelectedPost] = useState(null);
        const [editingPost, setEditingPost] = useState(null);
        const [hasMore, setHasMore] = useState(false);
        const [nextBeforeId, setNextBeforeId] = useState(null);
        // 게시판 페이지 관리
        const [currentPage, setCurrentPage] = useState(1);

        const [pageCursors, setPageCursors] = useState([null]);
        const [busy, setBusy] = useState(false);
        const [errorMessage, setErrorMessage] = useState("");
        const running = useRef(false);
        const mounted = useRef(false);
        const token = window.FocusGrow.getAccessToken?.();

        function isCurrent() {
            return mounted.current && active &&
                viewVersion === boardVersion &&
                token && token === window.FocusGrow.getAccessToken?.() &&
                canAccessBoard(boardGrade);
        }

        function report(error) {
            if (!isCurrent()) return;
            // 오류는 페이지 안에 띄우지 않고 알림(토스트)으로만 보여 준다.
            const message = error?.message || "게시판 요청에 실패했어요.";
            window.FocusGrow.showToast?.(message, "error");
        }

        // 요청 중복 방지. 화면/계정 변경 시 오래된 응답은 무시한다.
        async function run(action) {
            if (running.current || !isCurrent()) return false;
            running.current = true;
            setBusy(true);
            setErrorMessage("");
            try {
                await action();
                return true;
            } catch (error) {
                report(error);
                return false;
            } finally {
                running.current = false;
                if (isCurrent()) setBusy(false);
            }
        }

        // 게시글 페이지별 조회
        async function loadList(
            targetPage = 1,
            beforeId = null,
            resetHistory = true
        ) {

            const query = new URLSearchParams({
                category,
                limit: String(POSTS_PER_PAGE)
            });

            // 다음 페이지 조회 기준
            if (beforeId != null) {
                query.set("beforeId", String(beforeId));
            }

            const result = await request(
                "/posts?" + query.toString()
            );

            if (!isCurrent()) return;

            if (!Array.isArray(result?.posts)) {
                throw new Error(
                    "게시글 목록 응답이 올바르지 않아요."
                );
            }

            // 게시글 삭제 등으로 현재 페이지가 비었다면
            // 이전 페이지를 다시 조회
            if (result.posts.length === 0 && targetPage > 1) {

                const previousPage = targetPage - 1;

                return loadList(
                    previousPage,
                    pageCursors[previousPage - 1] ?? null,
                    false
                );
            }

            // 기존 목록에 추가하지 않고 새로운 페이지로 교체
            setPosts(result.posts);

            setHasMore(
                result.hasMore === true &&
                result.nextBeforeId != null
            );

            setNextBeforeId(
                result.nextBeforeId ?? null
            );

            setCurrentPage(targetPage);

            setPageCursors(previous => {

                if (resetHistory) {
                    return [null];
                }

                const updated = previous.slice(0, targetPage);

                updated[targetPage - 1] = beforeId;

                return updated;
            });
        }


        // 이전 페이지 이동
        function goPreviousPage() {

            if (busy || currentPage <= 1) return;

            const targetPage = currentPage - 1;

            run(() => loadList(
                targetPage,
                pageCursors[targetPage - 1] ?? null,
                false
            ));
        }


        // 다음 페이지 이동
        function goNextPage() {

            if (
                busy ||
                !hasMore ||
                nextBeforeId == null
            ) return;

            run(() => loadList(
                currentPage + 1,
                nextBeforeId,
                false
            ));
        }


        // 현재 페이지 새로고침
        function reloadCurrentPage() {

            return loadList(
                currentPage,
                pageCursors[currentPage - 1] ?? null,
                false
            );
        }

        async function loadDetail(postId) {
            const result = await request(`/posts/${encodeURIComponent(postId)}`);
            if (!isCurrent()) return;
            if (!result?.post || !Array.isArray(result.comments)) {
                throw new Error("게시글 상세 응답이 올바르지 않아요.");
            }
            setSelectedPost({ ...result.post, comments: result.comments });
            setMode("detail");
        }

        useEffect(() => {
            mounted.current = true;
            if (active && canAccessBoard(boardGrade)) run(() => loadList());
            return () => { mounted.current = false; };
        }, []);

        if (!active || !canAccessBoard(boardGrade)) return null;
        const filteredPosts = posts;

        function showList() {
            if (running.current) return;
            setMode("list");
            setSelectedPost(null);
            setEditingPost(null);
            run(() => reloadCurrentPage());
        }

        function validText(value, max) {
            return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;
        }

        async function handleSavePost(values) {
            if (!validText(values.title, MAX_TITLE_LENGTH) ||
                !validText(values.content, MAX_CONTENT_LENGTH)) {
                window.FocusGrow.showToast?.("제목 50자, 내용 1000자 이내로 입력해 주세요.", "error");
                return false;
            }
            if (editingPost && !isOwner(editingPost)) return false;
            return run(async () => {
                const body = { title: values.title.trim(), content: values.content.trim() };
                if (editingPost) {
                    await request(`/posts/${encodeURIComponent(editingPost.postId)}`, "PATCH", body);
                } else {
                    await request("/posts", "POST", { category, ...body });
                }
                if (!isCurrent()) return;
                // 저장 성공 후 목록 화면으로 전환. 재조회 실패가 중복 등록으로 이어지지 않게 한다.
                setMode("list");
                setSelectedPost(null);
                setEditingPost(null);
                setPosts([]);
                setHasMore(false);
                window.FocusGrow.showToast?.("게시글을 저장했어요.");
                await loadList();
            });
        }

        async function confirmDelete(message) {
            const fg = window.FocusGrow;
            if (typeof fg.confirmAction !== "function") throw new Error("확인창을 열지 못했어요.");
            return fg.confirmAction({ message, confirmText: "삭제", cancelText: "취소" });
        }

        async function handleDeletePost(postId) {
            if (selectedPost?.postId !== postId || !isOwner(selectedPost)) return;
            return run(async () => {
                if (!await confirmDelete("게시글을 삭제할까요?") || !isCurrent()) return;
                await request(`/posts/${encodeURIComponent(postId)}`, "DELETE");
                if (!isCurrent()) return;
                setMode("list");
                setSelectedPost(null);
                setPosts(old => old.filter(p => p.postId !== postId));
                setHasMore(false);
                window.FocusGrow.showToast?.("게시글을 삭제했어요.");
                await reloadCurrentPage();
            });
        }

        async function handleAddComment(postId, content) {
            if (selectedPost?.postId !== postId || !validText(content, MAX_COMMENT_LENGTH)) return false;
            let saved = false;
            await run(async () => {
                await request(`/posts/${encodeURIComponent(postId)}/comments`, "POST", { content: content.trim() });
                saved = true;
                if (!isCurrent()) return;
                window.FocusGrow.showToast?.("댓글을 등록했어요.");
                await loadDetail(postId);
                await reloadCurrentPage();
            });
            // 등록 자체가 성공하면 재조회 오류가 나더라도 중복 등록을 막기 위해 입력을 비운다.
            return saved;
        }

        async function handleDeleteComment(postId, commentId) {
            if (selectedPost?.postId !== postId ||
                !isOwner(selectedPost.comments?.find(c => c.commentId === commentId))) return;
            return run(async () => {
                if (!await confirmDelete("댓글을 삭제할까요?") || !isCurrent()) return;
                await request(`/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`, "DELETE");
                if (!isCurrent()) return;
                window.FocusGrow.showToast?.("댓글을 삭제했어요.");
                await loadDetail(postId);
                await reloadCurrentPage();
            });
        }

        // 신고: 3번 쌓이면 서버가 글/댓글을 숨긴다(hidden=true).
        async function handleReportPost(postId, reason) {
            if (selectedPost?.postId !== postId || isOwner(selectedPost)) return;
            return run(async () => {
                const result = await request(`/posts/${encodeURIComponent(postId)}/report`, "POST", { reason });
                if (!isCurrent()) return;
                window.FocusGrow.showToast?.(
                    result?.hidden ? "신고가 접수되어 글이 숨겨졌어요." : "신고했어요. 검토 후 조치할게요.");
                if (result?.hidden) {
                    setMode("list");
                    setSelectedPost(null);
                    setPosts(old => old.filter(p => p.postId !== postId));
                    await reloadCurrentPage();
                }
            });
        }

        async function handleReportComment(postId, commentId, reason) {
            const target = selectedPost?.comments?.find(c => c.commentId === commentId);
            if (selectedPost?.postId !== postId || !target || isOwner(target)) return;
            return run(async () => {
                const result = await request(
                    `/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}/report`,
                    "POST", { reason });
                if (!isCurrent()) return;
                window.FocusGrow.showToast?.(
                    result?.hidden ? "신고가 접수되어 댓글이 숨겨졌어요." : "신고했어요. 검토 후 조치할게요.");
                if (result?.hidden) {
                    await loadDetail(postId);
                    await reloadCurrentPage();
                }
            });
        }

        // ========================================
        // 22. 게시글 작성 화면
        // ========================================

        if (mode === "write") {

            return h(React.Fragment, null,
                errorMessage ? h("p", {role:"alert"}, errorMessage) : null,
                h(PostForm, {

                key: editingPost?.postId || "new",

                boardGrade,

                category,

                editingPost,

                onSubmit: handleSavePost,

                onCancel: showList,
                busy

            }));

        }


        // ========================================
        // 23. 게시글 상세 화면
        // ========================================

        if (mode === "detail" && selectedPost) {

            return h(React.Fragment, null,
                errorMessage ? h("div", {role:"alert"}, errorMessage, h("button", {type:"button", className:"board-list-btn", disabled:busy, onClick:()=>run(()=>loadDetail(selectedPost.postId))}, "다시 불러오기")) : null,
                h(PostDetail, {

                post: selectedPost,

                onBack: showList,

                onEdit: post => {

                    if (running.current || !isOwner(post)) return;

                    setEditingPost(post);

                    setMode("write");

                },

                onDelete: handleDeletePost,

                onAddComment: handleAddComment,

                onDeleteComment: handleDeleteComment,

                onReportPost: handleReportPost,

                onReportComment: handleReportComment,
                busy

            }));

        }


        // ========================================
        // 24. 게시글 목록 화면
        // ========================================

        return h(

            React.Fragment,

            null,


            h(

                "div",

                {

                    className: "board-list-header"

                },


                h(

                    "div",

                    null,


                    h(

                        "h3",

                        null,

                        categoryNames[category]

                    ),


                    h(

                        "span",

                        null,

                        `${currentPage}페이지 · 게시글 ${filteredPosts.length}개`

                    )

                ),


                h(

                    "button",

                    {

                        type: "button",

                        className: "board-write-btn",

                        disabled: busy,
                        onClick: () => {

                            setEditingPost(null);

                            setMode("write");

                        }

                    },

                    "✏️ 글 작성"

                )

            ),


            // 게시글이 없는 경우

            filteredPosts.length === 0 && !busy && !errorMessage

                ? h(

                    "div",

                    {

                        className: "board-empty"

                    },


                    h("span", null, "📝"),


                    h(

                        "strong",

                        null,

                        "아직 등록된 게시글이 없어요."

                    ),


                    h(

                        "p",

                        null,

                        "첫 번째 이야기를 작성해 보세요!"

                    )

                )


                // 게시글 목록

                : h(

                    "div",

                    {

                        className: "board-post-list"

                    },


                    filteredPosts.map(post =>

                        h(PostItem, {

                            key: post.postId,

                            post,

                            onOpen: id => run(() => loadDetail(id))

                        })

                    )

                ),


            busy ? h("p", { role: "status", className: "board-empty" }, "불러오는 중…") : null,
            errorMessage ? h("div", { role: "alert", className: "board-empty" },
                h("p", null, errorMessage),
                h("button", { type: "button", className: "board-list-btn", disabled: busy,
                    onClick: () => run(() => loadList()) }, "다시 불러오기")) : null,
            // 게시판 페이지 이동
            (currentPage > 1 || hasMore)
                ? h("nav", {

                    className: "board-pagination",

                    "aria-label": "게시글 페이지 이동"

                },

                    h("button", {

                        type: "button",

                        className: "board-page-btn",

                        disabled: busy || currentPage <= 1,

                        onClick: goPreviousPage

                    }, "◀ 이전"),


                    h("span", {

                        className: "board-current-page",

                        "aria-current": "page"

                    }, `${currentPage} 페이지`),


                    h("button", {

                        type: "button",

                        className: "board-page-btn",

                        disabled: busy || !hasMore,

                        onClick: goNextPage

                    }, "다음 ▶")

                )
                : null

        );

    }


    // ========================================
    // 25. React 연결 관리
    // ========================================

    let boardVersion = 0;
    let root = null;

    let active = false;

    let currentBoardGrade = "CHILD";

    let currentCategory = "FREE";


    function renderComponent() {

        if (!root) {

            return;

        }


        root.render(

            h(Board, {

                key: boardVersion,
                viewVersion: boardVersion,

                active,

                boardGrade: currentBoardGrade,

                category: currentCategory

            })

        );

    }


    // ========================================
    // 26. 컴포넌트 연결
    // ========================================

    function mount() {

        if (root) {

            return;

        }


        const container = document.getElementById(

            "boardReactMount"

        );


        if (!container) {

            console.error(

                "[Board] 게시판 연결 영역이 없습니다."

            );

            return;

        }


        root = ReactDOM.createRoot(container);

        renderComponent();


        console.log(

            "[Board] React 게시판 연결 완료"

        );

    }


    // ========================================
    // 27. 게시판 표시
    // ========================================

    function show(boardGrade, category = "FREE") {

        if (

            !canAccessBoard(boardGrade) ||

            !Object.prototype.hasOwnProperty.call(

                categoryNames,

                category

            )

        ) {

            hide();

            return false;

        }


        if (!root) {

            mount();

        }


        if (!root) {

            return false;

        }


        boardVersion++;
        currentBoardGrade = boardGrade;

        currentCategory = category;

        active = true;


        renderComponent();

        return true;

    }


    // ========================================
    // 28. 게시판 숨김
    // ========================================

    function hide() {

        boardVersion++;
        active = false;

        renderComponent();

    }


    // ========================================
    // 29. 외부 사용 인터페이스
    // ========================================

    window.FocusGrowBoard = {

        mount,

        show,

        hide,

        canAccessBoard

    };

})();
