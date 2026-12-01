
// ========================================
// FocusGrow 계급별 커뮤니티 게시판
// React Component
// ========================================

(function () {
    "use strict";

    const h = React.createElement;

    const {
        useState,
        useEffect
    } = React;


    // ========================================
    // 1. 게시판 기본 설정
    // ========================================

    const STORAGE_KEY = "focusGrowBoardPosts";

    const MAX_TITLE_LENGTH = 50;

    const MAX_CONTENT_LENGTH = 1000;

    const MAX_COMMENT_LENGTH = 300;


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

            id:
                FG?.state?.currentUserId || null,

            grade:
                FG?.state?.currentGrade || null,

            nickname:

                localStorage.getItem(
                    "focusGrowNickname"
                ) || "새싹"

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


    // ========================================
    // 4. 게시글 불러오기
    // ========================================

    function getPosts() {

        try {

            const saved = localStorage.getItem(

                STORAGE_KEY

            );


            if (!saved) {

                return [];

            }


            const posts = JSON.parse(saved);


            return Array.isArray(posts)

                ? posts

                : [];

        } catch (error) {

            console.error(

                "[Board] 게시글 조회 실패:",

                error

            );

            return [];

        }

    }


    // ========================================
    // 5. 게시글 저장
    // ========================================

    function savePosts(posts) {

        try {

            localStorage.setItem(

                STORAGE_KEY,

                JSON.stringify(posts)

            );


            window.dispatchEvent(

                new Event("focusgrow:board-changed")

            );


            return true;

        } catch (error) {

            console.error(

                "[Board] 게시글 저장 실패:",

                error

            );


            window.FocusGrow?.showToast(

                "게시글을 저장하지 못했어요.", "error"

            );


            return false;

        }

    }


    // ========================================
    // 6. 게시글 ID 생성
    // ========================================

    function createId() {

        if (window.crypto?.randomUUID) {

            return crypto.randomUUID();

        }

        return (

            Date.now().toString(36) +

            Math.random().toString(36).slice(2)

        );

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


    // ========================================
    // 8. 게시판별 게시글 필터링
    // ========================================

    function filterPosts(posts, boardGrade, category) {

        if (!canAccessBoard(boardGrade)) {

            return [];

        }


        return posts

            .filter(post =>

                post.boardGrade === boardGrade &&

                post.category === category

            )

            .sort((a, b) =>

                new Date(b.createdAt).getTime() -

                new Date(a.createdAt).getTime()

            );

    }


    // ========================================
    // 9. 자신의 게시글 / 댓글 확인
    // ========================================

    function isOwner(item) {

        const user = getCurrentUser();


        return Boolean(

            user.loggedIn &&

            user.id &&

            item.authorId &&

            user.id === item.authorId

        );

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

                    `💬 ${post.comments?.length || 0}`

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

                    onClick: () => onOpen(post.id)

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

        onCancel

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

                `${gradeNames[boardGrade]} 게시판 · ${categoryNames[category]}`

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

                            !title.trim() ||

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

        onDeleteComment

    }) {

        const [comment, setComment] = useState("");


        const comments = Array.isArray(post.comments)

            ? post.comments

            : [];


        function handleSubmit(event) {

            event.preventDefault();


            if (!comment.trim()) {

                return;

            }


            const success = onAddComment(

                post.id,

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

                                key: item.id,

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

                                                    post.id,

                                                    item.id

                                                )

                                        },

                                        "삭제"

                                    )

                                    : null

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

                        disabled: !comment.trim()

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

        onDeleteComment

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

                                onClick: () => onDelete(post.id)

                            },

                            "삭제"

                        )

                    )

                    : null

            ),


            h(CommentSection, {

                key: post.id,

                post,

                onAddComment,

                onDeleteComment

            })

        );

    }


    // ========================================
    // 16. 메인 게시판 컴포넌트
    // ========================================

    function Board({ active, boardGrade, category }) {

        const [posts, setPosts] = useState(getPosts);

        const [mode, setMode] = useState("list");

        const [selectedId, setSelectedId] =
            useState(null);

        const [editingPost, setEditingPost] =
            useState(null);


        // 게시글 변경 시 목록 갱신

        useEffect(() => {

            function refreshPosts() {

                setPosts(getPosts());

            }


            function handleStorage(event) {

                if (

                    event.key === STORAGE_KEY ||

                    event.key === null

                ) {

                    refreshPosts();

                }

            }


            window.addEventListener(

                "focusgrow:board-changed",

                refreshPosts

            );


            window.addEventListener(

                "storage",

                handleStorage

            );


            return () => {

                window.removeEventListener(

                    "focusgrow:board-changed",

                    refreshPosts

                );


                window.removeEventListener(

                    "storage",

                    handleStorage

                );

            };

        }, []);


        // 게시판 및 카테고리 이동 시 초기화

        useEffect(() => {

            setMode("list");

            setSelectedId(null);

            setEditingPost(null);

            setPosts(getPosts());

        }, [active, boardGrade, category]);


        // 접근 권한 검사

        if (

            !active ||

            !canAccessBoard(boardGrade)

        ) {

            return null;

        }


        const filteredPosts = filterPosts(

            posts,

            boardGrade,

            category

        );


        const selectedPost = filteredPosts.find(

            post => post.id === selectedId

        );


        // ========================================
        // 17. 게시글 목록으로 이동
        // ========================================

        function showList() {

            setMode("list");

            setSelectedId(null);

            setEditingPost(null);

        }


        // ========================================
        // 18. 게시글 저장 및 수정
        // ========================================

        function handleSavePost(values) {

            const user = getCurrentUser();


            if (!canAccessBoard(boardGrade)) {

                return;

            }


            if (!user.id) {

                window.FocusGrow?.showToast(

                    "사용자 정보가 연결되지 않았어요.", "error"

                );

                return;

            }


            if (

                !values.title.trim() ||

                !values.content.trim() ||

                values.title.length > MAX_TITLE_LENGTH ||

                values.content.length > MAX_CONTENT_LENGTH

            ) {

                return;

            }


            const currentPosts = getPosts();

            let updatedPosts;

            let postId;


            // 기존 게시글 수정

            if (editingPost) {

                const original = currentPosts.find(

                    post => post.id === editingPost.id

                );


                if (

                    !original ||

                    !isOwner(original) ||

                    original.boardGrade !== boardGrade ||

                    original.category !== category

                ) {

                    return;

                }


                postId = original.id;


                updatedPosts = currentPosts.map(post =>

                    post.id === postId

                        ? {

                            ...post,

                            title: values.title,

                            content: values.content,

                            updatedAt:
                                new Date().toISOString()

                        }

                        : post

                );

            } else {

                // 새 게시글 작성

                postId = createId();


                const newPost = {

                    id: postId,

                    boardGrade,

                    category,

                    title: values.title,

                    content: values.content,

                    authorId: user.id,

                    authorNickname: user.nickname,

                    authorGrade: user.grade,

                    createdAt: new Date().toISOString(),

                    updatedAt: null,

                    comments: []

                };


                updatedPosts = [

                    newPost,

                    ...currentPosts

                ];

            }


            if (savePosts(updatedPosts)) {

                setPosts(updatedPosts);

                setEditingPost(null);

                setSelectedId(postId);

                setMode("detail");


                window.FocusGrow?.showToast(

                    editingPost ? "게시글을 수정했어요." : "게시글을 등록했어요."

                );

            }

        }


        // ========================================
        // 19. 게시글 삭제
        // ========================================

        async function handleDeletePost(postId) {

            let currentPosts = getPosts();


            let post = currentPosts.find(

                item => item.id === postId

            );


            if (

                !post ||

                !canAccessBoard(post.boardGrade) ||

                !isOwner(post)

            ) {

                return;

            }


            const FG = window.FocusGrow;
            const userId = getCurrentUser().id;
            if (typeof FG?.confirmAction !== "function") {
                FG?.showToast("확인창을 열지 못했어요.", "error");
                return;
            }
            const confirmed = await FG.confirmAction({
                message: "게시글을 삭제할까요?",
                confirmText: "삭제",
                cancelText: "취소"
            });
            if (!confirmed || getCurrentUser().id !== userId ||
                !window.FocusGrow?.state?.isLoggedIn ||
                !window.FocusGrow?.boardState ||
                window.FocusGrow.boardState.currentBoardGrade !== boardGrade ||
                window.FocusGrow.boardState.currentCategory !== category) return;

            // 확인창이 열린 동안 다른 탭에서 변경된 내용을 덮어쓰지 않도록 재조회
            currentPosts = getPosts();
            post = currentPosts.find(item => item.id === postId);
            if (!post || post.boardGrade !== boardGrade || post.category !== category ||
                !canAccessBoard(post.boardGrade)) return;
            if (!isOwner(post)) return;


            const updatedPosts = currentPosts.filter(

                item => item.id !== postId

            );


            if (savePosts(updatedPosts)) {

                setPosts(updatedPosts);

                showList();


                window.FocusGrow?.showToast(

                    "게시글을 삭제했어요."

                );

            }

        }


        // ========================================
        // 20. 댓글 등록
        // ========================================

        function handleAddComment(postId, content) {

            const user = getCurrentUser();

            const currentPosts = getPosts();


            const post = currentPosts.find(

                item => item.id === postId

            );


            if (

                !user.id ||

                !post ||

                !canAccessBoard(post.boardGrade) ||

                !content.trim() ||

                content.length > MAX_COMMENT_LENGTH

            ) {

                return false;

            }


            const newComment = {

                id: createId(),

                authorId: user.id,

                authorNickname: user.nickname,

                authorGrade: user.grade,

                content: content.trim(),

                createdAt: new Date().toISOString()

            };


            const updatedPosts = currentPosts.map(item =>

                item.id === postId

                    ? {

                        ...item,

                        comments: [

                            ...(item.comments || []),

                            newComment

                        ]

                    }

                    : item

            );


            if (savePosts(updatedPosts)) {

                setPosts(updatedPosts);


                window.FocusGrow?.showToast(

                    "댓글을 등록했어요."

                );


                return true;

            }


            return false;

        }


        // ========================================
        // 21. 댓글 삭제
        // ========================================

        async function handleDeleteComment(postId, commentId) {

            let currentPosts = getPosts();


            let post = currentPosts.find(

                item => item.id === postId

            );


            if (

                !post ||

                !canAccessBoard(post.boardGrade)

            ) {

                return;

            }


            const comment = (post.comments || []).find(

                item => item.id === commentId

            );


            if (!comment || !isOwner(comment)) {

                return;

            }


            const FG = window.FocusGrow;
            const userId = getCurrentUser().id;
            if (typeof FG?.confirmAction !== "function") {
                FG?.showToast("확인창을 열지 못했어요.", "error");
                return;
            }
            const confirmed = await FG.confirmAction({
                message: "댓글을 삭제할까요?",
                confirmText: "삭제",
                cancelText: "취소"
            });
            if (!confirmed || getCurrentUser().id !== userId ||
                !window.FocusGrow?.state?.isLoggedIn ||
                !window.FocusGrow?.boardState ||
                window.FocusGrow.boardState.currentBoardGrade !== boardGrade ||
                window.FocusGrow.boardState.currentCategory !== category) return;

            // 확인창이 열린 동안 다른 탭에서 변경된 내용을 덮어쓰지 않도록 재조회
            currentPosts = getPosts();
            post = currentPosts.find(item => item.id === postId);
            if (!post || post.boardGrade !== boardGrade || post.category !== category ||
                !canAccessBoard(post.boardGrade)) return;
            const latestComment = (post.comments || []).find(item => item.id === commentId);
            if (!latestComment || !isOwner(latestComment)) return;


            const updatedPosts = currentPosts.map(item =>

                item.id === postId

                    ? {

                        ...item,

                        comments:

                            (item.comments || []).filter(

                                entry => entry.id !== commentId

                            )

                    }

                    : item

            );


            if (savePosts(updatedPosts)) {

                setPosts(updatedPosts);
                FG.showToast("댓글을 삭제했어요.");

            }

        }


        // ========================================
        // 22. 게시글 작성 화면
        // ========================================

        if (mode === "write") {

            return h(PostForm, {

                key: editingPost?.id || "new",

                boardGrade,

                category,

                editingPost,

                onSubmit: handleSavePost,

                onCancel: showList

            });

        }


        // ========================================
        // 23. 게시글 상세 화면
        // ========================================

        if (mode === "detail" && selectedPost) {

            return h(PostDetail, {

                post: selectedPost,

                onBack: showList,

                onEdit: post => {

                    if (!isOwner(post)) return;

                    setEditingPost(post);

                    setMode("write");

                },

                onDelete: handleDeletePost,

                onAddComment: handleAddComment,

                onDeleteComment: handleDeleteComment

            });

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

                        `총 ${filteredPosts.length}개의 게시글`

                    )

                ),


                h(

                    "button",

                    {

                        type: "button",

                        className: "board-write-btn",

                        onClick: () => {

                            setEditingPost(null);

                            setMode("write");

                        }

                    },

                    "✏️ 글 작성"

                )

            ),


            // 게시글이 없는 경우

            filteredPosts.length === 0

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

                            key: post.id,

                            post,

                            onOpen: id => {

                                setSelectedId(id);

                                setMode("detail");

                            }

                        })

                    )

                ),


            // 로컬 테스트 안내

            h(

                "p",

                {

                    className: "board-local-notice"

                },

                "현재는 로컬 테스트용 게시판이에요. 게시글은 이 브라우저에만 저장돼요."

            )

        );

    }


    // ========================================
    // 25. React 연결 관리
    // ========================================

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

                key: `${active}:${currentBoardGrade}:${currentCategory}`,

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
