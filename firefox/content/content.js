let settings = youtubeCleanMerge(YOUTUBE_CLEAN_DEFAULTS, null);

function installPlayerCleaner() {
    if (document.documentElement.dataset.ycCleaner) return;
    document.documentElement.dataset.ycCleaner = "1";
    const script = document.createElement("script");
    script.textContent = `(() => {
        const wall = /ad blocker|ads blocker|bloqueador de anuncios|block ads/i;
        const strip = (data) => {
            if (!data || typeof data !== "object") return data;
            data.adPlacements = [];
            data.playerAds = [];
            data.adSlots = [];
            const status = data.playabilityStatus;
            const reason = status ? JSON.stringify(status) : "";
            if (status && wall.test(reason)) {
                status.status = "OK";
                delete status.errorScreen;
                delete status.messages;
                delete status.desktopLegacyAgeGateReason;
            }
            return data;
        };
        let current = window.ytInitialPlayerResponse;
        if (current) strip(current);
        try {
            Object.defineProperty(window, "ytInitialPlayerResponse", {
                configurable: true,
                get() { return current; },
                set(value) { current = strip(value); },
            });
        } catch (error) {}
        const original = window.fetch;
        if (typeof original !== "function") return;
        window.fetch = async function (...args) {
            const response = await original.apply(this, args);
            const raw = args[0] && args[0].url ? args[0].url : args[0];
            if (!String(raw || "").includes("/youtubei/v1/player")) return response;
            try {
                const data = await response.clone().json();
                strip(data);
                const headers = new Headers(response.headers);
                headers.delete("content-encoding");
                headers.delete("content-length");
                return new Response(JSON.stringify(data), {
                    status: response.status,
                    statusText: response.statusText,
                    headers,
                });
            } catch (error) {
                return response;
            }
        };
    })();`;
    document.documentElement.appendChild(script);
    script.remove();
}

installPlayerCleaner();
let observer = null;
let adTimer = null;
let autoplayTimers = [];
let adPlayback = null;

const RECOMMENDED_TITLES = new Set([
    "recommended",
    "recomendados",
    "recomendaciones",
    "recommended videos",
    "videos recomendados",
]);

const SHORTS_ITEM_TAGS = new Set([
    "YTD-VIDEO-RENDERER",
    "YTD-GRID-VIDEO-RENDERER",
    "YTD-RICH-ITEM-RENDERER",
    "YTM-VIDEO-WITH-CONTEXT-RENDERER",
]);

const SKIP_SELECTORS = [
    ".ytp-ad-skip-button-modern",
    ".ytp-ad-skip-button",
    ".ytp-skip-ad-button",
    ".videoAdUiSkipButton",
    "ytp-ad-skip-button-container",
    "ytp-ad-skip-button-slot",
];

const FEATURE_CLASSES = {
    "yc-hide-page-ads": () => settings.active && settings.ads.hidePage,
    "yc-block-video-ads": () => settings.active && settings.ads.blockVideo,
    "yc-hide-shorts-tab": () => settings.active && settings.shorts.hideTab,
    "yc-hide-shorts-feed": () => settings.active && settings.shorts.hideFeed,
    "yc-hide-feed": () => settings.active && settings.focus.hideFeed,
    "yc-hide-recommended": () => settings.active && settings.focus.hideRecommended,
    "yc-hide-trending": () => settings.active && settings.focus.hideTrending,
    "yc-hide-subbar": () => settings.active && settings.focus.hideSubBar,
    "yc-hide-bell": () => settings.active && settings.focus.hideNotificationBell,
    "yc-hide-related": () => settings.active && settings.focus.hideRelated,
    "yc-hide-comments": () => settings.active && settings.focus.hideComments,
    "yc-hide-chat": () => settings.active && settings.focus.hideLiveChat,
    "yc-hide-merch": () => settings.active && settings.focus.hideMerch,
    "yc-hide-sidebar": () => settings.active && settings.focus.hideSidebar,
    "yc-hide-nonlists": () => settings.active && settings.focus.hideNonLists,
};

function toWatchUrl(url) {
    try {
        const parsed = new URL(url, location.origin);
        const match = parsed.pathname.match(/\/shorts\/([\w-]{11})/);
        if (!match) return null;
        return `https://www.youtube.com/watch?v=${match[1]}`;
    } catch {
        return null;
    }
}

