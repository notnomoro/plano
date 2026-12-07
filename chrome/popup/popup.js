let state = planoMerge(PLANO_DEFAULTS, null);

const storage = {
    async load() {
        if (globalThis.chrome?.storage?.sync) {
            const data = await chrome.storage.sync.get([PLANO_KEY, PLANO_PREVIOUS_KEY]);
            const stored = planoStored(data);
            if (data[PLANO_KEY] == null && stored) {
                await chrome.storage.sync.set({ [PLANO_KEY]: stored });
                await chrome.storage.sync.remove(PLANO_PREVIOUS_KEY);
            }
            return planoMerge(PLANO_DEFAULTS, stored);
        }
        const raw = localStorage.getItem(PLANO_KEY) || localStorage.getItem(PLANO_PREVIOUS_KEY);
        if (!localStorage.getItem(PLANO_KEY) && raw) {
            localStorage.setItem(PLANO_KEY, raw);
            localStorage.removeItem(PLANO_PREVIOUS_KEY);
        }
        return planoMerge(PLANO_DEFAULTS, raw ? JSON.parse(raw) : null);
    },
    async save(next) {
        if (globalThis.chrome?.storage?.sync) {
            await chrome.storage.sync.set({ [PLANO_KEY]: next });
            return;
        }
        localStorage.setItem(PLANO_KEY, JSON.stringify(next));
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
            ["ads.blockVideo", "Quitar el anuncio del video", "Lo salta en cuanto empieza"],
            ["ads.hidePage", "Quitar anuncios de la página", "Banners y publicidad entre los videos"],
        ],
    },
    sponsor: {
        title: "Marcas dentro del video",
        options: [
            ["sponsor.sponsor", "Saltar la publicidad del creador", "Cuando recomienda un producto de pago"],
            ["sponsor.selfpromo", "Saltar la promo de otro video", "Cuando pide que veas otro video suyo"],
            ["sponsor.interaction", "Saltar el pedido de like", "Suscríbete, like y campanita"],
            ["sponsor.intro", "Saltar la introducción", "La entrada antes del tema"],
            ["sponsor.outro", "Saltar la despedida", "Créditos y cierre del video"],
            ["sponsor.preview", "Saltar el resumen", "El adelanto de lo que vas a ver"],
            ["sponsor.filler", "Saltar el relleno", "Pausas y partes que no aportan"],
            ["sponsor.music_offtopic", "Saltar música que no es del video", "Un tema de fondo ajeno al contenido"],
        ],
    },
    shorts: {
        title: "Shorts",
        options: [
            ["shorts.redirect", "Abrirlos como un video normal", "Sale del formato vertical"],
            ["shorts.hideFeed", "Ocultarlos en la portada", "No aparecen entre los videos del inicio"],
            ["shorts.hideTab", "Quitar la pestaña Shorts", "La esconde del menú de YouTube"],
        ],
    },
    focus: {
        title: "Distracciones",
        segments: [
            {
                id: "inicio",
                label: "Portada",
                options: [
                    ["focus.hideFeed", "Ocultar la portada", "La página de inicio queda vacía"],
                    ["focus.hideRecommended", "Ocultar recomendados", "Las filas de videos sugeridos"],
                    ["focus.hideTrending", "Ocultar Tendencias", "El acceso del menú"],
                    ["focus.hideSubBar", "Ocultar suscripciones", "La lista de canales a los que sigues"],
                    ["focus.hideNotificationBell", "Ocultar notificaciones", "La campana y el número del título"],
                ],
            },
            {
                id: "video",
                label: "Al ver",
                options: [
                    ["focus.hideRelated", "Ocultar videos sugeridos", "Los que salen al terminar y encima del video"],
                    ["focus.hideComments", "Ocultar comentarios", ""],
                    ["focus.hideLiveChat", "Ocultar el chat del directo", ""],
                    ["focus.hideMerch", "Ocultar la tienda", "Productos del canal debajo del video"],
                    ["focus.disableAutoplay", "No pasar solo al siguiente", "El video se detiene al terminar"],
                    ["focus.disablePlaylists", "No seguir una lista", "Abre el video suelto, sin la cola"],
                ],
            },
            {
                id: "menu",
                label: "Menú",
                options: [
                    ["focus.hideSidebar", "Ocultar la columna de la derecha", "Los videos de al lado, al ver uno"],
                    ["focus.hideNonLists", "Dejar solo tu biblioteca", "Quita el resto del menú lateral"],
                ],
            },
        ],
    },
    dislikes: {
        title: "No me gusta",
        options: [
            ["dislikes.show", "Mostrar cuántos dislikes hay", "YouTube esconde el número. Aquí vuelve a verse."],
        ],
    },
    download: {
        title: "Guardar video",
        options: [
            ["download.button", "Mostrar el botón Guardar", "Baja una copia del video a tu equipo"],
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
    return planoMerge(PLANO_DEFAULTS, null);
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
    if (!state.active) return "Pausado. YouTube se ve como siempre.";
    const preset = activePreset();
    if (preset === "todo") return "Todas las opciones están activas.";
    if (preset === "enfoque") return "También oculta lo que distrae alrededor.";
    if (preset === "basico") return "Quita anuncios, marcas y Shorts.";
    return "Tienes una combinación propia.";
}

function groupNote(id) {
    const options = allOptions(id);
    const on = options.filter(([path]) => readPath(state, path));
    if (!on.length) return "Apagado";
    if (id === "ads" && state.ads.blockVideo && state.ads.hidePage) return "Los quita del video y de la página";
    if (id === "sponsor" && on.length === 1 && state.sponsor.sponsor) return "Salta cuando promocionan un producto";
    if (id === "shorts" && state.shorts.redirect) return "Los abre como un video normal";
    if (id === "dislikes" && state.dislikes.show) return "Muestra el número de no me gusta";
    if (id === "download" && state.download.button) return "Puedes guardar el video en tu equipo";
    if (id === "focus" && state.focus.hideRelated && state.focus.disableAutoplay && !state.focus.hideFeed) {
        return "Oculta sugeridos y no pasa solo al siguiente";
    }
    if (on.length === options.length) return "Todo activado";
    return `${on.length} de ${options.length} activas`;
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
        <p class="prose">Cuando el creador promociona una marca, los tiempos salen de <a href="https://github.com/ajayyy/SponsorBlock" target="_blank" rel="noreferrer">SponsorBlock</a>.</p>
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
