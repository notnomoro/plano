let state = youtubeCleanMerge(YOUTUBE_CLEAN_DEFAULTS, null);

const storage = {
    async load() {
        if (globalThis.chrome?.storage?.sync) {
            const data = await chrome.storage.sync.get(YOUTUBE_CLEAN_KEY);
            return youtubeCleanMerge(YOUTUBE_CLEAN_DEFAULTS, data[YOUTUBE_CLEAN_KEY]);
        }
        const raw = localStorage.getItem(YOUTUBE_CLEAN_KEY);
        return youtubeCleanMerge(YOUTUBE_CLEAN_DEFAULTS, raw ? JSON.parse(raw) : null);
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
    return path.split(".").reduce((current, key) => current?.[key], source);
}

function writePath(source, path, value) {
    const keys = path.split(".");
    let current = source;
    for (let index = 0; index < keys.length - 1; index += 1) {
        current = current[keys[index]];
    }
    current[keys[keys.length - 1]] = value;
}

const GROUPS = {
    ads: {
        title: "Anuncios",
        options: [
            ["ads.blockVideo", "Saltar los del video", "Silencia el anuncio y lo salta"],
            ["ads.hidePage", "Quitar los de la página", "Banners y anuncios del feed"],
        ],
    },
    sponsor: {
        title: "Patrocinios",
        options: [
            ["sponsor.sponsor", "Patrocinadores", "Menciones de pago"],
            ["sponsor.selfpromo", "Autopromo", "Promociona otro video suyo"],
            ["sponsor.interaction", "Avisos", "Like, suscríbete, campanita"],
            ["sponsor.intro", "Intros", ""],
            ["sponsor.outro", "Créditos", ""],
            ["sponsor.preview", "Resúmenes", ""],
            ["sponsor.filler", "Relleno", "Pausas y tomas repetidas"],
            ["sponsor.music_offtopic", "Música ajena", "Un tema que no es el video"],
        ],
    },
    shorts: {
        title: "Shorts",
        options: [
            ["shorts.redirect", "Abrirlos como un video", ""],
            ["shorts.hideFeed", "Esconderlos del inicio", ""],
            ["shorts.hideTab", "Esconder la pestaña", ""],
        ],
    },
    focus: {
        title: "Distracciones",
        segments: [
            {
                id: "inicio",
                label: "Inicio",
                options: [
                    ["focus.hideFeed", "Inicio", ""],
                    ["focus.hideRecommended", "Recomendados", ""],
                    ["focus.hideTrending", "Tendencias", ""],
                    ["focus.hideSubBar", "Suscripciones", ""],
                    ["focus.hideNotificationBell", "Campana", ""],
                ],
            },
            {
                id: "video",
                label: "Video",
                options: [
                    ["focus.hideRelated", "Relacionados", ""],
                    ["focus.hideComments", "Comentarios", ""],
                    ["focus.hideLiveChat", "Chat", ""],
                    ["focus.hideMerch", "Tienda", ""],
                    ["focus.disableAutoplay", "Sin reproducción automática", ""],
                    ["focus.disablePlaylists", "Sin listas", ""],
                ],
            },
            {
                id: "menu",
                label: "Menú",
                options: [
                    ["focus.hideSidebar", "Barra de al lado", ""],
                    ["focus.hideNonLists", "Solo la biblioteca", ""],
                ],
            },
        ],
    },
    dislikes: {
        title: "Dislikes",
        options: [
            ["dislikes.show", "Mostrar el contador", "En el video y en Shorts"],
        ],
    },
    download: {
        title: "Descargar",
        options: [
            ["download.button", "Botón en el reproductor", "Guarda el archivo que YouTube ya cargó"],
        ],
    },
};

const RECOMMENDED = {
    ads: ["ads.blockVideo", "ads.hidePage"],
    sponsor: ["sponsor.sponsor"],
    shorts: ["shorts.redirect", "shorts.hideFeed"],
    focus: ["focus.hideRelated", "focus.disableAutoplay"],
    dislikes: ["dislikes.show"],
    download: ["download.button"],
};

function groupOptions(id, segmentId) {
    const group = GROUPS[id];
    if (!group.segments) return group.options;
    const segment = group.segments.find((item) => item.id === segmentId) || group.segments[0];
    return segment.options;
}

function allOptions(id) {
    const group = GROUPS[id];
    if (!group.segments) return group.options;
    return group.segments.flatMap((segment) => segment.options);
}

function cloneDefaults() {
    return youtubeCleanMerge(YOUTUBE_CLEAN_DEFAULTS, null);
}

function setAll(target, value) {
    for (const group of Object.values(GROUPS)) {
        const options = group.segments
            ? group.segments.flatMap((segment) => segment.options)
            : group.options;
        options.forEach(([path]) => writePath(target, path, value));
    }
}

function presetState(name) {
    const next = cloneDefaults();
    next.active = true;
    if (name === "enfoque") {
        next.focus.hideFeed = true;
        next.focus.hideRecommended = true;
        next.focus.hideTrending = true;
        next.focus.hideComments = true;
        next.focus.hideLiveChat = true;
        next.focus.hideMerch = true;
    }
    if (name === "todo") setAll(next, true);
    return next;
}

function sameSettings(left, right) {
    return JSON.stringify(left) === JSON.stringify(right);
}

function activePreset() {
    if (!state.active) return "";
    if (sameSettings(state, presetState("todo"))) return "todo";
    if (sameSettings(state, presetState("enfoque"))) return "enfoque";
    if (sameSettings(state, presetState("basico"))) return "basico";
    return "";
}

function statusLine() {
    if (!state.active) return "Pausado en este navegador.";
    const preset = activePreset();
    if (preset === "todo") return "Todo cortado.";
    if (preset === "enfoque") return "Modo enfoque.";
    if (preset === "basico") return "YouTube, solo el video.";
    return "Ajuste personalizado.";
}

function groupNote(id) {
    const options = allOptions(id);
    const on = options.filter(([path]) => readPath(state, path));
    if (!on.length) return "Apagado";
    if (id === "ads" && state.ads.blockVideo && state.ads.hidePage) return "Fuera del video y de la página";
    if (id === "sponsor" && on.length === 1 && state.sponsor.sponsor) return "Solo menciones de pago";
    if (id === "shorts" && state.shorts.redirect) return "Se abren como un video normal";
    if (id === "dislikes" && state.dislikes.show) return "Visible en el video y en Shorts";
    if (id === "download" && state.download.button) return "Botón en el reproductor";
    if (id === "focus" && state.focus.hideRelated && state.focus.disableAutoplay && !state.focus.hideFeed) {
        return "Relacionados y sin autoplay";
    }
    if (on.length === options.length) return "Todo encendido";
    return `${on.length} de ${options.length}`;
}

let openGroup = "";
let openSegment = "video";

function paintSwitch(button, enabled) {
    button.setAttribute("aria-checked", String(enabled));
}

function renderHome() {
    document.querySelector(".popup").classList.toggle("is-off", !state.active);
    paintSwitch(document.querySelector("[data-toggle='active']"), state.active);
    document.querySelector("[data-toggle='active']").setAttribute(
        "aria-label",
        state.active ? "Plano encendido" : "Plano apagado",
    );
    document.getElementById("status").textContent = statusLine();
    const preset = activePreset();
    document.querySelectorAll("[data-preset]").forEach((button) => {
        button.classList.toggle("is-on", button.dataset.preset === preset);
    });
    const rows = document.getElementById("rows");
    rows.replaceChildren();
    Object.entries(GROUPS).forEach(([id, group]) => {
        const row = document.createElement("div");
        row.className = "row dim";
        const open = document.createElement("button");
        open.type = "button";
        open.className = "copy";
        open.dataset.open = id;
        open.innerHTML = `<span class="title"></span><span class="note"></span>`;
        open.querySelector(".title").textContent = group.title;
        open.querySelector(".note").textContent = groupNote(id);
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "switch";
        toggle.dataset.group = id;
        toggle.setAttribute("role", "switch");
        toggle.setAttribute("aria-label", group.title);
        paintSwitch(toggle, allOptions(id).some(([path]) => readPath(state, path)));
        const chevron = document.createElement("button");
        chevron.type = "button";
        chevron.className = "chevron";
        chevron.dataset.open = id;
        chevron.textContent = "›";
        chevron.setAttribute("aria-label", `Abrir ${group.title}`);
        row.append(open, toggle, chevron);
        rows.append(row);
    });
}

function renderOptions(options) {
    const list = document.getElementById("detail-list");
    list.replaceChildren();
    options.forEach(([path, title, note]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "option";
        button.dataset.option = path;
        button.setAttribute("role", "switch");
        paintSwitch(button, Boolean(readPath(state, path)));
        const copy = document.createElement("span");
        copy.className = "copy";
        const label = document.createElement("span");
        label.className = "title";
        label.textContent = title;
        copy.append(label);
        if (note) {
            const sub = document.createElement("span");
            sub.className = "note";
            sub.textContent = note;
            copy.append(sub);
        }
        const mark = document.createElement("span");
        mark.className = "switch";
        mark.setAttribute("aria-hidden", "true");
        button.append(copy, mark);
        list.append(button);
    });
}

function renderDetail() {
    const group = GROUPS[openGroup];
    document.getElementById("detail-title").textContent = group.title;
    const segments = document.getElementById("segments");
    if (group.segments) {
        segments.hidden = false;
        segments.replaceChildren();
        group.segments.forEach((segment) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "segment";
            button.dataset.segment = segment.id;
            button.textContent = segment.label;
            button.classList.toggle("is-on", segment.id === openSegment);
            segments.append(button);
        });
        renderOptions(groupOptions(openGroup, openSegment));
        return;
    }
    segments.hidden = true;
    segments.replaceChildren();
    renderOptions(group.options);
}

