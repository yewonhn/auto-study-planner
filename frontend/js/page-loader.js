
// ========================================
// FocusGrow HTML 페이지 불러오기
// ========================================

(function () {

    // 페이지 로더 중복 실행 방지
    if (window.focusGrowLoaderStarted) return;

    window.focusGrowLoaderStarted = true;


    async function loadPages() {

        const pageFiles = [

            "page/welcome.html",
            "page/login.html",
            "page/signup.html",
            "page/assessment.html",
            "page/onboarding.html",
            "page/home.html",

            "goals/baby.html",
            "goals/child.html",
            "goals/adult.html",

            "page/timer.html",
            "page/records.html",
            "page/mypage.html",
            "page/board.html",
            "page/ranking.html"

        ];

        const app = document.getElementById("app");

        const container =
            document.getElementById("pageContainer");

        try {

            // 모든 HTML 파일 불러오기
            const pages = await Promise.all(

                pageFiles.map(async file => {

                    const response = await fetch(file);

                    if (!response.ok) {

                        throw new Error(
                            file + " 불러오기 실패"
                        );

                    }

                    return await response.text();

                })

            );


            // HTML 화면 삽입
            container.innerHTML = pages.join("\n");


            // 불필요한 스크립트 제거
            container.querySelectorAll("script")
                .forEach(script => script.remove());


            // 기존 화면 구조 유지
            container.replaceWith(
                ...container.childNodes
            );


            // 모든 화면 숨기기
            Array.from(app.children).forEach(element => {

                element.hidden = true;

            });


            // 웰컴 화면 표시
            document.getElementById(
                "welcomePage"
            ).hidden = false;


            console.log("FocusGrow HTML 로딩 완료");


            // script.js 중복 실행 방지
            if (window.focusGrowScriptLoaded) return;

            window.focusGrowScriptLoaded = true;


            // 메인 JavaScript 실행
            const script =
                document.createElement("script");

            script.id = "focusGrowMainScript";

            script.src = "js/script.js";


            script.onload = () => {

                console.log("script.js 파일 로딩 완료");

            };


            script.onerror = () => {

                console.error("script.js 불러오기 실패");

            };


            document.body.appendChild(script);


        } catch (error) {

            console.error("페이지 로딩 오류:", error);

            const message = document.createElement("p");

            message.textContent =
                "화면을 불러오지 못했습니다: " +
                error.message;

            app.appendChild(message);

        }

    }


    // 최초 한 번만 실행
    loadPages();

})();