function redirectShorts(url, fromNavigate) {
    if (!(settings.active && settings.shorts.redirect)) return;
    const next = toWatchUrl(url);
    if (!next) return;
    if (fromNavigate) {
        history.back();
        location.href = next;
        return;
    }
    if (toWatchUrl(location.href)) location.replace(next);
}

function applyClasses() {
    const root = document.documentElement;
    for (const [className, enabled] of Object.entries(FEATURE_CLASSES)) {
        root.classList.toggle(className, Boolean(enabled()));
    }
}

function markShorts() {
    const shelves = document.querySelectorAll(
        "ytd-reel-shelf-renderer, ytm-reel-shelf-renderer, ytd-rich-shelf-renderer:has(h2 > yt-icon:not([hidden])), grid-shelf-view-model:has(ytm-shorts-lockup-view-model)",
    );
    shelves.forEach((shelf) => shelf.classList.add("yc-shorts"));

    const links = document.querySelectorAll(
        "ytd-video-renderer a, ytd-grid-video-renderer a, ytd-rich-item-renderer a, ytm-video-with-context-renderer a",
    );
    links.forEach((link) => {
        if (!link.href || link.href.indexOf("/shorts/") === -1) return;
        let node = link.parentElement;
        while (node) {
            if (SHORTS_ITEM_TAGS.has(node.nodeName)) {
                node.classList.add("yc-shorts");
                break;
            }
            node = node.parentElement;
        }
    });

    document.querySelectorAll("ytd-rich-item-renderer").forEach((item) => {
        const label = item.querySelector("span[aria-label='Shorts'], span[aria-label='shorts']");
        if (label) item.classList.add("yc-shorts");
    });
}

function markRecommended() {
    const titles = document.querySelectorAll(
        "span#title, yt-formatted-string#title, h2 yt-formatted-string",
    );
    titles.forEach((title) => {
        const text = (title.textContent || "").trim().toLowerCase();
        if (!RECOMMENDED_TITLES.has(text)) return;
        const section = title.closest(
            "ytd-rich-section-renderer, ytd-item-section-renderer, ytd-rich-shelf-renderer",
        );
        if (section) section.classList.add("yc-recommended");
    });
}

function stripPlaylist(href) {
    try {
        const url = new URL(href, location.origin);
        if (!url.pathname.includes("/watch")) return href;
        if (!url.searchParams.has("v") || !url.searchParams.has("list")) return href;
        url.searchParams.delete("list");
        url.searchParams.delete("index");
        return url.toString();
    } catch {
        return href;
    }
}

function syncPlaylists() {
    const enabled = settings.active && settings.focus.disablePlaylists;
    const anchors = document.querySelectorAll("a[href*='list='], a[data-yc-original]");
    anchors.forEach((anchor) => {
        if (enabled) {
            if (!anchor.dataset.ycOriginal) anchor.dataset.ycOriginal = anchor.href;
            const next = stripPlaylist(anchor.href);
            if (next !== anchor.href) anchor.href = next;
        } else if (anchor.dataset.ycOriginal) {
            anchor.href = anchor.dataset.ycOriginal;
            delete anchor.dataset.ycOriginal;
        }
    });
}

function cleanBellTitle() {
    if (!(settings.active && settings.focus.hideNotificationBell)) return;
    const clean = document.title.replace(/ *\([0-9]+\)/, "");
    if (clean !== document.title) document.title = clean;
}

function ensureRegularButton() {
    const onShorts = Boolean(toWatchUrl(location.href));
    const show = settings.active && !settings.shorts.redirect && onShorts;
    document.querySelectorAll(".yc-open-regular").forEach((button) => {
        if (!show) button.remove();
    });
    if (!show) return;

    const actions = document.querySelectorAll("#actions.ytd-reel-player-overlay-renderer");
    actions.forEach((action) => {
        if (action.parentElement?.querySelector(".yc-open-regular")) return;
        const button = document.createElement("div");
        button.className = "yc-open-regular";
        button.title = "Abrir en el reproductor normal";
        button.innerHTML =
            '<svg xmlns="http://www.w3.org/2000/svg" height="24" width="24" viewBox="0 -960 960 960"><path d="M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h280v80H200v560h560v-280h80v280q0 33-23.5 56.5T760-120H200Zm188-212-56-56 372-372H560v-80h280v280h-80v-144L388-332Z"/></svg>Reproductor';
        button.addEventListener("click", () => {
            document.querySelectorAll("video").forEach((video) => video.pause());
            const next = toWatchUrl(location.href);
            if (next) window.open(next);
        });
        action.insertAdjacentElement("afterbegin", button);
    });
}