function renderCredits() {
    document.getElementById("detail-title").textContent = "Créditos";
    document.getElementById("segments").hidden = true;
    const list = document.getElementById("detail-list");
    list.replaceChildren();
    const block = document.createElement("div");
    block.innerHTML = `
        <p class="prose">El contador en Shorts sigue la idea de <a href="https://github.com/Kirakiller1547/Youtube-Shorts-Dislike-Returner-" target="_blank" rel="noreferrer">YouTube Shorts Dislike Returner</a>, de Kirakiller1547. El número lo da <a href="https://returnyoutubedislike.com" target="_blank" rel="noreferrer">Return YouTube Dislike</a>.</p>
        <p class="prose">Los patrocinios salen de <a href="https://github.com/ajayyy/SponsorBlock" target="_blank" rel="noreferrer">SponsorBlock</a>. La descarga es propia: <a href="https://github.com/alexch33/super-video-downloader" target="_blank" rel="noreferrer">Super Video Downloader</a> es una app de Android y no se copia aquí.</p>
        <nav class="socials" aria-label="Redes">
            <a href="https://github.com/notnomoro" target="_blank" rel="noreferrer">GitHub</a>
            <a href="https://www.youtube.com/@notnomoro" target="_blank" rel="noreferrer">YouTube</a>
            <a href="https://x.com/nomorooo" target="_blank" rel="noreferrer">X</a>
            <a href="https://notnomoro.github.io" target="_blank" rel="noreferrer">Web</a>
        </nav>
    `;
    list.append(block);
}

