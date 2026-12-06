/* Estado. La clave y la forma no cambian: youtubeClean en storage.sync. */
let state = youtubeCleanMerge(YOUTUBE_CLEAN_DEFAULTS, null);

const storage = {
    async load() {
        if (globalThis.chrome?.storage?.sync) {
            const data = await chrome.storage.sync.get(YOUTUBE_CLEAN_KEY);
            return youtubeCleanMerge(YOUTUBE_CLEAN_DEFAULTS, data[YOUTUBE_CLEAN_KEY]);
        }
        const raw = localStorage.getItem(YOUTUBE_CLEAN_KEY);
        return youtubeCleanMerge(
            YOUTUBE_CLEAN_DEFAULTS,
            raw ? JSON.parse(raw) : null,
        );
    },
    async save(next) {
        if (globalThis.chrome?.storage?.sync) {
            await chrome.storage.sync.set({ [YOUTUBE_CLEAN_KEY]: next });
            return;
        }
        localStorage.setItem(YOUTUBE_CLEAN_KEY, JSON.stringify(next));
    },
};

function readPath(source, path) {
    return path.split(".").reduce((current, key) => current[key], source);
}

function writePath(source, path, value) {
    const keys = path.split(".");
    let current = source;
    for (let index = 0; index < keys.length - 1; index += 1) {
        current = current[keys[index]];
    }
    current[keys[keys.length - 1]] = value;
}

const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

/* Pintado de los switches. Los data-option siguen igual. */
function paintSwitch(button, enabled) {
    button.setAttribute("aria-checked", String(enabled));
}

function ignite(button) {
    if (motion.matches) return;
    const mark = button.querySelector(".mark");
    if (!mark) return;
    mark.classList.remove("is-igniting");
    void mark.offsetWidth;
    mark.classList.add("is-igniting");
}

function render() {
    const screen = document.querySelector(".screen");
    const protect = document.querySelector("[data-toggle='active']");
    screen.classList.toggle("is-paused", !state.active);
    protect.querySelector(".row-title").textContent = state.active ? "Encendido" : "Apagado";
    protect.querySelector(".row-note").textContent = state.active
        ? "// TODO LO DE ABAJO ESTÁ APLICADO"
        : "// PAUSADO";
    paintSwitch(protect, state.active);

    document.querySelectorAll("[data-option]").forEach((row) => {
        paintSwitch(row, Boolean(readPath(state, row.dataset.option)));
    });

    paintCounts();
    paintRuler();
    paintLine();
    syncLoop();
}

function paintCounts() {
    document.querySelectorAll(".group").forEach((group) => {
        const rows = group.querySelectorAll("[data-option]");
        let on = 0;
        rows.forEach((row) => {
            if (row.getAttribute("aria-checked") === "true") on += 1;
        });
        group.querySelector(".count").textContent = `${on}/${rows.length}`;
    });
}

function paintRuler() {
    const rows = [...document.querySelectorAll("[data-option]")];
    const on = rows.filter((row) => row.getAttribute("aria-checked") === "true").length;
    const ratio = rows.length ? on / rows.length : 0;
    document.querySelector(".ruler-mark").style.left = `${ratio * 100}%`;
}

/* Diálogo. Diez líneas, la primera que encaja. */
function lineFor(current) {
    const rows = [...document.querySelectorAll("[data-option]")];
    const on = rows.filter((row) => readPath(current, row.dataset.option)).length;
    const shortsOff = !current.shorts.redirect && !current.shorts.hideTab && !current.shorts.hideFeed;
    const adsOff = !current.ads.blockVideo && !current.ads.hidePage;
    const homeQuiet = current.focus.hideFeed && current.focus.hideRecommended && current.focus.hideTrending;

    if (!current.active) return "CORTE APAGADO. YOUTUBE GANA ESTA VEZ.";
    if (on === rows.length) return "TODO CORTADO. AHORA SÍ, A VER ALGO.";
    if (shortsOff) return "DEJASTE LOS SHORTS. TÚ SABRÁS.";
    if (adsOff) return "LOS ANUNCIOS SIGUEN. ALLÁ TÚ.";
    if (homeQuiet) return "EL INICIO QUEDÓ VACÍO. MEJOR.";
    if (current.focus.hideComments && current.focus.hideLiveChat) return "SIN COMENTARIOS NI CHAT. SILENCIO.";
    if (!current.focus.disableAutoplay) return "SE VA A REPRODUCIR SOLO. SI ESO QUIERES.";
    if (current.focus.hideSidebar) return "LA BARRA DE AL LADO NO APARECE.";
    if (on <= 3) return "CASI NADA PUESTO. YOUTUBE RESPIRA.";
    if (current.sponsor && Object.values(current.sponsor).some(Boolean)) {
        return "LOS TRAMOS DE SPONSORBLOCK SE SALTAN.";
    }
    return "CORTA LO QUE SOBRE. MIRA EL RESTO.";
}

let shownLine = "";
let lineTimer = 0;
let lineToken = 0;