const PAGE_AD_SELECTORS = [
    "#player-ads",
    "#masthead-ad",
    "#watch7-sidebar-ads",
    "ytd-player-legacy-desktop-watch-ads-renderer",
    "ytd-companion-slot-renderer",
    "ytd-companion-legal-text-renderer",
    "ytd-action-companion-ad-renderer",
    "ytd-ad-slot-renderer",
    "ytd-in-feed-ad-layout-renderer",
    "ytd-display-ad-renderer",
    "ytd-banner-promo-renderer",
    "ytd-statement-banner-renderer",
    "ytd-promoted-sparkles-web-renderer",
    "ytm-promoted-sparkles-web-renderer",
    "ytd-promoted-video-renderer",
    "ytd-video-masthead-ad-advertiser-info-renderer",
    "ytd-video-masthead-ad-primary-video-renderer",
    "top-banner-image-text-icon-buttoned-layout-view-model",
    ".ytwTopBannerImageTextIconButtonedLayoutViewModelHost",
].join(",");

function hideSurfaceAds() {
    if (!(settings.active && settings.ads.hidePage)) return;
    document.querySelectorAll(PAGE_AD_SELECTORS).forEach((node) => {
        node.style.setProperty("display", "none", "important");
    });
}

function scanPage() {
    if (settings.active && settings.shorts.hideFeed) markShorts();
    if (settings.active && settings.focus.hideRecommended) markRecommended();
    if (settings.active && settings.focus.disablePlaylists) syncPlaylists();
    else if (!settings.focus.disablePlaylists) syncPlaylists();
    cleanBellTitle();
    ensureRegularButton();
    hideSurfaceAds();
    syncSponsor();
    syncDislikes();
    syncDownload();
}

function syncObserver() {
    const needed =
        sponsorWanted() ||
        (settings.active &&
            (settings.shorts.hideFeed ||
                settings.focus.hideRecommended ||
                settings.focus.disablePlaylists ||
                !settings.shorts.redirect ||
                settings.focus.hideNotificationBell ||
                settings.dislikes?.show ||
                settings.download?.button ||
                settings.ads?.hidePage));
    if (!needed) {
        if (observer) {
            observer.disconnect();
            observer = null;
        }
        return;
    }
    if (observer) return;
    const root = document.documentElement;
    let pending = false;
    observer = new MutationObserver(() => {
        if (pending) return;
        pending = true;
        setTimeout(() => {
            pending = false;
            scanPage();
        }, 200);
    });
    observer.observe(root, { childList: true, subtree: true });
    scanPage();
}

function restoreVideo(video) {
    if (!video || !adPlayback) return;
    video.playbackRate = adPlayback.rate === 10 ? 1 : adPlayback.rate;
    video.volume = adPlayback.volume;
    video.muted = adPlayback.muted;
    adPlayback = null;
}

function dismissAdWall() {
    if (!(settings.active && settings.ads.blockVideo)) return;
    const messages = document.querySelectorAll("ytd-enforcement-message-view-model");
    if (!messages.length) return;
    let closedWall = false;
    messages.forEach((node) => {
        const dialog = node.closest("tp-yt-paper-dialog");
        const keepsMenu = dialog?.querySelector(
            "ytd-menu-popup-renderer, ytd-add-to-playlist-renderer, ytd-unified-share-panel-renderer",
        );
        if (keepsMenu) return;
        const host = dialog || node;
        const shown = host.getBoundingClientRect().height > 0;
        host.remove();
        if (shown) closedWall = true;
    });
    if (!closedWall) return;
    const menuOpen = document.querySelector(
        "ytd-menu-popup-renderer, ytd-add-to-playlist-renderer, ytd-unified-share-panel-renderer",
    );
    if (menuOpen) return;
    document.querySelectorAll("tp-yt-iron-overlay-backdrop").forEach((node) => node.remove());
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
}

