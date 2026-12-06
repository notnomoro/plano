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
        headers: { "x-client-name": `Corte/${version}` },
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

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || message.type !== "yc-download") return;
    const url = typeof message.url === "string" ? message.url : "";
    const filename = typeof message.filename === "string" ? message.filename : "video.mp4";
    if (!/^https:\/\/([a-z0-9-]+\.)?googlevideo\.com\//i.test(url)) {
        sendResponse({ ok: false });
        return;
    }
    chrome.downloads.download({ url, filename, saveAs: true }, () => {
        sendResponse({ ok: !chrome.runtime.lastError });
    });
    return true;
});
