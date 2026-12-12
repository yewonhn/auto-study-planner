// ========================================
// FocusGrow 공부 자료 화면
// "공부 시작하기"를 누르면:
//  - 컴퓨터(넓은 화면): 지금 화면이 왼쪽 1/4로 옮겨 가고, 오른쪽 3/4에 목표에 올려 둔 PDF가 열린다.
//    PDF 위에 펜, 형광펜, 글상자로 필기하고 "저장"하면 필기가 합쳐진 PDF로 다시 저장된다(기존 내용은 삭제).
//  - 모바일(좁은 화면): 읽기만 가능하다. 자료는 새 창에서 열린다.
// 필기는 PDF 글자를 고치는 게 아니라 위에 덧그리는 방식이다. 저장하면 PDF 그림에 합쳐지고,
// 합쳐진 필기는 다시 지울 수 없다(저장 전에는 되돌리기/지우개로 지울 수 있다).
// PDF 라이브러리(pdf.js, pdf-lib)는 인터넷(CDN)에서 불러온다.
// ========================================
(function () {
    const FG = window.FocusGrow;
    if (!FG || window.focusGrowStudyDocsLoaded) return;
    window.focusGrowStudyDocsLoaded = true;

    const PDFJS_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    const PDFJS_WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    const PDFLIB_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js";
    const DESKTOP_QUERY = "(min-width: 1100px) and (pointer: fine)";

    const COLORS = [
        { name: "검정", value: "#222222" }, { name: "빨강", value: "#e53935" },
        { name: "파랑", value: "#1e63d6" }, { name: "초록", value: "#2e9e55" },
        { name: "노랑", value: "#ffe14d" }
    ];
    // 굵기(화면 px 기준). 저장할 때는 페이지 폭에 대한 비율로 바뀐다.
    const SIZES = { pen: [2, 4, 7], hl: [14, 20, 28], text: [14, 18, 26] };

    const S = {
        open: false, files: [], matched: new Set(), file: null, bytes: null, pdf: null,
        pages: [], tool: "pen", color: COLORS[0].value, sizeIndex: 1,
        history: [], dirty: false, saving: false, editing: false, loadToken: 0
    };
    let pane, pagesBox, select, saveBtn, editBtn, closeBtn, dirtyMark, toolButtons = {}, undoBtn, observer, watchTimer, mobileBar;

    // ---------- 도우미 ----------
    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function button(label, className, onClick) {
        const b = el("button", className, label);
        b.type = "button";
        b.addEventListener("click", onClick);
        return b;
    }

    const toast = (message, type) => FG.showToast?.(message, type);
    const isDesktop = () => window.matchMedia(DESKTOP_QUERY).matches;
    const files = () => window.FocusGrowFiles;

    function loadScript(url) {
        return new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = url;
            script.onload = resolve;
            script.onerror = () => reject(new Error("PDF 도구를 불러오지 못했어요. 인터넷 연결을 확인해 주세요."));
            document.head.append(script);
        });
    }

    async function ensurePdfJs() {
        if (!window.pdfjsLib) await loadScript(PDFJS_URL);
        if (!window.pdfjsLib.GlobalWorkerOptions.workerSrc) window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
        return window.pdfjsLib;
    }

    async function ensurePdfLib() {
        if (!window.PDFLib) await loadScript(PDFLIB_URL);
        return window.PDFLib;
    }

    // ---------- 자료 목록 ----------
    async function loadMaterials(goalId) {

    const [items, today] = await Promise.all([
        files().listFiles("MATERIAL"),
        FG.goalApi?.getToday?.().catch(() => []) ?? []
    ]);

    const schedules = Array.isArray(today)
        ? today
        : today?.schedules || [];

    const todayGoals = new Set(
        schedules
            .map(s => s.goalId)
            .filter(id => id != null)
            .map(String)
    );

    if (goalId != null) {
        todayGoals.add(String(goalId));
    }

    const matched = new Set(
        items
            .filter(f =>
                f.goalId != null &&
                todayGoals.has(String(f.goalId))
            )
            .map(f => f.fileId)
    );

    // 현재 공부하는 목표의 교재를 우선 표시
    const rank = f => (
        goalId != null &&
        f.goalId != null &&
        String(f.goalId) === String(goalId)
            ? 0
            : matched.has(f.fileId)
                ? 1
                : 2
    );

    items.sort((a, b) => rank(a) - rank(b));

    return { items, matched };
}

    async function fetchBytes(file) {
        const response = await files().request(`/${file.fileId}/content`);
        return response.arrayBuffer();
    }

    // ---------- 그리기 ----------
    function drawStrokes(ctx, strokes, w, h) {
        for (const s of strokes) {
            ctx.save();
            if (s.type === "text") {
                ctx.fillStyle = s.color;
                ctx.textBaseline = "top";
                ctx.font = `${s.size * w}px "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
                s.text.split("\n").forEach((line, i) => ctx.fillText(line, s.x * w, s.y * h + i * s.size * w * 1.25));
            } else if (s.points.length) {
                ctx.strokeStyle = s.color;
                ctx.lineJoin = "round";
                ctx.lineCap = s.type === "hl" ? "butt" : "round";
                ctx.globalAlpha = s.type === "hl" ? 0.38 : 1;
                ctx.lineWidth = s.width * w;
                ctx.beginPath();
                s.points.forEach(([x, y], i) => (i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h)));
                if (s.points.length === 1) ctx.lineTo(s.points[0][0] * w + 0.01, s.points[0][1] * h);
                ctx.stroke();
            }
            ctx.restore();
        }
    }

    function redraw(page) {
        const ctx = page.overlay.getContext("2d");
        ctx.clearRect(0, 0, page.overlay.width, page.overlay.height);
        drawStrokes(ctx, page.strokes, page.overlay.width, page.overlay.height);
    }

    function setDirty(value) {
        S.dirty = value;
        if (dirtyMark) dirtyMark.hidden = !value;
        if (undoBtn) undoBtn.disabled = !S.editing || S.saving || !S.history.length;
        if (saveBtn) saveBtn.disabled = !S.editing || S.saving;
    }

    function pointOf(page, event) {
        const rect = page.overlay.getBoundingClientRect();
        return [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height];
    }

    // 지우개: 점이 선(또는 글상자) 가까이에 있으면 그 필기를 지운다.
    function eraseAt(page, [x, y]) {
        const rect = page.overlay.getBoundingClientRect();
        const near = (px, py) => Math.hypot((px - x) * rect.width, (py - y) * rect.height) < 12;
        for (let i = page.strokes.length - 1; i >= 0; i--) {
            const s = page.strokes[i];
            const hit = s.type === "text"
                ? (x >= s.x - 0.01 && x <= s.x + Math.max(...s.text.split("\n").map(l => l.length)) * s.size * 0.9 + 0.01
                    && y >= s.y - 0.01 && y <= s.y + s.text.split("\n").length * s.size * 1.3 * rect.width / rect.height + 0.01)
                : s.points.some(([px, py]) => near(px, py));
            if (hit) {
                page.strokes.splice(i, 1);
                S.history.push({ t: "del", page, stroke: s, index: i });
                redraw(page);
                setDirty(true);
                return;
            }
        }
    }

    function undo() {
        if (!S.editing || S.saving) return;
        const entry = S.history.pop();
        if (!entry) return;
        if (entry.t === "add") {
            const i = entry.page.strokes.indexOf(entry.stroke);
            if (i >= 0) entry.page.strokes.splice(i, 1);
        } else {
            entry.page.strokes.splice(entry.index, 0, entry.stroke);
        }
        redraw(entry.page);
        setDirty(S.history.length > 0 || S.pages.some(p => p.strokes.length));
        undoBtn.disabled = !S.history.length;
    }

    function startText(page, point) {
        const rect = page.overlay.getBoundingClientRect();
        const fontPx = SIZES.text[S.sizeIndex];
        const box = el("textarea", "docs-textbox");
        box.style.left = point[0] * 100 + "%";
        box.style.top = point[1] * 100 + "%";
        box.style.color = S.color === COLORS[4].value ? "#222222" : S.color;
        box.style.fontSize = fontPx + "px";
        box.rows = 1;
        box.placeholder = "글을 쓰세요";
        let done = false;
        const commit = cancel => {
            if (done) return;
            done = true;
            const text = box.value.replace(/\s+$/, "");
            box.remove();
            if (cancel || !text) return;
            const stroke = {
                type: "text", x: point[0], y: point[1], text, size: fontPx / rect.width,
                color: S.color === COLORS[4].value ? "#222222" : S.color
            };
            page.strokes.push(stroke);
            S.history.push({ t: "add", page, stroke });
            redraw(page);
            setDirty(true);
        };
        box.addEventListener("blur", () => commit(false));
        box.addEventListener("keydown", e => {
            if (e.key === "Escape") commit(true);
        });
        page.wrap.append(box);
        box.focus();
    }

    function attachDrawing(page) {
        const overlay = page.overlay;
        let current = null;
        overlay.addEventListener("pointerdown", event => {
            if (!S.pdf || !S.editing || S.saving || event.button > 0 || current) return;
            const point = pointOf(page, event);
            if (S.tool === "text") {
                event.preventDefault();
                startText(page, point);
                return;
            }
            event.preventDefault();
            overlay.setPointerCapture(event.pointerId);
            if (S.tool === "erase") {
                current = { erase: true };
                eraseAt(page, point);
                return;
            }
            const rect = overlay.getBoundingClientRect();
            current = {
                type: S.tool === "hl" ? "hl" : "pen", color: S.color,
                width: SIZES[S.tool === "hl" ? "hl" : "pen"][S.sizeIndex] / rect.width, points: [point]
            };
            page.strokes.push(current);
            redraw(page);
        });
        overlay.addEventListener("pointermove", event => {
            if (!current) return;
            const point = pointOf(page, event);
            if (current.erase) return eraseAt(page, point);
            current.points.push(point);
            redraw(page);
        });
        const finish = () => {
            if (!current) return;
            if (!current.erase) {
                S.history.push({ t: "add", page, stroke: current });
                setDirty(true);
            }
            current = null;
        };
        overlay.addEventListener("pointerup", finish);
        overlay.addEventListener("pointercancel", finish);
    }

    // ---------- PDF 열기 ----------
    function clearDocument() {
        S.loadToken++;
        observer?.disconnect();
        observer = null;
        try { S.pdf?.destroy?.(); } catch (e) { /* 이미 닫힘 */ }
        S.pdf = null;
        S.bytes = null;
        S.editing = false;
        S.pages = [];
        S.history = [];
        pagesBox?.replaceChildren();
        setDirty(false);
    }

    function setEditable(editable) {
        S.editing = Boolean(editable && S.pdf && !S.saving);
        for (const key of ["pen", "hl", "text", "erase"]) toolButtons[key].disabled = !S.editing;
        undoBtn.disabled = !S.editing || !S.history.length;
        saveBtn.disabled = !S.editing || S.saving;
        editBtn.disabled = !S.pdf || S.saving;
        editBtn.textContent = S.editing ? "편집 취소" : "편집하기";
        editBtn.setAttribute("aria-pressed", String(S.editing));
        pane.classList.toggle("is-readonly", !S.editing);
        S.pages.forEach(page => { page.overlay.style.pointerEvents = S.editing && page.editable ? "auto" : "none"; });
    }

    async function toggleEdit() {
        if (!S.pdf || S.saving) return;
        if (!S.editing) { setEditable(true); return; }
        if (document.activeElement?.classList.contains("docs-textbox")) document.activeElement.blur();
        if (!(await confirmLoseChanges())) return;
        if (S.saving || !S.pdf) return;
        S.pages.forEach(page => { page.strokes = []; redraw(page); });
        S.history = [];
        setDirty(false);
        setEditable(false);
    }

    async function openFile(file) {
        clearDocument();
        S.file = file;
        setEditable(false);
        const token = S.loadToken;
        pagesBox.replaceChildren(el("p", "docs-message", "자료를 불러오는 중..."));
        try {
            if (file.contentType !== "application/pdf") {
                // 이미지는 읽기만 가능하다
                const blob = new Blob([await fetchBytes(file)], { type: file.contentType });
                if (token !== S.loadToken) return;
                const img = el("img", "docs-image");
                img.src = URL.createObjectURL(blob);
                img.alt = file.originalName;
                img.addEventListener("load", () => URL.revokeObjectURL(img.src), { once: true });
                pagesBox.replaceChildren(img);
                setEditable(false);
                return;
            }
            const [pdfjs, bytes] = await Promise.all([ensurePdfJs(), fetchBytes(file)]);
            if (token !== S.loadToken) return;
            S.bytes = bytes;
            const pdf = await pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)) }).promise;
            if (token !== S.loadToken) { pdf.destroy?.(); return; }
            S.pdf = pdf;
            await buildPages(pdf, token);
            if (token !== S.loadToken) return;
            setEditable(false);
        } catch (error) {
            if (token !== S.loadToken) return;
            pagesBox.replaceChildren(el("p", "docs-message", error.message || "자료를 열지 못했어요."));
            setEditable(false);
        }
    }

    async function buildPages(pdf, token) {
        const width = Math.max(300, pagesBox.clientWidth - 24);
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        pagesBox.replaceChildren();
        observer = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (entry.isIntersecting) renderPage(entry.target._page);
            }
        }, { root: pagesBox, rootMargin: "600px 0px" });
        for (let n = 1; n <= pdf.numPages; n++) {
            const pdfPage = await pdf.getPage(n);
            if (token !== S.loadToken) return;
            const base = pdfPage.getViewport({ scale: 1 });
            const scale = width / base.width;
            const viewport = pdfPage.getViewport({ scale: scale * dpr });
            const wrap = el("div", "docs-page");
            wrap.style.width = width + "px";
            wrap.style.height = (width * base.height / base.width) + "px";
            const canvas = el("canvas", "docs-page-canvas");
            const overlay = el("canvas", "docs-page-overlay");
            for (const c of [canvas, overlay]) { c.width = Math.floor(viewport.width); c.height = Math.floor(viewport.height); }
            wrap.append(canvas, overlay, el("span", "docs-page-no", `${n} / ${pdf.numPages}`));
            const page = { n, pdfPage, viewport, wrap, canvas, overlay, strokes: [], rendered: false,
                editable: !pdfPage.rotate };
            wrap._page = page;
            overlay.style.pointerEvents = "none";
            if (page.editable) attachDrawing(page); else wrap.classList.add("is-rotated");
            S.pages.push(page);
            pagesBox.append(wrap);
            observer.observe(wrap);
        }
    }

    async function renderPage(page) {
        if (page.rendered) return;
        page.rendered = true;
        try {
            await page.pdfPage.render({ canvasContext: page.canvas.getContext("2d"), viewport: page.viewport }).promise;
        } catch (error) {
            page.rendered = false;
        }
    }

    // ---------- 저장 (필기를 합쳐 PDF를 교체) ----------
    function canvasPng(canvas) {
        return new Promise((resolve, reject) => canvas.toBlob(async blob => {
            if (!blob) return reject(new Error("필기를 그림으로 만들지 못했어요."));
            resolve(new Uint8Array(await blob.arrayBuffer()));
        }, "image/png"));
    }

    async function save() {
        if (S.saving || !S.pdf || !S.file || !S.editing) return false;
        if (document.activeElement?.classList.contains("docs-textbox")) document.activeElement.blur();
        if (!S.dirty) { toast("바꾼 내용이 없어요.", "warning"); return true; }
        S.saving = true;
        const file = S.file;
        const token = S.loadToken;
        const accountToken = FG.getAccessToken?.();
        select.disabled = editBtn.disabled = closeBtn.disabled = true;
        pane.classList.add("is-readonly");
        undoBtn.disabled = true;
        Object.values(toolButtons).forEach(b => { b.disabled = true; });
        saveBtn.textContent = "저장 중...";
        saveBtn.disabled = true;
        try {
            const { PDFDocument } = await ensurePdfLib();
            const pdfDoc = await PDFDocument.load(S.bytes, { ignoreEncryption: true });
            for (const page of S.pages) {
                if (!page.strokes.length) continue;
                const target = document.createElement("canvas");
                target.width = Math.min(2400, Math.max(1200, page.overlay.width));
                target.height = Math.round(target.width * page.overlay.height / page.overlay.width);
                drawStrokes(target.getContext("2d"), page.strokes, target.width, target.height);
                const image = await pdfDoc.embedPng(await canvasPng(target));
                const pdfPage = pdfDoc.getPage(page.n - 1);
                const { width, height } = pdfPage.getSize();
                pdfPage.drawImage(image, { x: 0, y: 0, width, height });
            }
            const out = await pdfDoc.save();
            if (out.byteLength > 10 * 1024 * 1024) throw new Error("편집한 PDF가 10MB를 초과했어요.");
            if (token !== S.loadToken || accountToken !== FG.getAccessToken?.()) throw new Error("로그인 또는 자료가 변경되었어요.");
            const form = new FormData();
            form.append("file", new Blob([out], { type: "application/pdf" }), file.originalName);
            const saved = await (await files().request(`/${file.fileId}/content`, { method: "PUT", body: form })).json();
            Object.assign(file, saved);
            toast("필기를 합쳐서 저장했어요!", "success");
            await openFile(file); // 합쳐진 PDF를 새로 읽기 모드로 연다
            return true;
        } catch (error) {
            toast(error.message || "저장하지 못했어요.", "error");
            return false;
        } finally {
            S.saving = false;
            saveBtn.textContent = "저장";
            select.disabled = closeBtn.disabled = false;
            setEditable(S.editing);
        }
    }

    async function confirmLoseChanges() {
        if (!S.dirty) return true;
        return Boolean(await FG.confirmAction?.({
            message: "저장하지 않은 필기가 있어요. 저장하지 않고 넘어갈까요?",
            confirmText: "저장 안 함", cancelText: "취소"
        }));
    }

    // ---------- 화면 틀 ----------
    function buildPane() {
        pane = el("section", "docs-pane");
        pane.setAttribute("aria-label", "공부 자료");

        const head = el("div", "docs-head");
        select = el("select", "docs-select");
        select.setAttribute("aria-label", "자료 선택");
        select.addEventListener("change", async () => {
            if (S.saving) { select.value = String(S.file.fileId); return; }
            const next = S.files.find(f => String(f.fileId) === select.value);
            if (!next || next === S.file) return;
            if (await confirmLoseChanges()) openFile(next);
            else select.value = String(S.file.fileId);
        });
        dirtyMark = el("span", "docs-dirty", "● 저장 안 됨");
        dirtyMark.hidden = true;
        saveBtn = button("저장", "docs-btn docs-btn-primary", save);
        editBtn = button("편집하기", "docs-btn", toggleEdit);
        closeBtn = button("닫기", "docs-btn", () => close());
        head.append(select, dirtyMark, editBtn, saveBtn, closeBtn);

        const tools = el("div", "docs-tools");
        [["pen", "✏️ 펜"], ["hl", "🖍 형광펜"], ["text", "T 글상자"], ["erase", "지우개"]].forEach(([key, label]) => {
            const b = button(label, "docs-btn docs-tool", () => { S.tool = key; syncTools(); });
            toolButtons[key] = b;
            tools.append(b);
        });
        undoBtn = button("↶ 되돌리기", "docs-btn", undo);
        undoBtn.disabled = true;
        tools.append(undoBtn);
        const palette = el("span", "docs-palette");
        COLORS.forEach(color => {
            const swatch = button("", "docs-swatch", () => { S.color = color.value; syncTools(); });
            swatch.style.background = color.value;
            swatch.title = color.name;
            swatch.setAttribute("aria-label", color.name);
            swatch.dataset.color = color.value;
            palette.append(swatch);
        });
        tools.append(palette);
        const sizes = el("span", "docs-sizes");
        ["얇게", "보통", "굵게"].forEach((label, i) => {
            const b = button(label, "docs-btn docs-size", () => { S.sizeIndex = i; syncTools(); });
            b.dataset.size = String(i);
            sizes.append(b);
        });
        tools.append(sizes);

        pagesBox = el("div", "docs-pages");
        pane.append(head, tools, pagesBox);
        document.body.append(pane);
        syncTools();
    }

    function syncTools() {
        for (const [key, b] of Object.entries(toolButtons)) b.classList.toggle("is-active", S.tool === key);
        pane.querySelectorAll(".docs-swatch").forEach(s => s.classList.toggle("is-active", s.dataset.color === S.color));
        pane.querySelectorAll(".docs-size").forEach(s => s.classList.toggle("is-active", Number(s.dataset.size) === S.sizeIndex));
        pane.classList.toggle("tool-erase", S.tool === "erase");
        pane.classList.toggle("tool-text", S.tool === "text");
    }

    function fillSelect() {
        select.replaceChildren();
        S.files.forEach(f => {
            const option = el("option", "", (S.matched.has(f.fileId) ? "★ " : "") + f.originalName);
            option.value = String(f.fileId);
            select.append(option);
        });
        select.value = String(S.file.fileId);
    }

    // ---------- 모바일: 읽기만, 새 창 ----------
    function openInNewWindow(file) {
        // 사용자가 누른 순간에 창을 먼저 열고(팝업 차단 방지), 내용이 준비되면 그 창에서 보여 준다.
        const win = window.open("", "_blank");
        if (!win) { toast("팝업이 막혀 있어요. 팝업을 허용해 주세요.", "warning"); return; }
        win.document.title = file.originalName;
        win.document.body.textContent = "자료를 불러오는 중...";
        fetchBytes(file).then(bytes => {
            win.location.href = URL.createObjectURL(new Blob([bytes], { type: file.contentType }));
        }).catch(error => {
            win.close();
            toast(error.message || "자료를 열지 못했어요.", "error");
        });
    }

    function showMobileBar() {
        removeMobileBar();
        mobileBar = el("div", "docs-mobile-bar");
        const picker = el("select", "docs-select");
        picker.setAttribute("aria-label", "자료 선택");
        S.files.forEach(f => {
            const option = el("option", "", (S.matched.has(f.fileId) ? "★ " : "") + f.originalName);
            option.value = String(f.fileId);
            picker.append(option);
        });
        mobileBar.append(el("span", "docs-mobile-label", "📄 자료"), picker,
            button("읽기", "docs-btn docs-btn-primary", () => {
                const file = S.files.find(f => String(f.fileId) === picker.value);
                if (file) openInNewWindow(file);
            }),
            button("×", "docs-btn", removeMobileBar));
        document.body.append(mobileBar);
    }

    function removeMobileBar() {
        mobileBar?.remove();
        mobileBar = null;
    }

    // ---------- 열기/닫기 ----------
    async function open({ goalId = null } = {}) {
        if (S.open || !files()) return;
        let materials;
        try {
    materials = await loadMaterials(goalId);
        } catch (error) {

            console.error(
                "[FocusGrow] 학습 교재 조회 실패:",
                error
            );

            return;
        }
        // 오늘 공부하는 목표에 올려 둔 자료가 있을 때만 연다.
        if (!materials.items.length || !materials.matched.size) {

            console.warn(
                "[FocusGrow] 연결된 학습 교재가 없습니다.",
                {
                    goalId: goalId,
                    totalMaterials: materials.items.length,
                    matchedMaterials: materials.matched.size
                }
            );

            return;
        }
        S.files = materials.items;
        S.matched = materials.matched;
        S.open = true;
        S.tool = "pen";
        buildPane();
        document.body.classList.add("docs-split");
        S.file = S.files[0];
        fillSelect();
        watchTimer = setInterval(watchStudy, 1500);
        openFile(S.file);
    }

    // 공부가 끝나면 자료 화면도 닫는다(저장 안 한 필기는 자동 저장한다).
    async function watchStudy() {
        if (!S.open || S.saving || FG.timerState?.active) return;
        if (document.activeElement?.classList.contains("docs-textbox")) document.activeElement.blur();
        if (S.dirty && !(await save())) return; // 저장에 실패하면 필기가 사라지지 않게 열어 둔다
        close(true);
    }

    async function close(force) {
        if (S.saving || (!S.open && !mobileBar)) return;
        if (document.activeElement?.classList.contains("docs-textbox")) document.activeElement.blur();
        if (!force && !(await confirmLoseChanges())) return;
        clearInterval(watchTimer);
        watchTimer = null;
        clearDocument();
        pane?.remove();
        pane = null;
        toolButtons = {};
        document.body.classList.remove("docs-split");
        removeMobileBar();
        S.open = false;
        S.file = null;
    }

    window.addEventListener("beforeunload", event => {
        if (S.dirty) { event.preventDefault(); event.returnValue = ""; }
    });

    window.FocusGrowStudyDocs = {
    open,
    close: () => close(true),
    openMaterial: openInNewWindow
};
})();