function skipVideoAd() {
    if (!(settings.active && settings.ads.blockVideo)) return;
    dismissAdWall();
    const video = document.querySelector("video");
    const ad = document.querySelector(".ad-showing");
    if (!ad) {
        restoreVideo(video);
        return;
    }
    if (video) {
        if (!adPlayback) {
            adPlayback = {
                rate: video.playbackRate,
                volume: video.volume,
                muted: video.muted,
            };
        }
        video.muted = true;
        video.volume = 0;
        video.playbackRate = 10;
        if (Number.isFinite(video.duration) && video.duration > 0) {
            video.currentTime = video.duration;
        }
        video.play().catch(() => {});
    }
    SKIP_SELECTORS.forEach((selector) => {
        document.querySelectorAll(selector).forEach((button) => button.click());
    });
}

function syncAds() {
    const enabled = settings.active && settings.ads.blockVideo;
    if (!enabled) {
        if (adTimer) {
            clearInterval(adTimer);
            adTimer = null;
        }
        restoreVideo(document.querySelector("video"));
        return;
    }
    if (adTimer) return;
    adTimer = setInterval(skipVideoAd, 50);
}

function clearAutoplayTimers() {
    autoplayTimers.forEach((timer) => clearTimeout(timer));
    autoplayTimers = [];
}

function disableAutoplay() {
    const candidates = [
        document.querySelector("button.ytp-autonav-toggle-button"),
        document.getElementById("toggle"),
        document.getElementById("improved-toggle"),
    ].filter(Boolean);
    for (const control of candidates) {
        const pressed =
            control.getAttribute("aria-checked") ||
            control.getAttribute("aria-pressed");
        if (pressed === "true" || control.hasAttribute("active")) {
            control.click();
            return;
        }
    }
}

function scheduleAutoplay() {
    clearAutoplayTimers();
    if (!(settings.active && settings.focus.disableAutoplay)) return;
    [1000, 3000, 6000].forEach((delay) => {
        autoplayTimers.push(setTimeout(disableAutoplay, delay));
    });
}

const SPONSOR_CATEGORIES = [
    ["sponsor", "Patrocinio", "#00d400"],
    ["selfpromo", "Autopromo", "#ffff00"],
    ["interaction", "Aviso", "#cc00ff"],
    ["intro", "Intro", "#00ffff"],
    ["outro", "Créditos", "#0202ed"],
    ["preview", "Resumen", "#008fd6"],
    ["filler", "Relleno", "#7300ff"],
    ["music_offtopic", "Música", "#ff9900"],
];

let sponsorVideo = null;
let sponsorSegments = [];
let sponsorVideoId = "";
let sponsorKey = "";
let sponsorRequest = 0;
let sponsorIgnored = new Set();
let sponsorLastTime = 0;
let sponsorMuteState = null;
let sponsorNoticeTimer = 0;
let sponsorRetryAt = 0;
const sponsorCache = new Map();

function sponsorWanted() {
    return enabledSponsorCategories().length > 0;
}

function enabledSponsorCategories() {
    if (!settings.active || !settings.sponsor) return [];
    return SPONSOR_CATEGORIES.map(([key]) => key).filter((key) => settings.sponsor[key]);
}

function currentVideoId(href) {
    try {
        const url = new URL(href || location.href, location.origin);
        if (url.pathname === "/watch") {
            const id = url.searchParams.get("v");
            if (id && /^[\w-]{11}$/.test(id)) return id;
        }
        const match = url.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{11})/);
        return match ? match[1] : "";
    } catch {
        return "";
    }
}

function playerVideo() {
    return document.querySelector(
        "#movie_player video.html5-main-video, ytd-shorts video.html5-main-video, video.html5-main-video",
    );
}

function segmentId(segment) {
    if (segment.UUID) return segment.UUID;
    return `${segment.category}:${segment.segment[0]}:${segment.segment[1]}`;
}

function durationFits(segment, duration) {
    const recorded = Number(segment.videoDuration);
    if (!recorded) return true;
    if (!Number.isFinite(duration) || duration <= 0) return false;
    if (duration < recorded * 0.5) return false;
    return Math.abs(recorded - duration) <= Math.max(4, recorded * 0.01);
}

function usableSegments() {
    const duration = sponsorVideo?.duration;
    return sponsorSegments.filter((segment) => durationFits(segment, duration));
}

function segmentAt(time) {
    const hits = usableSegments().filter((segment) => {
        const [start, end] = segment.segment;
        return time >= start && time < end;
    });
    return hits.find((segment) => segment.actionType === "skip") || hits[0] || null;
}