function show(screen) {
    document.getElementById("home").hidden = screen !== "home";
    document.getElementById("detail").hidden = screen !== "detail";
    if (screen === "home") renderHome();
    else if (openGroup === "credits") renderCredits();
    else renderDetail();
}

function render() {
    if (document.getElementById("detail").hidden) renderHome();
    else if (openGroup === "credits") renderCredits();
    else renderDetail();
}

const ready = storage.load().then((loaded) => {
    state = loaded;
    render();
});

document.addEventListener("click", async (event) => {
    const target = event.target instanceof Element ? event.target : event.target.parentElement;
    if (!target || target.closest("a")) return;

    if (target.closest("#back")) {
        show("home");
        return;
    }

    const segment = target.closest("[data-segment]");
    if (segment) {
        openSegment = segment.dataset.segment;
        renderDetail();
        return;
    }

    const opener = target.closest("[data-open]");
    if (opener && !target.closest("[data-group]")) {
        openGroup = opener.dataset.open;
        if (openGroup === "focus") openSegment = "video";
        show("detail");
        return;
    }

    await ready;

    if (target.closest("[data-toggle='active']")) {
        state.active = !state.active;
        render();
        await storage.save(state);
        return;
    }

    const preset = target.closest("[data-preset]");
    if (preset) {
        state = presetState(preset.dataset.preset);
        render();
        await storage.save(state);
        return;
    }

    const groupToggle = target.closest("[data-group]");
    if (groupToggle) {
        const id = groupToggle.dataset.group;
        const paths = allOptions(id).map(([path]) => path);
        const turningOff = paths.some((path) => readPath(state, path));
        paths.forEach((path) => writePath(state, path, false));
        if (!turningOff) {
            RECOMMENDED[id].forEach((path) => writePath(state, path, true));
        }
        render();
        await storage.save(state);
        return;
    }

    const option = target.closest("[data-option]");
    if (!option) return;
    const path = option.dataset.option;
    writePath(state, path, !readPath(state, path));
    render();
    await storage.save(state);
});

show("home");

const opened = location.hash.replace("#", "");
if (GROUPS[opened]) {
    openGroup = opened;
    if (opened === "focus") openSegment = "video";
    show("detail");
} else if (opened === "credits") {
    openGroup = "credits";
    show("detail");
}