function paintLine() {
    const text = lineFor(state);
    const visual = document.querySelector(".dialogue-text");
    const live = document.querySelector(".sr-only");
    if (text === shownLine) return;
    shownLine = text;
    live.textContent = text;
    window.clearInterval(lineTimer);
    const token = ++lineToken;
    if (motion.matches) {
        visual.textContent = text;
        return;
    }
    visual.textContent = "";
    let index = 0;
    lineTimer = window.setInterval(() => {
        if (token !== lineToken) {
            window.clearInterval(lineTimer);
            return;
        }
        index += 1;
        visual.textContent = text.slice(0, index);
        if (index >= text.length) window.clearInterval(lineTimer);
    }, 26);
}

/* Forma de onda */
function buildWave() {
    const host = document.querySelector(".wave");
    const count = 42;
    for (let index = 0; index < count; index += 1) {
        const bar = document.createElement("i");
        const height = 4 + Math.round(Math.abs(Math.sin(index * 0.55)) * 18);
        bar.style.height = `${height}px`;
        bar.style.animationDelay = `${index * 14}ms`;
        host.appendChild(bar);
    }
    host.addEventListener("animationend", (event) => {
        if (event.target === host.querySelector("i:last-child")) {
            host.classList.remove("is-pulsing");
        }
    });
}

function pulseWave() {
    if (motion.matches) return;
    const host = document.querySelector(".wave");
    host.classList.remove("is-pulsing");
    void host.offsetWidth;
    host.classList.add("is-pulsing");
}

/* Canvas: triángulo de puntos cortado por una línea */
const canvas = document.querySelector(".hero-canvas");
const ctx = canvas.getContext("2d", { alpha: true });
let points = [];
let viewW = 0;
let viewH = 0;
let raf = 0;
let looping = false;
let heldTime = 0;

function layoutCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
    }
    viewW = rect.width || canvas.clientWidth;
    viewH = rect.height || canvas.clientHeight;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildPoints();
}

function buildPoints() {
    points = [];
    const step = 5;
    const baseX = viewW * 0.16;
    const tipX = viewW * 0.88;
    const midY = viewH * 0.5;
    const half = viewH * 0.42;
    for (let y = step; y < viewH - 2; y += step) {
        for (let x = step; x < viewW - 2; x += step) {
            const across = (x - baseX) / (tipX - baseX);
            if (across < 0 || across > 1) continue;
            if (Math.abs(y - midY) <= half * (1 - across)) {
                points.push({ x, y, side: y < midY ? -1 : 1 });
            }
        }
    }
}

function drawCut(time) {
    if (!viewW || !viewH) return;
    ctx.clearRect(0, 0, viewW, viewH);
    const split = motion.matches ? 1.2 : (Math.sin(time / 1300) * 0.5 + 0.5) * 3.4;
    const midY = viewH * 0.5;
    ctx.fillStyle = "#F2F2F2";
    points.forEach((point) => {
        ctx.fillRect(point.x, point.y + point.side * split, 2, 2);
    });
    ctx.fillStyle = "#FF2B2B";
    ctx.fillRect(viewW * 0.08, midY, viewW * 0.84, 1);
}

function tick(now) {
    heldTime = now;
    drawCut(now);
    if (looping) raf = requestAnimationFrame(tick);
}

function syncLoop() {
    const run = !motion.matches && state.active && document.visibilityState === "visible";
    if (run && !looping) {
        looping = true;
        raf = requestAnimationFrame(tick);
        return;
    }
    if (!run && looping) {
        looping = false;
        cancelAnimationFrame(raf);
    }
    drawCut(motion.matches ? 0 : heldTime);
}

/* Secciones plegables. No tocan el storage. */
function setGroup(group, open) {
    const head = group.querySelector(".group-head");
    const body = group.querySelector(".group-body");
    head.setAttribute("aria-expanded", String(open));
    group.classList.toggle("is-collapsed", !open);
    if (open) body.removeAttribute("inert");
    else body.setAttribute("inert", "");
}

const ready = storage.load().then((loaded) => {
    state = loaded;
    render();
});

buildWave();
layoutCanvas();
new ResizeObserver(layoutCanvas).observe(canvas);
document.addEventListener("visibilitychange", syncLoop);
motion.addEventListener("change", () => {
    shownLine = "";
    render();
});

document.addEventListener("click", async (event) => {
    const target = event.target instanceof Element ? event.target : event.target.parentElement;
    if (!target) return;

    const head = target.closest(".group-head");
    if (head) {
        const group = head.closest(".group");
        setGroup(group, head.getAttribute("aria-expanded") !== "true");
        return;
    }

    await ready;

    if (target.closest("[data-toggle='active']")) {
        state.active = !state.active;
        render();
        if (state.active) ignite(document.querySelector("[data-toggle='active']"));
        pulseWave();
        await storage.save(state);
        return;
    }

    const option = target.closest("[data-option]");
    if (!option) return;
    const path = option.dataset.option;
    const next = !readPath(state, path);
    writePath(state, path, next);
    render();
    if (next) ignite(option);
    pulseWave();
    await storage.save(state);
});