function validSegment(segment, categories) {
    if (!segment || !categories.includes(segment.category)) return false;
    if (segment.actionType !== "skip" && segment.actionType !== "mute") return false;
    const [start, end] = segment.segment || [];
    return Number.isFinite(start) && Number.isFinite(end) && end - start >= 0.2;
}

async function sponsorPrefix(videoId) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(videoId));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 4);
}

function sponsorQuery(prefix, categories) {
    const params = new URLSearchParams({
        categories: JSON.stringify(categories),
        actionTypes: JSON.stringify(["skip", "mute"]),
    });
    return `https://sponsor.ajay.app/api/skipSegments/${prefix}?${params}`;
}

async function askSponsor(prefix, categories) {
    try {
        const response = await fetch(sponsorQuery(prefix, categories));
        if (response.status === 404) return { ok: true, segments: [] };
        if (response.ok) {
            const data = await response.json();
            return { ok: true, segments: Array.isArray(data) ? data : [] };
        }
    } catch {
        // La página puede bloquear la petición. La hace el service worker.
    }
    return askSponsorWorker(prefix, categories);
}

function askSponsorWorker(prefix, categories) {
    const runtime = globalThis.chrome?.runtime?.sendMessage
        ? globalThis.chrome.runtime
        : globalThis.browser?.runtime;
    if (!runtime?.sendMessage) return Promise.resolve(null);
    return new Promise((resolve) => {
        let settled = false;
        const finish = (value) => {
            if (settled) return;
            settled = true;
            resolve(value);
        };
        const timer = setTimeout(() => finish(null), 8000);
        const done = (value) => {
            clearTimeout(timer);
            finish(value);
        };
        try {
            const pending = runtime.sendMessage({ type: "yc-sponsor", prefix, categories }, (response) => {
                const failed = globalThis.chrome?.runtime?.lastError;
                if (!failed) done(response || null);
            });
            if (pending && typeof pending.then === "function") {
                pending.then((response) => done(response || null)).catch(() => {});
            }
        } catch {
            done(null);
        }
    });
}

async function loadSponsor(videoId, categories, key, request) {
    let prefix = "";
    try {
        prefix = await sponsorPrefix(videoId);
    } catch {
        return;
    }
    if (request !== sponsorRequest || sponsorKey !== key) return;

    let response = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
        response = await askSponsor(prefix, categories);
        if (request !== sponsorRequest || sponsorKey !== key) return;
        if (response?.ok) break;
        await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
        if (request !== sponsorRequest || sponsorKey !== key) return;
    }
    if (currentVideoId() !== videoId || !response?.ok) {
        if (request === sponsorRequest && sponsorKey === key) {
            sponsorKey = "";
            sponsorRetryAt = Date.now() + 5000;
        }
        return;
    }

    const rows = Array.isArray(response.segments) ? response.segments : [];
    const row = rows.find((item) => item?.videoID === videoId);
    const segments = (row?.segments || [])
        .filter((segment) => validSegment(segment, categories))
        .sort((a, b) => a.segment[0] - b.segment[0]);
    sponsorCache.set(key, segments);
    if (sponsorKey !== key) return;
    sponsorSegments = segments;
    paintSponsorBar();
    if (sponsorVideo) onSponsorTime();
}

function unbindSponsorVideo() {
    if (!sponsorVideo) return;
    sponsorVideo.removeEventListener("timeupdate", onSponsorTime);
    sponsorVideo.removeEventListener("durationchange", onSponsorTime);
    sponsorVideo = null;
}

function bindSponsorVideo() {
    const video = playerVideo();
    if (video === sponsorVideo) return false;
    unbindSponsorVideo();
    sponsorVideo = video;
    if (!video) return false;
    sponsorLastTime = video.currentTime || 0;
    video.addEventListener("timeupdate", onSponsorTime);
    video.addEventListener("durationchange", onSponsorTime);
    return true;
}

function clearSponsorUi() {
    document.querySelectorAll(".yc-sponsor-bars, .yc-sponsor-notice").forEach((node) => node.remove());
}

function restoreSponsorMute(video) {
    const target = video || sponsorVideo;
    if (!sponsorMuteState) return;
    if (target) {
        target.muted = sponsorMuteState.muted;
        target.volume = sponsorMuteState.volume;
    }
    sponsorMuteState = null;
}

