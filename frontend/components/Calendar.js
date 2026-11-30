
// ========================================
// FocusGrow 공통 React 달력
// ========================================

(function () {

    const h = React.createElement;

    const { useState, useEffect } = React;


    // 날짜를 YYYY-MM-DD 형식으로 변환
    function dateKey(date) {

        const year = date.getFullYear();

        const month = String(
            date.getMonth() + 1
        ).padStart(2, "0");

        const day = String(
            date.getDate()
        ).padStart(2, "0");

        return `${year}-${month}-${day}`;

    }


    // React 달력 컴포넌트
    function Calendar({
        startDate,
        endDate,
        excludedDates = [],
        onToggleDate
    }) {

        // 현재 보고 있는 달력의 연도와 월
        const [monthDate, setMonthDate] = useState(
            () => new Date()
        );


        // 시작일이 변경되면 해당 월로 이동
        useEffect(() => {

            if (startDate) {

                setMonthDate(
                    new Date(startDate + "T12:00:00")
                );

            }

        }, [startDate]);


        const year = monthDate.getFullYear();

        const month = monthDate.getMonth();


        // 해당 월의 첫 번째 요일
        const firstDay = new Date(
            year, month, 1
        ).getDay();


        // 해당 월의 마지막 날짜
        const lastDate = new Date(
            year, month + 1, 0
        ).getDate();


        // 이전 달 / 다음 달 이동
        function moveMonth(offset) {

            setMonthDate(
                new Date(year, month + offset, 1)
            );

        }


        // 달력 날짜 목록
        const cells = [];


        // 첫 번째 날짜 앞에 빈칸 생성
        for (let i = 0; i < firstDay; i++) {

            cells.push(

                h("div", {
                    key: "empty-" + i,
                    className: "calendar-empty"
                })

            );

        }


        // 날짜별 버튼 생성
        for (let day = 1; day <= lastDate; day++) {

            const date = new Date(
                year, month, day
            );

            const key = dateKey(date);


            // 공부 기간 안에 포함되는 날짜인지 확인
            const inRange = Boolean(
                startDate &&
                endDate &&
                key >= startDate &&
                key <= endDate
            );


            // 제외된 날짜인지 확인
            const excluded = excludedDates.includes(key);


            // 기존 CSS 클래스 적용
            const className = [

                "calendar-day",

                inRange ? "in-range" : "",

                excluded ? "excluded" : ""

            ].filter(Boolean).join(" ");


            cells.push(

                h("button", {

                    key: key,

                    type: "button",

                    className: className,

                    disabled: !inRange,

                    "aria-label": key,

                    "aria-pressed": inRange && !excluded,

                    onClick: () => onToggleDate(key)

                }, day)

            );

        }


        // 실제 달력 화면 반환
        return h(

            React.Fragment,

            null,


            // 달력 상단
            h("div", {

                className: "plan-calendar-header"

            },

                h("button", {

                    type: "button",

                    onClick: () => moveMonth(-1)

                }, "❮"),


                h("strong", null,

                    `${year}년 ${month + 1}월`

                ),


                h("button", {

                    type: "button",

                    onClick: () => moveMonth(1)

                }, "❯")

            ),


            // 요일 표시
            h("div", {

                className: "calendar-weekdays"

            },

                ["일", "월", "화", "수", "목", "금", "토"]
                    .map(day =>

                        h("span", { key: day }, day)

                    )

            ),


            // 날짜 버튼 표시
            h("div", {

                className: "plan-calendar"

            }, cells)

        );

    }


    // 다른 JavaScript 파일에서도 사용하도록 공개
    window.FocusGrowCalendar = Calendar;

})();
