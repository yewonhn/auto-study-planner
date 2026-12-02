
// ========================================
// FocusGrow 학습 습관 체크리스트
// ========================================

(function () {
    "use strict";

    const FG = window.FocusGrow;
    const $ = FG.$;

    let initialized = false;
    let submitting = false;


    // ========================================
    // 1. 체크리스트 문항
    // ========================================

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


    // ========================================
    // 2. 응답 항목 및 배점
    // ========================================

    const assessmentOptions = [
    { text: "매우 그렇다", score: 1 },
    { text: "그렇다", score: 2 },
    { text: "보통", score: 3 },
    { text: "아니다", score: 4 },
    { text: "전혀 아니다", score: 5 }
];


    const assessmentTotal = assessmentGroups.reduce(
        (sum, group) => sum + group.questions.length,
        0
    );

    const assessmentMaxScore = assessmentTotal * 5;


    // ========================================
    // 3. 체크리스트 문항 생성
    // ========================================

    FG.renderAssessmentQuestions = function () {

        const container = $("assessmentQuestions");

        container.replaceChildren();

        let number = 0;


        assessmentGroups.forEach(group => {

            const heading = document.createElement("h3");

            heading.className =
                "assessment-group-title";

            heading.textContent = group.name;

            container.appendChild(heading);


            group.questions.forEach(question => {

                const index = number++;


                // 질문 카드
                const questionBox =
                    document.createElement("fieldset");

                questionBox.className =
                    "assessment-question";


                // 질문 제목
                const title =
                    document.createElement("legend");

                title.className =
                    "assessment-question-title";

                title.textContent =
                    `Q${index + 1}. ${question}`;

                questionBox.appendChild(title);


                // 응답 영역
                const optionsBox =
                    document.createElement("div");

                optionsBox.className =
                    "assessment-options assessment-options-scale";


                assessmentOptions.forEach(option => {

                    const label =
                        document.createElement("label");

                    label.className =
                        "assessment-option";


                    // 라디오 버튼
                    const radio =
                        document.createElement("input");

                    radio.type = "radio";

                    radio.name = `question${index}`;

                    radio.value = String(option.score);

                    radio.required = true;


                    // 응답 문구
                    const text =
                        document.createElement("span");

                    text.textContent = option.text;


                    label.append(radio, text);

                    optionsBox.appendChild(label);

                });


                questionBox.appendChild(optionsBox);

                container.appendChild(questionBox);

            });

        });
    };


    // ========================================
    // 4. 문항별 응답 가져오기
    // ========================================

    FG.getAssessmentAnswers = function () {

        const container = $("assessmentQuestions");

        return Array.from(

            { length: assessmentTotal },

            (_, index) => {

                const checked =
                    container.querySelector(
                        `input[name="question${index}"]:checked`
                    );

                return checked

                    ? Number(checked.value)

                    : null;
            }
        );
    };


    // ========================================
    // 5. 진행률 및 버튼 활성화
    // ========================================

    FG.updateAssessmentProgress = function () {

        const answers = FG.getAssessmentAnswers();

        const answered = answers.filter(answer =>

            Number.isInteger(answer) &&

            answer >= 1 &&

            answer <= 5

        ).length;


        const percent = assessmentTotal > 0

            ? answered / assessmentTotal * 100

            : 0;


        const completed =

            assessmentTotal > 0 &&

            answered === assessmentTotal;


        const progressText =
            $("assessmentProgressText");

        const progressBar =
            $("assessmentProgressBar");

        const submitBtn =
            $("assessmentSubmitBtn");


        // 응답 개수 표시
        if (progressText) {

            progressText.textContent =
                `${answered} / ${assessmentTotal}`;
        }


        // 진행률 막대 표시
        if (progressBar) {

            progressBar.style.width =
                `${percent}%`;
        }


        // 제출 중에만 비활성화: 미응답 시 안내 팝업 표시
        if (submitBtn) {

            submitBtn.hidden = false;

            submitBtn.disabled = submitting;
        }


        return completed;
    };


    // ========================================
    // 6. 체크리스트 화면 열기
    // ========================================

    FG.showAssessmentPage = function () {

        FG.state.pendingAssessment = null;

        FG.renderAssessmentQuestions();

        $("assessmentForm").reset();

        FG.showSinglePage("assessmentPage");

        FG.updateAssessmentProgress();
    };


    // ========================================
    // 7. 학습 단계 분류
    // ========================================

    FG.calculateAssessment = async function () {
        const button = $("assessmentSubmitBtn");
        if (submitting) return;
        if (!FG.updateAssessmentProgress()) {
            window.alert("모든 질문에 대답해 주세요.");
            const answers = FG.getAssessmentAnswers();
            const missing = answers.findIndex(answer => !Number.isInteger(answer) || answer < 1 || answer > 5);
            const first = $("assessmentQuestions").querySelector(`input[name="question${missing}"]`);
            if (first) first.focus();
            return;
        }
        const nickname = $("assessmentNickname").value.trim();
        if (!nickname || nickname.length > 20) {
            FG.showToast("닉네임을 1~20자로 입력해 주세요.", "error");
            return;
        }
        const answers = FG.getAssessmentAnswers();
        submitting = true;
        button.disabled = true;
        try {
            const result = await FG.apiRequest("/users/me/diagnosis", {
                method: "POST", body: { answers, characterNickname: nickname }
            });
            if (!FG.isValidGrade(result.grade)) throw new Error("학습 단계 결과가 올바르지 않습니다.");
            FG.setGrade(result.grade);
            FG.writeText(FG.storageKeys.nickname, result.characterNickname || nickname);
            FG.state.pendingAssessment = result;
            FG.showAssessmentResult(result);
        } catch (error) {
            FG.showToast(error.message, "error");
        } finally { submitting = false; FG.updateAssessmentProgress(); }
    };

    // ========================================
    // 9. 검사 결과 화면 표시
    // ========================================

    FG.showAssessmentResult = function (result) {

        const setting =
            FG.gradeSettings[result.grade];


        if (!setting) {

            FG.showToast(
                "학습 단계 결과를 확인할 수 없습니다.",
                "error"
            );

            return;
        }


        // 결과 화면 요소에 안전하게 값 입력
        function setText(id, value) {

            const element = $(id);

            if (element) {

                element.textContent = value;

            } else {

                console.warn(
                    "[FocusGrow] 결과 요소 누락:",
                    id
                );
            }
        }


        // 캐릭터 표시
        setText(
            "assessmentCharacter",
            setting.character
        );


        // 학습 단계 표시
        setText(
            "assessmentLevel",
            `${result.characterNickname || ""}님은 ${setting.name} 단계예요!`
        );


        // 총점 표시
        setText(
            "assessmentScore",
            `${result.score}점 / ${assessmentMaxScore}점`
        );


        // 학습 단계 설명
        setText(
            "assessmentResultDescription",
            setting.description
        );


        // 추천 집중 시간
        setText(
            "recommendedFocusTime",
            `${setting.focusMinutes}분`
        );


        // 추천 학습 방법
        setText(
            "recommendedStudyMethod",
            setting.method
        );


        // 결과 점수 막대
        const resultBar =
            $("assessmentResultBar");

        if (resultBar) {

            resultBar.style.width =
                `${result.score / assessmentMaxScore * 100}%`;
        }


        // 닉네임 입력창 초기화



        // 결과 화면 표시
        FG.showSinglePage(
            "assessmentResultPage"
        );
    };


    // ========================================
    // 10. 검사 완료 및 닉네임 저장
    // ========================================

    FG.completeAssessment = function (event) {
        event.preventDefault();
        if (!FG.state.pendingAssessment || !FG.isValidGrade(FG.state.currentGrade)) return;
        FG.state.pendingAssessment = null;

        // 설문 직후 최초 1회만 사용 안내를 보여 준다.
        if (FG.shouldShowOnboarding?.()) {
            FG.showOnboardingPage();
            return;
        }

        FG.showMainPage();
        FG.showToast("🌱 FocusGrow에 오신 것을 환영해요!");
    };

    // ========================================
    // 11. 체크리스트 이벤트 초기화
    // ========================================

    FG.initAssessment = function () {

        if (initialized) return;


        const questions =
            $("assessmentQuestions");

        const form =
            $("assessmentForm");

        const submitBtn =
            $("assessmentSubmitBtn");

        const completeBtn =
            $("assessmentCompleteBtn");


        // 필수 HTML 요소 확인
        if (
            !questions ||
            !form ||
            !submitBtn ||
            !completeBtn
        ) {

            throw new Error(
                "[FocusGrow] 체크리스트 HTML 요소를 확인해 주세요."
            );
        }


        // 답변 변경 감지
        questions.addEventListener(

            "change",

            event => {

                if (
                    event.target.matches(
                        'input[type="radio"]'
                    )
                ) {

                    FG.updateAssessmentProgress();
                }
            }
        );


        // 체크리스트 제출
        form.addEventListener(

            "submit",

            event => {

                event.preventDefault();

                FG.calculateAssessment();
            }
        );


        // 닉네임 입력 후 완료
        completeBtn.addEventListener(

            "click",

            FG.completeAssessment
        );


        initialized = true;


        console.log(
            "[FocusGrow] assessment.js 초기화 완료"
        );
    };

})();