function showSponsorNotice(category) {
    const player = document.querySelector("#movie_player, ytd-shorts .html5-video-player, .html5-video-player");
    if (!player) return;
    let notice = player.querySelector(".yc-sponsor-notice");
    if (!notice) {
        notice = document.createElement("div");
        notice.className = "yc-sponsor-notice";
        notice.setAttribute("role", "status");
        player.appendChild(notice);
    }
    const meta = SPONSOR_CATEGORIES.find(([key]) => key === category);
    notice.textContent = meta ? meta[1] : "Corte";
    notice.style.borderLeftColor = meta ? meta[2] : "#00d400";
    notice.classList.add("is-on");
    clearTimeout(sponsorNoticeTimer);
    sponsorNoticeTimer = setTimeout(() => notice.classList.remove("is-on"), 1600);
}

function paintSponsorBar() {
    if (!sponsorSegments.length) {
        document.querySelectorAll(".yc-sponsor-bars").forEach((node) => node.remove());
        return;
    }
    const duration = sponsorVideo?.duration;
    const segments = usableSegments();
    if (!Number.isFinite(duration) || duration <= 0 || !segments.length) return;
    const bar = document.querySelector("#movie_player .ytp-progress-bar, ytd-shorts .ytp-progress-bar");
    if (!bar) return;
    let layer = bar.querySelector(".yc-sponsor-bars");
    if (!layer) {
        layer = document.createElement("div");
        layer.className = "yc-sponsor-bars";
        bar.appendChild(layer);
    }
    if (bar.lastElementChild !== layer) bar.appendChild(layer);
    const signature = `${segments.map(segmentId).join(",")}:${duration}`;
    if (layer.dataset.signature === signature) return;
    layer.dataset.signature = signature;
    layer.replaceChildren();
    segments.forEach((segment) => {
        const [start, end] = segment.segment;
        const meta = SPONSOR_CATEGORIES.find(([key]) => key === segment.category);
        const mark = document.createElement("div");
        mark.className = "yc-sponsor-mark";
        mark.style.left = `${(start / duration) * 100}%`;
        mark.style.width = `${Math.max((end - start) / duration, 0) * 100}%`;
        mark.style.background = meta ? meta[2] : "#00d400";
        layer.appendChild(mark);
    });
}

function onSponsorTime() {
    const video = sponsorVideo;
    if (!video) return;
    const now = video.currentTime;
    const delta = now - sponsorLastTime;

    if (document.querySelector("#movie_player.ad-showing, .ad-showing")) {
        sponsorLastTime = now;
        return;
    }

    if (delta < -0.3) {
        const landed = segmentAt(now);
        if (landed) sponsorIgnored.add(segmentId(landed));
    }
    sponsorSegments.forEach((segment) => {
        const id = segmentId(segment);
        if (!sponsorIgnored.has(id)) return;
        const [start, end] = segment.segment;
        if (now < start || now >= end) sponsorIgnored.delete(id);
    });

    paintSponsorBar();
    if (video.seeking) {
        sponsorLastTime = now;
        return;
    }

    const hit = segmentAt(now);
    const id = hit ? segmentId(hit) : "";
    if (hit && hit.actionType === "skip" && !sponsorIgnored.has(id)) {
        const end = hit.segment[1];
        if (end > now + 0.2) {
            video.currentTime = end;
            if (video.currentTime < end - 0.05) sponsorIgnored.add(id);
            else showSponsorNotice(hit.category);
            sponsorLastTime = video.currentTime;
            const after = segmentAt(video.currentTime);
            const afterId = after ? segmentId(after) : "";
            const staysMuted = after && after.actionType === "mute" && !sponsorIgnored.has(afterId);
            if (!staysMuted) restoreSponsorMute(video);
            if (video.currentTime >= end - 0.05) onSponsorTime();
            return;
        }
    }

    const mute = hit && hit.actionType === "mute" && !sponsorIgnored.has(id);
    if (mute) {
        if (!sponsorMuteState) {
            sponsorMuteState = { muted: video.muted, volume: video.volume };
        }
        video.muted = true;
    } else {
        restoreSponsorMute(video);
    }
    sponsorLastTime = video.currentTime;
}

function dropSponsorIfLeaving(href) {
    const nextId = currentVideoId(href);
    if (!nextId || nextId === sponsorVideoId) return;
    dropSponsor();
}

function dropSponsor() {
    sponsorRequest += 1;
    sponsorVideoId = "";
    sponsorKey = "";
    sponsorRetryAt = 0;
    sponsorSegments = [];
    sponsorIgnored = new Set();
    restoreSponsorMute();
    clearSponsorUi();
}

