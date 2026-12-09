// ========================================
// FocusGrow 테마 (Pink / White / Green)
// MY > "테마 변경"에서 고른다. 고른 테마는 이 기기(브라우저)에 저장된다.
//  - Pink : 기본 디자인(CSS 그대로)
//  - White: 따뜻한 종이와 연필
//  - Green: 초록 칠판
// White/Green은 CSS 파일을 따로 만들지 않고, 불러온 CSS의 색을 테마 규칙으로 바꿔서 적용한다.
// 그래서 새로 만드는 CSS의 색도 자동으로 테마를 따라간다(JS로 직접 칠하는 색은 제외).
// 이 파일은 깜빡임을 막으려고 <head>에서 가장 먼저 불러온다.
// ========================================
(function () {
    "use strict";

    const KEY = "focusGrowTheme";
    const THEMES = [
        { id: "pink", name: "Pink", desc: "딸기 우유 · 파스텔 레트로", preview: ["#FFF4FA", "#F6C8D9", "#493449"] },
        { id: "white", name: "White", desc: "종이 노트 · 차분한 크림 화이트", preview: ["#FFFEFB", "#E1DDD8", "#3C393E"] },
        { id: "green", name: "Green", desc: "초록 칠판 · 은은한 분필색", preview: ["#28483E", "#B7D5B3", "#E9D69A"] }
    ];
    const THEME_COLORS = { pink: "#C4A7E0", white: "#F2EFE9", green: "#203B32" };
    const root = document.documentElement;

    function stored() {
        try {
            const value = localStorage.getItem(KEY);
            return THEMES.some(t => t.id === value) ? value : "pink";
        } catch (e) {
            return "pink";
        }
    }

    let current = stored();
    root.dataset.theme = current;

    // 색을 바꾸기 전에 기본 색 화면이 번쩍이지 않도록 잠깐 숨긴다(2.5초 뒤에는 무조건 보여 준다).
    function reveal() {
        root.removeAttribute("data-theme-pending");
    }
    if (current !== "pink") {
        const hide = document.createElement("style");
        hide.textContent = "html[data-theme-pending] body { visibility: hidden; }";
        document.head.append(hide);
        root.setAttribute("data-theme-pending", "");
        setTimeout(reveal, 2500);
    }

    // ---------- 색 계산 ----------
    function parseColor(text) {
        const s = text.trim().toLowerCase();
        if (s === "white") return { r: 255, g: 255, b: 255, a: 1 };
        if (s === "black") return { r: 0, g: 0, b: 0, a: 1 };
        if (s[0] === "#") {
            let h = s.slice(1);
            if (!/^[0-9a-f]+$/.test(h)) return null;
            if (h.length === 3 || h.length === 4) h = [...h].map(c => c + c).join("");
            if (h.length !== 6 && h.length !== 8) return null;
            return {
                r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16),
                a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1
            };
        }
        const m = s.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/);
        if (!m) return null;
        const alpha = m[4] === undefined ? 1 : m[5] ? Number(m[4]) / 100 : Number(m[4]);
        return { r: +m[1], g: +m[2], b: +m[3], a: alpha };
    }

    function toHsl({ r, g, b }) {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
        if (!d) return { h: 0, s: 0, l };
        const s = d / (1 - Math.abs(2 * l - 1));
        let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
        h = (h * 60 + 360) % 360;
        return { h, s, l };
    }

    function fromHsl(h, s, l, a) {
        const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
        const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x]
            : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
        return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255), a };
    }

    function curve(points, x) {
        for (let i = 1; i < points.length; i++) {
            if (x <= points[i][0]) {
                const [x0, y0] = points[i - 1], [x1, y1] = points[i];
                return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
            }
        }
        return points[points.length - 1][1];
    }

    // 밝기 변환표 [원래 밝기, 바뀐 밝기]
    const WHITE_L = [[0, 0.03], [0.25, 0.12], [0.45, 0.28], [0.6, 0.5], [0.75, 0.8], [0.9, 0.95], [1, 1]];
    const GREEN_L = [[0, 0.96], [0.15, 0.94], [0.25, 0.9], [0.43, 0.68], [0.57, 0.52], [0.72, 0.4],
        [0.87, 0.28], [0.93, 0.22], [0.98, 0.17], [1, 0.14]];

    function transformColor(theme, color, ctx) {
        const { h, s, l } = toHsl(color);
        if (theme === "white") {
            // 빨간 계열 진한 색(삭제/경고)은 약하게 남겨 구분이 되게 한다. 나머지는 무채색.
            const danger = (h >= 330 || h <= 15) && s >= 0.3 && l >= 0.25 && l <= 0.6;
            return danger ? fromHsl(356, 0.5, 0.4, color.a) : fromHsl(42, l > 0.65 ? 0.10 : 0.035, curve(WHITE_L, l), color.a);
        }
        // green: 밝기를 뒤집어 어두운 칠판 + 분필색으로 만든다. 반투명한 어두운 색(그림자/어두운 막)은 그대로 둔다.
        if (color.a < 1 && l < 0.35 && (ctx.shadow || ctx.background)) return color;
        const nl = curve(GREEN_L, l);
        const pinkish = h >= 240 || h <= 25; // 핑크/보라 계열은 칠판 초록으로 옮긴다
        if (s < 0.08) return fromHsl(140, 0.1, nl, color.a);
        if (pinkish) return fromHsl(142, Math.min(0.32, s * 0.45), nl, color.a);
        return fromHsl(h, Math.min(0.55, s * 0.7), nl, color.a);
    }

    const COLOR_TOKEN = /url\([^)]*\)|#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|\b(?:white|black)\b/gi;
    const HAS_COLOR = /#[0-9a-f]{3,8}\b|rgba?\(|\b(?:white|black)\b/i;
    const COLOR_PROP = /color|background|border|outline|shadow|fill|stroke|caret|accent|^--/;

    function transformValue(theme, prop, value) {
        const ctx = { shadow: /shadow/.test(prop), background: /background/.test(prop) };
        const namedOk = COLOR_PROP.test(prop);
        return value.replace(COLOR_TOKEN, token => {
            if (token.slice(0, 4).toLowerCase() === "url(") return token;
            if (/^(white|black)$/i.test(token) && !namedOk) return token;
            const color = parseColor(token);
            if (!color) return token;
            const out = transformColor(theme, color, ctx);
            return out.a >= 1 ? `rgb(${out.r}, ${out.g}, ${out.b})` : `rgba(${out.r}, ${out.g}, ${out.b}, ${Number(out.a.toFixed(3))})`;
        });
    }

    // ---------- CSS에 적용 ----------
    const originals = new WeakMap(); // 규칙의 style -> [[속성, 원래 값, 우선순위]]

    function processStyle(style, theme) {
        let saved = originals.get(style);
        if (!saved) {
            saved = [];
            for (let i = 0; i < style.length; i++) {
                const prop = style[i];
                const value = style.getPropertyValue(prop);
                if (HAS_COLOR.test(value)) saved.push([prop, value, style.getPropertyPriority(prop)]);
            }
            originals.set(style, saved);
        }
        for (const [prop, value, priority] of saved) {
            style.setProperty(prop, theme === "pink" ? value : transformValue(theme, prop, value), priority);
        }
    }

    function walk(rules, theme) {
        for (const rule of rules) {
            if (rule.style) processStyle(rule.style, theme);
            if (rule.cssRules) walk(rule.cssRules, theme);
            // themes.css는 테마별로 이미 최종 색을 적어 둔 파일이라 바꾸지 않는다.
            if (rule.styleSheet && !/themes\.css/.test(rule.styleSheet.href || "")) {
                try { walk(rule.styleSheet.cssRules, theme); } catch (e) { /* 다른 사이트의 CSS는 읽을 수 없다 */ }
            }
        }
    }

    function applyTheme(theme) {
        for (const sheet of document.styleSheets) {
            if (/themes\.css(?:[?#]|$)/.test(sheet.href || "")) continue;
            try { walk(sheet.cssRules, theme); } catch (e) { /* 다른 사이트의 CSS(글꼴)는 건너뛴다 */ }
        }
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute("content", THEME_COLORS[theme] || THEME_COLORS.pink);
    }

    function setTheme(id) {
        if (!THEMES.some(t => t.id === id)) return;
        current = id;
        root.dataset.theme = id;
        try { localStorage.setItem(KEY, id); } catch (e) { /* 저장이 막혀도 이번에는 적용된다 */ }
        applyTheme(id);
    }

    // 모든 CSS(@import 포함)를 불러온 뒤 적용한다.
    function applyWhenReady() {
        applyTheme(current);
        reveal();
    }
    if (document.readyState === "complete") applyWhenReady();
    else window.addEventListener("load", applyWhenReady);

    // ---------- 테마 고르기 창 ----------
    let picker = null;
    let previousFocus = null;

    function closePicker() {
        picker?.remove();
        picker = null;
        document.removeEventListener("keydown", onKey);
        previousFocus?.focus?.({ preventScroll: true });
        previousFocus = null;
    }

    function onKey(event) {
        if (!picker) return;
        if (event.key === "Escape") { event.preventDefault(); closePicker(); return; }
        if (event.key !== "Tab") return;
        const buttons = [...picker.querySelectorAll("button:not(:disabled)")];
        if (!buttons.length) return;
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (!picker.contains(document.activeElement) || (event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
            event.preventDefault();
            (event.shiftKey ? last : first).focus();
        }
    }

    function renderPicker() {
        const list = picker.querySelector(".theme-list");
        list.replaceChildren();
        THEMES.forEach(theme => {
            const option = document.createElement("button");
            option.type = "button";
            option.className = "theme-option" + (theme.id === current ? " is-selected" : "");
            option.setAttribute("aria-pressed", String(theme.id === current));
            const swatches = document.createElement("span");
            swatches.className = "theme-swatches";
            swatches.setAttribute("aria-hidden", "true");
            swatches.style.setProperty("--preview-paper", theme.preview[0]);
            swatches.style.setProperty("--preview-accent", theme.preview[1]);
            swatches.style.setProperty("--preview-ink", theme.preview[2]);
            const mini = document.createElement("span");
            mini.className = "theme-mini-window";
            mini.innerHTML = '<i></i><b></b><em></em>';
            swatches.append(mini);
            const text = document.createElement("span");
            text.className = "theme-text";
            const name = document.createElement("strong");
            name.textContent = theme.name;
            const desc = document.createElement("small");
            desc.textContent = theme.desc;
            text.append(name, desc);
            const mark = document.createElement("span");
            mark.className = "theme-mark";
            mark.textContent = theme.id === current ? "✓" : "";
            option.append(swatches, text, mark);
            option.addEventListener("click", () => {
                setTheme(theme.id);
                renderPicker();
                picker?.querySelector(".theme-option.is-selected")?.focus({ preventScroll: true });
                window.FocusGrow?.showToast?.(`${theme.name} 테마로 바꿨어요.`, "success");
            });
            list.append(option);
        });
    }

    function openPicker() {
        if (picker) return;
        previousFocus = document.activeElement;
        picker = document.createElement("div");
        picker.className = "theme-picker";
        picker.setAttribute("role", "dialog");
        picker.setAttribute("aria-modal", "true");
        picker.setAttribute("aria-label", "테마 변경");
        picker.addEventListener("click", event => { if (event.target === picker) closePicker(); });
        const card = document.createElement("div");
        card.className = "theme-card";
        const head = document.createElement("div");
        head.className = "theme-head";
        const title = document.createElement("span");
        title.textContent = "THEME SELECT.EXE";
        const close = document.createElement("button");
        close.type = "button";
        close.className = "theme-close";
        close.textContent = "×";
        close.setAttribute("aria-label", "닫기");
        close.addEventListener("click", closePicker);
        head.append(title, close);
        const intro = document.createElement("div");
        intro.className = "theme-intro";
        intro.innerHTML = '<h2>나만의 공부 테마</h2><p>오늘의 기분에 맞게 골라 보세요.</p>';
        const list = document.createElement("div");
        list.className = "theme-list";
        const footer = document.createElement("p");
        footer.className = "theme-note";
        footer.textContent = "선택한 테마는 이 브라우저에 저장돼요.";
        card.append(head, intro, list, footer);
        picker.append(card);
        document.body.append(picker);
        document.addEventListener("keydown", onKey);
        renderPicker();
        picker.querySelector(".theme-option.is-selected")?.focus({ preventScroll: true });
    }

    // MY의 "테마 변경" 버튼(화면이 나중에 만들어져도 동작하도록 문서 전체에서 듣는다)
    document.addEventListener("click", event => {
        if (event.target.closest?.("#themeBtn")) openPicker();
    });

    window.FocusGrowTheme = { themes: THEMES, get: () => current, set: setTheme, openPicker };
})();
