if (typeof importScripts === "function") importScripts("shared/mux.js");

const SPONSOR_CATEGORIES = new Set([
    "sponsor",
    "selfpromo",
    "interaction",
    "intro",
    "outro",
    "preview",
    "filler",
    "music_offtopic",
]);

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || message.type !== "yc-sponsor") return;
    const prefix = typeof message.prefix === "string" ? message.prefix : "";
    const categories = Array.isArray(message.categories)
        ? message.categories.filter((category) => SPONSOR_CATEGORIES.has(category))
        : [];
    if (!/^[0-9a-f]{4}$/.test(prefix) || categories.length === 0) {
        sendResponse({ ok: false, segments: [] });
        return;
    }

    const params = new URLSearchParams({
        categories: JSON.stringify(categories),
        actionTypes: JSON.stringify(["skip", "mute"]),
    });
    const version = chrome.runtime.getManifest().version;
    fetch(`https://sponsor.ajay.app/api/skipSegments/${prefix}?${params}`, {
        headers: { "x-client-name": `Plano/${version}` },
    })
        .then(async (response) => {
            if (response.status === 404) {
                sendResponse({ ok: true, segments: [] });
                return;
            }
            if (!response.ok) {
                sendResponse({ ok: false, segments: [] });
                return;
            }
            const data = await response.json();
            sendResponse({ ok: true, segments: Array.isArray(data) ? data : [] });
        })
        .catch(() => sendResponse({ ok: false, segments: [] }));
    return true;
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || message.type !== "yc-dislikes") return;
    const videoId = typeof message.videoId === "string" ? message.videoId : "";
    if (!/^[\w-]{11}$/.test(videoId)) {
        sendResponse({ ok: false, dislikes: null });
        return;
    }
    fetch(`https://returnyoutubedislikeapi.com/votes?videoId=${videoId}`)
        .then(async (response) => {
            if (!response.ok) {
                sendResponse({ ok: false, dislikes: null });
                return;
            }
            const data = await response.json();
            const dislikes = typeof data.dislikes === "number" ? data.dislikes : null;
            sendResponse({ ok: true, dislikes });
        })
        .catch(() => sendResponse({ ok: false, dislikes: null }));
    return true;
});

const MEDIA_URL = /^https:\/\/([a-z0-9-]+\.)?googlevideo\.com\//i;

function mediaDownloadUrl(value) {
    return typeof value === "string" && MEDIA_URL.test(value);
}

function saveFile(url, filename, sendResponse) {
    chrome.downloads.download({ url, filename, saveAs: true }, (id) => {
        const failed = Boolean(chrome.runtime.lastError) || id == null;
        if (failed && url.startsWith("blob:")) URL.revokeObjectURL(url);
        sendResponse({ ok: !failed });
        if (failed || !url.startsWith("blob:")) return;
        const done = (delta) => {
            if (delta.id !== id || !delta.state) return;
            const state = delta.state.current;
            if (state !== "complete" && state !== "interrupted") return;
            chrome.downloads.onChanged.removeListener(done);
            URL.revokeObjectURL(url);
        };
        chrome.downloads.onChanged.addListener(done);
    });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || message.type !== "yc-download") return;
    const filename = typeof message.filename === "string" && message.filename ? message.filename : "video.mp4";
    const single = mediaDownloadUrl(message.url) ? message.url : "";
    const videoUrl = mediaDownloadUrl(message.videoUrl) ? message.videoUrl : "";
    const audioUrl = mediaDownloadUrl(message.audioUrl) ? message.audioUrl : "";
    if (!single && !(videoUrl && audioUrl)) {
        sendResponse({ ok: false });
        return;
    }
    if (single) {
        saveFile(single, filename, sendResponse);
        return true;
    }
    Promise.all([fetch(videoUrl), fetch(audioUrl)])
        .then(async ([video, audio]) => {
            if (!video.ok || !audio.ok) throw new Error("red");
            const mp4 = muxMp4(
                new Uint8Array(await video.arrayBuffer()),
                new Uint8Array(await audio.arrayBuffer()),
            );
            const blob = new Blob([mp4], { type: "video/mp4" });
            saveFile(URL.createObjectURL(blob), filename, sendResponse);
        })
        .catch(() => sendResponse({ ok: false }));
    return true;
});