function syncSponsor() {
    const videoId = currentVideoId();
    const categories = enabledSponsorCategories();
    if (!videoId || !categories.length) {
        if (!sponsorKey && !sponsorVideo && !document.querySelector(".yc-sponsor-bars")) return;
        sponsorRequest += 1;
        sponsorVideoId = "";
        sponsorKey = "";
        sponsorRetryAt = 0;
        sponsorSegments = [];
        sponsorIgnored = new Set();
        restoreSponsorMute();
        unbindSponsorVideo();
        clearSponsorUi();
        return;
    }

    const key = `${videoId}:${categories.join(",")}`;
    const waiting = !sponsorCache.has(key) && Date.now() < sponsorRetryAt;
    const keyChanged = key !== sponsorKey && !waiting;
    if (keyChanged) {
        sponsorRetryAt = 0;
        sponsorRequest += 1;
        sponsorVideoId = videoId;
        sponsorKey = key;
        sponsorIgnored = new Set();
        sponsorSegments = sponsorCache.get(key) || [];
        sponsorLastTime = playerVideo()?.currentTime || 0;
        if (!sponsorCache.has(key)) {
            loadSponsor(videoId, categories, key, sponsorRequest);
        }
    }
    const arrived = bindSponsorVideo();
    paintSponsorBar();
    if (sponsorCache.has(key) && sponsorVideo && (keyChanged || arrived)) onSponsorTime();
}

const dislikeCache = new Map();
let dislikeVideoId = "";
let dislikeRequest = 0;

function dislikeWanted() {
    return Boolean(settings.active && settings.dislikes && settings.dislikes.show);
}

function formatDislikes(count) {
    const locale = document.documentElement.lang || "es";
    return new Intl.NumberFormat(locale, {
        notation: "compact",
        compactDisplay: "short",
    }).format(count);
}

function clearDislikeCounts() {
    document.querySelectorAll(".yc-dislike-count").forEach((node) => node.remove());
}

function queryAcrossShadows(root, selector) {
    if (!root) return null;
    const direct = root.querySelector?.(selector);
    if (direct) return direct;
    const nodes = root.querySelectorAll?.("*") || [];
    for (const node of nodes) {
        if (!node.shadowRoot) continue;
        const found = queryAcrossShadows(node.shadowRoot, selector);
        if (found) return found;
    }
    return null;
}

function dislikeControl() {
    const buttons = document.querySelector("#menu-container #top-level-buttons-computed, ytd-watch-metadata #top-level-buttons-computed");
    const scoped = buttons?.querySelector("dislike-button-view-model, #segmented-dislike-button");
    return scoped || document.querySelector("ytd-watch-metadata dislike-button-view-model, #segmented-dislike-button");
}

function dislikeFace(control) {
    if (!control) return null;
    if (control.matches?.("button, tp-yt-paper-button")) return control;
    return control.querySelector("button, tp-yt-paper-button")
        || queryAcrossShadows(control, "button, tp-yt-paper-button")
        || control;
}

function paintDislike(videoId, count) {
    document.querySelectorAll(".yc-dislike-count").forEach((node) => {
        if (node.dataset.videoId !== videoId) node.remove();
    });
    if (typeof count !== "number") return;
    const face = dislikeFace(dislikeControl());
    if (!face) return;
    let badge = face.querySelector(".yc-dislike-count");
    if (!badge) {
        badge = document.createElement("div");
        badge.className = "yc-dislike-count ytSpecButtonShapeNextButtonTextContent yt-spec-button-shape-next__button-text-content";
        badge.setAttribute("role", "text");
        face.appendChild(badge);
        face.style.width = "auto";
        face.classList.remove("ytSpecButtonShapeNextIconButton", "yt-spec-button-shape-next--icon-button");
        face.classList.add("ytSpecButtonShapeNextIconLeading", "yt-spec-button-shape-next--icon-leading");
    }
    badge.dataset.videoId = videoId;
    badge.textContent = formatDislikes(count);
}

