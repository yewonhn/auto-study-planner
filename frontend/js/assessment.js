
// ========================================
// FocusGrow 학습 습관 체크리스트
// ========================================

(function () {
    "use strict";

    const FG = window.FocusGrow;
    const $ = FG.$;

    let initialized = false;


    // ========================================
    // 1. 체크리스트 문항
    // ========================================

    const assessmentGroups = [
        {
            name: "학습 습관 체크리스트",

            questions: [
                "어려운 부분을 해결하고도 마지막 마무리를 하지 못하는 경우가 있나요?",

                "체계적인 계획이 필요한 일을 순서에 맞게 진행하기 어렵나요?",

                "약속이나 해야 하는 일을 잊어버리는 경우가 있나요?",

                "복잡하거나 부담스러운 일을 피하거나 미루는 경우가 있나요?",

                "오랫동안 앉아 있을 때 손이나 발을 계속 움직이는 경우가 있나요?",

                "지나치게 활동적이거나 행동을 멈추기 어렵다고 느끼나요?"
            ]
        }
    ];


    // ========================================
    // 2. 응답 항목 및 배점
    // ========================================

    const assessmentOptions = [
        { text: "전혀 그렇지 않다", score: 5 },

        { text: "드물게 그렇다", score: 4 },

        { text: "가끔 그렇다", score: 3 },

        { text: "자주 그렇다", score: 2 },

        { text: "매우 자주 그렇다", score: 1 }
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


        // 모든 문항에 응답하면 활성화
        if (submitBtn) {

            submitBtn.hidden = false;

            submitBtn.disabled = !completed;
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

    FG.getAssessmentGrade = function (score) {

        // FocusGrow 로컬 테스트용 분류 기준
        // 의학적 진단 기준이 아님

        if (score <= 13) {

            return "BABY";
        }

        if (score <= 21) {

            return "CHILD";
        }

        return "ADULT";
    };


    // ========================================
    // 8. 체크리스트 점수 계산
    // ========================================

    FG.calculateAssessment = function () {

        const completed =
            FG.updateAssessmentProgress();


        // 모든 문항 응답 여부 검사
        if (!completed) {

            FG.showToast(
                "모든 문항에 답해 주세요.",
                "error"
            );

            return;
        }


        const answers =
            FG.getAssessmentAnswers();


        // 총점 계산
        const score = answers.reduce(

            (sum, answer) => sum + answer,

            0
        );


        // 학습 단계 계산
        const grade =
            FG.getAssessmentGrade(score);


        // 검사 결과 임시 저장
        FG.state.pendingAssessment = {
            score,
            grade
        };


        // 결과 화면으로 이동
        FG.showAssessmentResult(
            FG.state.pendingAssessment
        );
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
            `${setting.name} 단계예요!`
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
        $("assessmentNickname").value = "";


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


        const result =
            FG.state.pendingAssessment;


        // 검사 완료 여부 확인
        if (!result) {

            FG.showToast(
                "체크리스트를 먼저 완료해 주세요.",
                "error"
            );

            return;
        }


        const nickname =
            $("assessmentNickname").value.trim();


        // 닉네임 검사
        if (!nickname) {

            FG.showToast(
                "닉네임을 입력해 주세요.",
                "error"
            );

            return;
        }


        if (nickname.length > 20) {

            FG.showToast(
                "닉네임은 20자 이하로 입력해 주세요.",
                "error"
            );

            return;
        }


        // 학습 단계 저장
        if (!FG.setGrade(result.grade)) {

            FG.showToast(
                "학습 단계 저장에 실패했습니다.",
                "error"
            );

            return;
        }


        // 닉네임 저장
        FG.writeText(
            FG.storageKeys.nickname,
            nickname
        );


        // 상태 갱신
        FG.state.pendingAssessment = null;

        FG.state.isLoggedIn = true;


        // 홈 화면 이동
        FG.showMainPage();


        FG.showToast(
            "🌱 FocusGrow에 오신 것을 환영해요!"
        );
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