function syncDislikes() {
    if (!dislikeWanted()) {
        clearDislikeCounts();
        dislikeVideoId = "";
        return;
    }
    const videoId = currentVideoId();
    if (!videoId) {
        clearDislikeCounts();
        return;
    }
    if (dislikeCache.has(videoId)) {
        paintDislike(videoId, dislikeCache.get(videoId));
        return;
    }
    if (dislikeVideoId === videoId) return;
    dislikeVideoId = videoId;
    const request = ++dislikeRequest;
    chrome.runtime.sendMessage({ type: "yc-dislikes", videoId }, (response) => {
        if (request !== dislikeRequest) return;
        if (chrome.runtime.lastError || !response || !response.ok) {
            dislikeVideoId = "";
            return;
        }
        dislikeCache.set(videoId, response.dislikes);
        paintDislike(videoId, response.dislikes);
    });
}

function bestDirectFormat(response) {
    const formats = response?.streamingData?.formats;
    if (!Array.isArray(formats)) return null;
    const ready = formats.filter((item) => {
        const mime = item?.mimeType || "";
        return item.url && mime.includes("video") && mime.includes("audio");
    });
    ready.sort((left, right) => (right.height || 0) - (left.height || 0));
    return ready[0] || null;
}

function syncDownload() {
    const current = document.querySelector("ytd-watch-metadata .yc-download, .yc-download");
    const enabled = Boolean(settings.active && settings.download && settings.download.button);
    const videoId = currentVideoId();
    if (!enabled || location.pathname !== "/watch" || !videoId) {
        if (current) current.remove();
        return;
    }
    const menu = document.querySelector("ytd-watch-metadata ytd-menu-renderer");
    if (!menu) return;
    if (current && current.dataset.videoId === videoId && current.parentElement === menu) return;
    if (current) current.remove();
    const button = document.createElement("button");
    button.type = "button";
    button.className = "yc-download";
    button.dataset.videoId = videoId;
    button.textContent = "Guardar video";
    button.addEventListener("click", () => {
        const player = document.getElementById("movie_player");
        const response = player && typeof player.getPlayerResponse === "function"
            ? player.getPlayerResponse()
            : null;
        const format = bestDirectFormat(response);
        if (!format) {
            button.textContent = "No se puede guardar";
            return;
        }
        const title = (document.title || "video")
            .replace(/\s+-\s+YouTube$/, "")
            .replace(/[\\/:*?"<>|]+/g, " ")
            .trim()
            .slice(0, 80) || "video";
        const height = format.height ? ` ${format.height}p` : "";
        chrome.runtime.sendMessage({
            type: "yc-download",
            url: format.url,
            filename: `${title}${height}.mp4`,
        }, (result) => {
            button.textContent = result && result.ok ? "Guardando…" : "No se pudo guardar";
        });
    });
    menu.insertBefore(button, menu.firstChild);
}

function apply() {
    applyClasses();
    redirectShorts(location.href, false);
    syncObserver();
    syncAds();
    syncPlaylists();
    scheduleAutoplay();
    scanPage();
}

function destinationFrom(event) {
    const detail = event.detail || {};
    return detail.url || detail.href || event.target?.baseURI || location.href;
}

document.addEventListener("yt-navigate-start", (event) => {
    const href = destinationFrom(event);
    dropSponsorIfLeaving(href);
    redirectShorts(href, true);
});

document.addEventListener("state-navigatestart", (event) => {
    const href = destinationFrom(event);
    dropSponsorIfLeaving(href);
    redirectShorts(href, true);
});

document.addEventListener("yt-navigate-finish", () => {
    apply();
});

function watchTitle() {
    const titleNode = document.querySelector("title");
    if (!titleNode) {
        document.addEventListener("DOMContentLoaded", watchTitle, { once: true });
        return;
    }
    new MutationObserver(cleanBellTitle).observe(titleNode, {
        childList: true,
        characterData: true,
        subtree: true,
    });
}

watchTitle();

if (youtubeCleanStorage?.onChanged) {
    youtubeCleanStorage.onChanged.addListener((changes, area) => {
        if (area !== "sync" || !changes[YOUTUBE_CLEAN_KEY]) return;
        settings = youtubeCleanMerge(
            YOUTUBE_CLEAN_DEFAULTS,
            changes[YOUTUBE_CLEAN_KEY].newValue,
        );
        apply();
    });
}

if (youtubeCleanStorage?.sync) {
    youtubeCleanStorage.sync.get(YOUTUBE_CLEAN_KEY).then((data) => {
        settings = youtubeCleanMerge(YOUTUBE_CLEAN_DEFAULTS, data[YOUTUBE_CLEAN_KEY]);
        apply();
    });
} else {
    apply();
}
