/* SpotiMover — bulk Spotify playlist tools + YouTube playlist import.
 * Runs fully in the browser. No build step, no dependencies.
 */

(function () {
    "use strict";

    /* ============================================================
       PURE HELPERS (also exported for tests in Node)
    ============================================================ */

    var NOISE_WORD = /\b(official|video|videos|audio|lyric|lyrics|visuali[sz]er|hd|4k|8k|mv|m\/v|full|remaster|remastered|clip|teaser|trailer|status|whatsapp)\b/i;

    var NOISE_PHRASE = /\b(official\s+(music\s+)?video|official\s+lyric\s+video|official\s+audio|lyric\s+video|lyrics?\s+video|music\s+video|video\s+song|audio\s+song|full\s+song|full\s+video|m\/v)\b/gi;

    var STOP_WORDS = {
        the: 1, a: 1, an: 1, and: 1, of: 1, in: 1, on: 1, to: 1, for: 1,
        with: 1, from: 1, by: 1, at: 1, is: 1, it: 1, my: 1, me: 1, i: 1,
        you: 1, your: 1, official: 1, video: 1, videos: 1, audio: 1,
        lyric: 1, lyrics: 1, visualizer: 1, visualiser: 1, hd: 1, "4k": 1,
        "8k": 1, mv: 1, full: 1, feat: 1, ft: 1, remaster: 1, remastered: 1,
        status: 1, whatsapp: 1, clip: 1, teaser: 1, trailer: 1
    };

    /** Remove common YouTube video noise from a title. */
    function cleanTitle(title) {
        var s = String(title || "");
        s = s.replace(/[\(\[\{【]([^\)\]\}】]*)[\)\]\}】]/g, function (match, inner) {
            return NOISE_WORD.test(inner) ? " " : match;
        });
        s = s.replace(NOISE_PHRASE, " ");
        s = s.replace(/\s+/g, " ").trim();
        return s || String(title || "").trim();
    }

    /** Lowercase words, keeping letters and numbers from any language. */
    function tokenize(text) {
        var words = String(text || "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
        var out = [];
        for (var i = 0; i < words.length; i++) {
            var w = words[i];
            if (!STOP_WORDS[w] && w.length < 40) out.push(w);
        }
        return out;
    }

    /** Score how well a Spotify track matches a YouTube title (0–100). */
    function scoreCandidate(sourceTitle, track) {
        if (!track) return 0;

        var srcTokens = tokenize(cleanTitle(sourceTitle));
        var nameTokens = tokenize(track.name);
        var artists = (track.artists || []).map(function (a) {
            return typeof a === "string" ? a : (a && a.name) || "";
        }).filter(Boolean);
        var artistTokens = tokenize(artists.join(" "));

        if (!srcTokens.length || !nameTokens.length) return 0;

        var srcSet = {};
        srcTokens.forEach(function (t) { srcSet[t] = 1; });

        var candSet = {};
        nameTokens.concat(artistTokens).forEach(function (t) { candSet[t] = 1; });

        var nameSet = {};
        nameTokens.forEach(function (t) { nameSet[t] = 1; });

        var covered = 0;
        Object.keys(srcSet).forEach(function (t) { if (candSet[t]) covered++; });
        var nameCovered = 0;
        Object.keys(nameSet).forEach(function (t) { if (srcSet[t]) nameCovered++; });

        var coverage = covered / Object.keys(srcSet).length;
        var precision = nameCovered / Object.keys(nameSet).length;
        var score = 100 * (0.7 * coverage + 0.3 * precision);

        var srcText = " " + srcTokens.join(" ") + " ";
        var artistHit = artists.some(function (a) {
            var norm = tokenize(a).join(" ");
            return norm.length >= 3 && srcText.indexOf(" " + norm + " ") !== -1;
        });
        if (artistHit) score += 8;

        return Math.max(0, Math.min(100, Math.round(score * 10) / 10));
    }

    function matchConfidence(score) {
        if (score >= 80) return "high";
        if (score >= 58) return "medium";
        if (score > 0) return "low";
        return "none";
    }

    /** Pick the best Spotify track for a YouTube title. */
    function bestMatch(sourceTitle, tracks) {
        var best = null;
        var list = tracks || [];
        for (var i = 0; i < list.length; i++) {
            var track = list[i];
            if (!track || !track.uri) continue;
            var score = scoreCandidate(sourceTitle, track);
            if (!best || score > best.score) best = { track: track, score: score };
        }
        return best && best.score > 0 ? best : null;
    }

    /** Get the playlist ID from a YouTube link or raw playlist ID. */
    function parseYouTubePlaylistId(input) {
        var s = String(input || "").trim();
        if (!s) return null;

        var candidate = s;
        if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate) && /(youtube\.com|youtu\.be)/i.test(candidate)) {
            candidate = "https://" + candidate;
        }

        try {
            var url = new URL(candidate);
            var list = url.searchParams.get("list");
            if (list && /^[A-Za-z0-9_-]+$/.test(list)) return list;
            if (url.hostname) return null;
        } catch (e) {
            // Not a URL. Try the list= pattern below.
        }

        var m = candidate.match(/[?&]list=([A-Za-z0-9_-]+)/);
        if (m) return m[1];

        if (/^[A-Za-z0-9_-]{10,64}$/.test(s)) return s;
        return null;
    }

    /** Read a Spotify track URI from a playlist item entry (new or old shape). */
    function extractTrackUri(entry) {
        if (!entry || typeof entry !== "object") return null;
        var item = entry.item || entry.track || null;
        if (!item || typeof item !== "object") return null;
        if (item.type && item.type !== "track") return null;
        if (typeof item.uri === "string" && item.uri.indexOf("spotify:track:") === 0) return item.uri;
        if (typeof item.id === "string" && item.id) return "spotify:track:" + item.id;
        return null;
    }

    function chunk(array, size) {
        var out = [];
        for (var i = 0; i < array.length; i += size) out.push(array.slice(i, i + size));
        return out;
    }

    function uniqueInOrder(array) {
        var seen = {};
        var out = [];
        for (var i = 0; i < array.length; i++) {
            if (!seen[array[i]]) {
                seen[array[i]] = 1;
                out.push(array[i]);
            }
        }
        return out;
    }

    var Helpers = {
        cleanTitle: cleanTitle,
        tokenize: tokenize,
        scoreCandidate: scoreCandidate,
        matchConfidence: matchConfidence,
        bestMatch: bestMatch,
        parseYouTubePlaylistId: parseYouTubePlaylistId,
        extractTrackUri: extractTrackUri,
        chunk: chunk,
        uniqueInOrder: uniqueInOrder
    };

    if (typeof module !== "undefined" && module.exports) {
        module.exports = Helpers;
        return;
    }
    if (typeof document === "undefined") return;

    /* ============================================================
       CONSTANTS AND STATE
    ============================================================ */

    var API_BASE = "https://api.spotify.com/v1";
    var ACCOUNTS = "https://accounts.spotify.com";
    var YT_BASE = "https://www.googleapis.com/youtube/v3/";
    var SCOPES = [
        "playlist-read-private",
        "playlist-read-collaborative",
        "playlist-modify-private",
        "playlist-modify-public",
        "user-library-read",
        "user-library-modify",
        "user-follow-modify"
    ].join(" ");
    var LS_AUTH = "spotimover_auth_v3";
    var LIKED_ID = "__liked__";
    var LS_CLIENT = "spotimover_client_id";
    var LS_YT = "spotimover_youtube_key";
    var PKCE_VERIFIER = "spotimover_pkce_verifier";
    var PKCE_STATE = "spotimover_pkce_state";
    var REDIRECT_URI = window.location.origin + window.location.pathname;

    var auth = null;
    var refreshPromise = null;
    var me = null;
    var playlists = [];
    var selected = {};
    var selectedCount = function () { return Object.keys(selected).length; };
    var busy = false;
    var rowSeq = 0;
    var importState = {
        rows: [],
        title: "",
        matching: false,
        cancel: false,
        creating: false
    };

    /* ============================================================
       SMALL UTILITIES
    ============================================================ */

    function $(id) {
        return document.getElementById(id);
    }

    function sleep(ms) {
        return new Promise(function (resolve) { setTimeout(resolve, ms); });
    }

    /** Create an element safely. Text always goes through textContent. */
    function h(tag, props) {
        var node = document.createElement(tag);
        props = props || {};
        Object.keys(props).forEach(function (k) {
            var v = props[k];
            if (v === null || v === undefined || v === false) return;
            if (k === "class") node.className = v;
            else if (k === "text") node.textContent = v;
            else if (k === "dataset") Object.assign(node.dataset, v);
            else if (k.indexOf("on") === 0 && typeof v === "function") node.addEventListener(k.slice(2), v);
            else if (k === "for" || k === "list") node.setAttribute(k, v);
            else if (v === true) node.setAttribute(k, "");
            else if (k in node) node[k] = v;
            else node.setAttribute(k, v);
        });
        for (var i = 2; i < arguments.length; i++) {
            appendChild(node, arguments[i]);
        }
        return node;
    }

    function appendChild(node, child) {
        if (child === null || child === undefined || child === false) return;
        if (Array.isArray(child)) {
            child.forEach(function (c) { appendChild(node, c); });
            return;
        }
        node.append(child.nodeType ? child : document.createTextNode(String(child)));
    }

    function toast(message, isError) {
        var box = $("toasts");
        if (!box) return;
        var item = h("div", { class: "toast" + (isError ? " error" : ""), text: message });
        box.append(item);
        setTimeout(function () { item.remove(); }, 5000);
    }

    function setActionStatus(message) {
        $("actionStatus").textContent = message;
    }

    function setYtStatus(message, isError) {
        var el = $("ytStatus");
        el.textContent = message;
        el.classList.toggle("error-text", !!isError);
    }

    function setYtProgress(fraction) {
        var wrap = $("ytProgressWrap");
        var bar = $("ytProgress");
        if (fraction === null || fraction === undefined) {
            wrap.classList.add("hidden");
            bar.style.width = "0%";
            return;
        }
        wrap.classList.remove("hidden");
        bar.style.width = Math.round(Math.max(0, Math.min(1, fraction)) * 100) + "%";
    }

    function loginMessage(message, isError) {
        var el = $("loginStatus");
        if (!message) {
            el.classList.add("hidden");
            el.textContent = "";
            return;
        }
        el.textContent = message;
        el.classList.toggle("error-text", !!isError);
        el.classList.remove("hidden");
    }

    /* ============================================================
       AUTH (Spotify OAuth 2.0 + PKCE)
    ============================================================ */

    function readAuth() {
        try {
            var raw = localStorage.getItem(LS_AUTH);
            if (!raw) return null;
            var data = JSON.parse(raw);
            if (!data || typeof data.accessToken !== "string") return null;
            return data;
        } catch (e) {
            return null;
        }
    }

    function saveAuth() {
        try { localStorage.setItem(LS_AUTH, JSON.stringify(auth)); } catch (e) { /* ignore */ }
    }

    function clearAuth() {
        auth = null;
        try {
            localStorage.removeItem(LS_AUTH);
            sessionStorage.removeItem(PKCE_VERIFIER);
            sessionStorage.removeItem(PKCE_STATE);
        } catch (e) { /* ignore */ }
    }

    function randomString(length) {
        var characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
        var values = new Uint8Array(length);
        crypto.getRandomValues(values);
        var result = "";
        for (var i = 0; i < length; i++) result += characters[values[i] % characters.length];
        return result;
    }

    function base64url(buffer) {
        return btoa(String.fromCharCode.apply(null, new Uint8Array(buffer)))
            .replace(/\+/g, "-")
            .replace(/\//g, "_")
            .replace(/=+$/, "");
    }

    async function login(clientIdOverride) {
        var clientId;
        if (typeof clientIdOverride === "string") {
            clientId = clientIdOverride.trim();
        } else {
            clientId = $("clientId").value.trim();
        }

        if (!clientId) {
            loginMessage("Enter your Spotify Client ID first.", true);
            return;
        }
        if (!window.crypto || !window.crypto.subtle) {
            loginMessage("This browser does not support secure login. Open the site over HTTPS.", true);
            return;
        }

        try {
            localStorage.setItem(LS_CLIENT, clientId);
            var verifier = randomString(64);
            var state = randomString(32);
            var hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
            var challenge = base64url(hash);

            sessionStorage.setItem(PKCE_VERIFIER, verifier);
            sessionStorage.setItem(PKCE_STATE, state);

            var params = new URLSearchParams({
                response_type: "code",
                client_id: clientId,
                scope: SCOPES,
                redirect_uri: REDIRECT_URI,
                state: state,
                code_challenge_method: "S256",
                code_challenge: challenge
            });

            loginMessage("Preparing Spotify login…");
            window.location.assign(ACCOUNTS + "/authorize?" + params.toString());
        } catch (error) {
            console.error(error);
            loginMessage("Login error: " + error.message, true);
        }
    }

    async function handleCallback(params) {
        var code = params.get("code");
        var returnedState = params.get("state");
        var savedState = sessionStorage.getItem(PKCE_STATE);
        var verifier = sessionStorage.getItem(PKCE_VERIFIER);
        var clientId = localStorage.getItem(LS_CLIENT);

        if (!returnedState || returnedState !== savedState) {
            throw new Error("Spotify login state does not match. Please try again.");
        }
        if (!verifier || !clientId) {
            throw new Error("Login information was lost. Please try again.");
        }

        var body = new URLSearchParams({
            client_id: clientId,
            grant_type: "authorization_code",
            code: code,
            redirect_uri: REDIRECT_URI,
            code_verifier: verifier
        });

        var response = await fetch(ACCOUNTS + "/api/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: body
        });
        var data = await response.json().catch(function () { return {}; });

        if (!response.ok) {
            throw new Error(data.error_description || data.error || "Spotify token exchange failed.");
        }

        auth = {
            accessToken: data.access_token,
            refreshToken: data.refresh_token || "",
            clientId: clientId,
            expiresAt: Date.now() + (data.expires_in || 3600) * 1000
        };
        saveAuth();
        sessionStorage.removeItem(PKCE_VERIFIER);
        sessionStorage.removeItem(PKCE_STATE);
        history.replaceState({}, document.title, REDIRECT_URI);
    }

    async function refreshAccessToken() {
        if (!auth) throw new Error("Not logged in.");
        if (!auth.refreshToken) throw new Error("Session expired. Connect Spotify again.");
        if (refreshPromise) return refreshPromise;

        refreshPromise = (async function () {
            var body = new URLSearchParams({
                grant_type: "refresh_token",
                refresh_token: auth.refreshToken,
                client_id: auth.clientId
            });
            var response = await fetch(ACCOUNTS + "/api/token", {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: body
            });
            var data = await response.json().catch(function () { return {}; });
            if (!response.ok) {
                throw new Error(data.error_description || "Spotify session expired. Please log in again.");
            }
            auth = {
                accessToken: data.access_token,
                refreshToken: data.refresh_token || auth.refreshToken,
                clientId: auth.clientId,
                expiresAt: Date.now() + (data.expires_in || 3600) * 1000
            };
            saveAuth();
        })();

        try {
            await refreshPromise;
        } finally {
            refreshPromise = null;
        }
    }

    /* ============================================================
       SPOTIFY API
    ============================================================ */

    async function spotify(endpoint, options, retried) {
        options = options || {};
        var url = endpoint.indexOf("http") === 0 ? endpoint : API_BASE + (endpoint.charAt(0) === "/" ? endpoint : "/" + endpoint);
        var attempts = 0;

        while (true) {
            var headers = { Authorization: "Bearer " + auth.accessToken };
            if (options.body) headers["Content-Type"] = "application/json";
            if (options.headers) Object.assign(headers, options.headers);

            var response = await fetch(url, {
                method: options.method || "GET",
                headers: headers,
                body: options.body
            });

            if (response.status === 401 && !retried) {
                await refreshAccessToken();
                return spotify(endpoint, options, true);
            }

            if (response.status === 429 && attempts < 5) {
                var retryAfter = Number(response.headers.get("Retry-After"));
                var waitSec = isFinite(retryAfter) && retryAfter > 0 ? retryAfter : Math.min(10, 1 + attempts);
                attempts++;
                await sleep(waitSec * 1000);
                continue;
            }

            var text = await response.text();
            var data = {};
            if (text) {
                try { data = JSON.parse(text); } catch (e) { data = {}; }
            }

            if (!response.ok) {
                var msg = (data && data.error && (data.error.message || data.error)) || data.error_description || ("Spotify request failed (" + response.status + ")");
                if (typeof msg !== "string") msg = "Spotify request failed (" + response.status + ")";
                if (response.status === 401 && retried) msg = "Spotify session expired. Please log out and log in again.";
                if (response.status === 403) {
                    msg += " Make sure the playlist is yours (or collaborative), and that your Spotify app has the needed permissions.";
                }
                var err = new Error(msg);
                err.status = response.status;
                throw err;
            }

            return data;
        }
    }

    function nextPath(nextUrl) {
        if (!nextUrl) return null;
        try {
            var u = new URL(nextUrl);
            return u.pathname.replace(/^\/v1/, "") + u.search;
        } catch (e) {
            return null;
        }
    }

    async function loadMyPlaylists() {
        var out = [];
        var url = "/me/playlists?limit=50";
        var guard = 0;
        while (url && guard < 200) {
            var data = await spotify(url);
            var items = data.items || [];
            for (var i = 0; i < items.length; i++) {
                if (items[i]) out.push(items[i]);
            }
            url = nextPath(data.next);
            guard++;
        }
        return out;
    }

    function playlistTrackCount(playlist) {
        if (!playlist) return 0;
        if (playlist.items && typeof playlist.items.total === "number") return playlist.items.total;
        if (playlist.tracks && typeof playlist.tracks.total === "number") return playlist.tracks.total;
        return 0;
    }

    async function getLikedEntries() {
        var entries = [];
        var offset = 0;
        var limit = 50;
        while (offset < 50000) {
            var data = await spotify("/me/tracks?limit=" + limit + "&offset=" + offset);
            var items = data.items || [];
            for (var i = 0; i < items.length; i++) entries.push(items[i]);
            offset += items.length;
            if (items.length < limit) break;
            if (typeof data.total === "number" && offset >= data.total) break;
        }
        return entries;
    }

    async function loadLikedCount() {
        try {
            var data = await spotify("/me/tracks?limit=1");
            return typeof data.total === "number" ? data.total : (data.items || []).length;
        } catch (error) {
            console.warn("Could not load Liked Songs:", error);
            return null;
        }
    }

    async function getPlaylistEntries(playlistId) {
        if (playlistId === LIKED_ID) return getLikedEntries();
        var entries = [];
        var offset = 0;
        var limit = 50;
        while (offset < 20000) {
            var data = await spotify("/playlists/" + encodeURIComponent(playlistId) + "/items?limit=" + limit + "&offset=" + offset);
            var items = data.items || [];
            for (var i = 0; i < items.length; i++) entries.push(items[i]);
            offset += items.length;
            if (items.length < limit) break;
            if (typeof data.total === "number" && offset >= data.total) break;
        }
        return entries;
    }

    function trackUrisFromEntries(entries) {
        var uris = [];
        for (var i = 0; i < entries.length; i++) {
            var uri = extractTrackUri(entries[i]);
            if (uri) uris.push(uri);
        }
        return uris;
    }

    async function addUris(playlistId, uris, onProgress) {
        if (playlistId === LIKED_ID) {
            var likedBatches = chunk(uris, 40);
            var likedDone = 0;
            for (var k = 0; k < likedBatches.length; k++) {
                await spotify("/me/library?uris=" + encodeURIComponent(likedBatches[k].join(",")), { method: "PUT" });
                likedDone += likedBatches[k].length;
                if (onProgress) onProgress(likedDone, uris.length);
            }
            return;
        }
        var batches = chunk(uris, 100);
        var done = 0;
        for (var i = 0; i < batches.length; i++) {
            await spotify("/playlists/" + encodeURIComponent(playlistId) + "/items", {
                method: "POST",
                body: JSON.stringify({ uris: batches[i] })
            });
            done += batches[i].length;
            if (onProgress) onProgress(done, uris.length);
        }
    }

    async function removeUris(playlistId, uris, onProgress) {
        if (playlistId === LIKED_ID) {
            var likedBatches = chunk(uris, 40);
            var likedDone = 0;
            for (var k = 0; k < likedBatches.length; k++) {
                await spotify("/me/library?uris=" + encodeURIComponent(likedBatches[k].join(",")), { method: "DELETE" });
                likedDone += likedBatches[k].length;
                if (onProgress) onProgress(likedDone, uris.length);
            }
            return;
        }
        var batches = chunk(uris, 100);
        var done = 0;
        for (var i = 0; i < batches.length; i++) {
            await spotify("/playlists/" + encodeURIComponent(playlistId) + "/items", {
                method: "DELETE",
                body: JSON.stringify({
                    items: batches[i].map(function (uri) { return { uri: uri }; })
                })
            });
            done += batches[i].length;
            if (onProgress) onProgress(done, uris.length);
        }
    }

    function createPlaylist(name, isPublic) {
        return spotify("/me/playlists", {
            method: "POST",
            body: JSON.stringify({ name: name, description: "", "public": !!isPublic })
        });
    }

    async function searchTracks(query) {
        var data = await spotify("/search?type=track&limit=10&q=" + encodeURIComponent(String(query).slice(0, 150)));
        var items = (data.tracks && data.tracks.items) || [];
        return items.filter(function (t) { return t && t.uri; });
    }

    function toMatch(track, score) {
        var images = (track.album && track.album.images) || [];
        return {
            uri: track.uri,
            name: track.name || "Unknown title",
            artists: (track.artists || []).map(function (a) { return a.name; }).filter(Boolean).join(", ") || "Unknown artist",
            album: (track.album && track.album.name) || "",
            image: images.length ? images[images.length - 1].url : "",
            url: (track.external_urls && track.external_urls.spotify) || "",
            score: score,
            confidence: matchConfidence(score)
        };
    }

    /* ============================================================
       SCREENS AND TABS
    ============================================================ */

    function showLogin() {
        $("loginScreen").classList.remove("hidden");
        $("appScreen").classList.add("hidden");
        $("userArea").classList.add("hidden");
    }

    function showApp() {
        $("loginScreen").classList.add("hidden");
        $("appScreen").classList.remove("hidden");
        $("userArea").classList.remove("hidden");
        $("userName").textContent = (me && (me.display_name || me.id)) || "Spotify user";
    }

    function switchTab(name) {
        var tabs = document.querySelectorAll(".tab");
        tabs.forEach(function (btn) {
            btn.classList.toggle("active", btn.dataset.tab === name);
        });
        $("tab-playlists").classList.toggle("hidden", name !== "playlists");
        $("tab-import").classList.toggle("hidden", name !== "import");
    }

    function logout() {
        clearAuth();
        me = null;
        playlists = [];
        selected = {};
        busy = false;
        importState = { rows: [], title: "", matching: false, cancel: false, creating: false };
        $("importRows").textContent = "";
        $("importResultsCard").classList.add("hidden");
        $("ytUrlInput").value = "";
        setYtProgress(null);
        setYtStatus("Paste your API key and a YouTube playlist link to begin.");
        showLogin();
        loginMessage("You are logged out. Connect Spotify to continue.");
    }

    /* ============================================================
       PLAYLIST LIST RENDERING
    ============================================================ */

    function renderPlaylists() {
        var listEl = $("playlistList");
        listEl.textContent = "";

        var query = $("playlistSearch").value.trim().toLowerCase();
        var list = playlists.filter(function (p) {
            return !query || String(p.name || "").toLowerCase().indexOf(query) !== -1;
        });

        if (!list.length) {
            listEl.append(h("div", { class: "muted", text: playlists.length ? "No playlists match your search." : "You have no playlists yet. Create one with “+ New playlist” or import from YouTube." }));
            return;
        }

        list.forEach(function (p) {
            var owned = !!(me && p.owner && p.owner.id === me.id);
            var count = playlistTrackCount(p);
            var meta = [count + (count === 1 ? " song" : " songs")];
            if (p.liked) {
                meta.push("Spotify library");
            } else {
                if (p.owner && !owned) meta.push("by " + (p.owner.display_name || p.owner.id));
                if (p.collaborative) meta.push("Collaborative");
                if (typeof p.public === "boolean") meta.push(p.public ? "Public" : "Private");
            }

            var images = p.images || [];
            var cover = p.liked
                ? h("div", { class: "pl-cover pl-cover-placeholder pl-cover-liked", text: "♥" })
                : (images.length
                    ? h("img", { class: "pl-cover", src: images[images.length - 1].url, alt: "", loading: "lazy" })
                    : h("div", { class: "pl-cover pl-cover-placeholder", text: "♪" }));

            var checkbox = h("input", {
                type: "checkbox",
                checked: !!selected[p.id],
                onchange: function (e) {
                    if (e.target.checked) selected[p.id] = true;
                    else delete selected[p.id];
                    updateActionButtons();
                }
            });

            var row = h("label", { class: "pl-row" },
                checkbox,
                cover,
                h("div", { class: "pl-info" },
                    h("div", { class: "pl-name", text: p.name || "(untitled)" }),
                    h("div", { class: "pl-meta", text: meta.join(" · ") })
                ),
                h("div", { class: "pl-badges" },
                    p.liked
                        ? h("span", { class: "badge badge-liked", text: "♥ Liked" })
                        : (owned
                            ? h("span", { class: "badge badge-owner", text: "Owner" })
                            : h("span", { class: "badge badge-followed", text: "Followed" })),
                    p.collaborative ? h("span", { class: "badge badge-manual", text: "Collab" }) : null
                )
            );

            listEl.append(row);
        });
    }

    function optionLabel(p) {
        return (p.liked ? "♥ " : "") + (p.name || "(untitled)") + " (" + playlistTrackCount(p) + ")" + (p.liked ? " · Spotify" : "");
    }

    function fillPlaylistSelect(select, includeNew) {
        if (!select) return;
        var previous = select.value;
        select.textContent = "";
        if (includeNew) select.append(h("option", { value: "__new__", text: "Create a new Spotify playlist" }));
        if (!playlists.length) {
            if (!includeNew) select.append(h("option", { value: "", text: "No playlists" }));
            return;
        }
        playlists.forEach(function (p) {
            select.append(h("option", { value: p.id, text: optionLabel(p) }));
        });
        var keep = previous && ((includeNew && previous === "__new__") || playlists.some(function (p) { return p.id === previous; }));
        if (keep) select.value = previous;
        else if (includeNew) select.value = "__new__";
    }

    function renderDestinationOptions() {
        fillPlaylistSelect($("destinationSelect"), false);
        fillPlaylistSelect($("importDestination"), true);
        updateImportDestinationUI();
    }

    function updateActionButtons() {
        var sel = Object.keys(selected);
        var single = sel.length === 1 ? playlists.find(function (p) { return p.id === sel[0]; }) : null;
        var destVal = $("destinationSelect").value;
        var owned = !!(single && me && single.owner && single.owner.id === me.id);
        var editable = !!(single && (owned || single.collaborative));

        $("selectionCount").textContent = sel.length + " selected";
        $("newPlaylistBtn").disabled = busy;
        $("refreshBtn").disabled = busy;
        $("mergeBtn").disabled = busy || sel.length < 1;
        $("copyBtn").disabled = busy || sel.length < 1 || !destVal || !!selected[destVal];
        $("moveBtn").disabled = busy || sel.length !== 1 || !destVal || destVal === sel[0];
        $("renameBtn").disabled = busy || !owned;
        $("dedupeBtn").disabled = busy || !editable;
        var removable = sel.filter(function (id) { return id !== LIKED_ID; });
        $("deleteBtn").disabled = busy || removable.length < 1;

        $("mergeBtn").title = "Select one or more playlists.";
        $("copyBtn").title = "Select one or more playlists and choose a destination playlist that is not selected.";
        $("moveBtn").title = "Select exactly one playlist and choose a different destination playlist.";
        $("renameBtn").title = single && single.liked ? "Liked Songs cannot be renamed." : (single && !owned ? "Only the playlist owner can rename it." : "Select exactly one playlist you own.");
        $("dedupeBtn").title = single && single.liked ? "Liked Songs cannot have duplicate songs." : (single && !editable ? "You need edit access to this playlist." : "Select exactly one playlist.");
    }

    async function refreshPlaylists() {
        var loaded = await Promise.all([loadMyPlaylists(), loadLikedCount()]);
        playlists = loaded[0].slice();
        if (loaded[1] !== null) {
            playlists.unshift({
                id: LIKED_ID,
                name: "Liked Songs",
                liked: true,
                owner: { id: "spotify", display_name: "Spotify" },
                "public": false,
                collaborative: false,
                images: [],
                items: { total: loaded[1] }
            });
        }
        Object.keys(selected).forEach(function (id) {
            if (!playlists.some(function (p) { return p.id === id; })) delete selected[id];
        });
        renderDestinationOptions();
        renderPlaylists();
        updateActionButtons();
    }

    async function runAction(label, fn) {
        if (busy) return;
        busy = true;
        setActionStatus(label);
        updateActionButtons();
        try {
            await fn();
        } catch (error) {
            console.error(error);
            setActionStatus("Error: " + error.message);
            toast(error.message, true);
        } finally {
            busy = false;
            updateActionButtons();
        }
    }

    function playlistName(id) {
        var p = playlists.find(function (x) { return x.id === id; });
        return (p && p.name) || "playlist";
    }

    function songLabel(n) {
        return n + (n === 1 ? " song" : " songs");
    }

    /* ============================================================
       BULK ACTIONS
    ============================================================ */

    function actionNewPlaylist() {
        return runAction("Creating playlist…", async function () {
            var name = prompt("Name for the new playlist:");
            if (name === null) { setActionStatus("Cancelled."); return; }
            var clean = name.trim();
            if (!clean) { setActionStatus("Playlist name is empty."); return; }

            await createPlaylist(clean, $("newPublic").checked);
            await refreshPlaylists();
            setActionStatus('Created playlist "' + clean + '".');
        });
    }

    function actionMerge() {
        return runAction("Preparing…", async function () {
            var srcIds = Object.keys(selected);
            if (!srcIds.length) return;

            var name = prompt("Name for the new playlist:", "Merged playlist");
            if (name === null) { setActionStatus("Cancelled."); return; }
            var clean = name.trim() || "Merged playlist";

            var skip = $("skipDuplicates").checked;
            var seen = {};
            var all = [];
            var skipped = 0;

            for (var i = 0; i < srcIds.length; i++) {
                setActionStatus("Reading " + playlistName(srcIds[i]) + " (" + (i + 1) + " / " + srcIds.length + ")…");
                var uris = trackUrisFromEntries(await getPlaylistEntries(srcIds[i]));
                for (var j = 0; j < uris.length; j++) {
                    var u = uris[j];
                    if (skip) {
                        if (seen[u]) { skipped++; continue; }
                        seen[u] = 1;
                    }
                    all.push(u);
                }
            }

            if (!all.length) {
                setActionStatus("No songs found in the selected playlists.");
                return;
            }

            setActionStatus('Creating playlist "' + clean + '"…');
            var created = await createPlaylist(clean, $("newPublic").checked);
            await addUris(created.id, all, function (done, total) {
                setActionStatus("Adding songs: " + done + " / " + total);
            });

            await refreshPlaylists();
            setActionStatus('Created "' + clean + '" with ' + songLabel(all.length) + (skipped ? " (skipped " + skipped + " duplicates)" : "") + ".");
        });
    }

    function actionCopyToDestination() {
        return runAction("Preparing…", async function () {
            var srcIds = Object.keys(selected);
            var destId = $("destinationSelect").value;
            if (!srcIds.length) return;
            if (!destId) { setActionStatus("Choose a destination playlist first."); return; }
            if (selected[destId]) { setActionStatus("The destination cannot be one of the source playlists."); return; }

            var destName = playlistName(destId);
            var skip = $("skipDuplicates").checked;
            var seen = {};
            if (skip) {
                setActionStatus("Reading the destination playlist…");
                var destUris = trackUrisFromEntries(await getPlaylistEntries(destId));
                destUris.forEach(function (u) { seen[u] = 1; });
            }

            var toAdd = [];
            var skipped = 0;
            for (var i = 0; i < srcIds.length; i++) {
                setActionStatus("Reading " + playlistName(srcIds[i]) + " (" + (i + 1) + " / " + srcIds.length + ")…");
                var uris = trackUrisFromEntries(await getPlaylistEntries(srcIds[i]));
                for (var j = 0; j < uris.length; j++) {
                    var u = uris[j];
                    if (skip && seen[u]) { skipped++; continue; }
                    seen[u] = 1;
                    toAdd.push(u);
                }
            }

            if (!toAdd.length) {
                setActionStatus(skipped
                    ? "Nothing to copy: all songs are already in the destination (skipped " + skipped + ")."
                    : "No songs found in the selected playlists.");
                return;
            }

            await addUris(destId, toAdd, function (done, total) {
                setActionStatus("Adding songs: " + done + " / " + total);
            });

            await refreshPlaylists();
            setActionStatus("Copied " + songLabel(toAdd.length) + ' into "' + destName + '"' + (skipped ? " (skipped " + skipped + " duplicates)" : "") + ".");
        });
    }

    function actionMove() {
        return runAction("Preparing…", async function () {
            var srcIds = Object.keys(selected);
            if (srcIds.length !== 1) return;
            var srcId = srcIds[0];
            var destId = $("destinationSelect").value;
            if (!destId) { setActionStatus("Choose a destination playlist first."); return; }
            if (destId === srcId) { setActionStatus("Choose a destination playlist that is different from the source."); return; }

            var srcName = playlistName(srcId);
            var destName = playlistName(destId);
            var destPhrase = destId === LIKED_ID ? "saved to your Spotify Liked Songs" : 'added to "' + destName + '"';
            var srcPhrase = srcId === LIKED_ID ? "removed from your Spotify Liked Songs" : 'removed from "' + srcName + '"';
            if (!confirm('Move all songs from "' + srcName + '" to "' + destName + '"?\n\nSongs are ' + destPhrase + ', then ' + srcPhrase + '.')) {
                setActionStatus("Cancelled.");
                return;
            }

            setActionStatus('Reading "' + srcName + '"…');
            var uris = trackUrisFromEntries(await getPlaylistEntries(srcId));
            if (!uris.length) { setActionStatus('No songs found in "' + srcName + '".'); return; }

            var skip = $("skipDuplicates").checked;
            var toAdd = uris;
            var skipped = 0;

            if (skip) {
                setActionStatus("Reading the destination playlist…");
                var planned = {};
                trackUrisFromEntries(await getPlaylistEntries(destId)).forEach(function (u) { planned[u] = 1; });
                toAdd = [];
                uniqueInOrder(uris).forEach(function (u) {
                    if (planned[u]) skipped++;
                    else { planned[u] = 1; toAdd.push(u); }
                });
            }

            if (toAdd.length) {
                await addUris(destId, toAdd, function (done, total) {
                    setActionStatus("Adding songs: " + done + " / " + total);
                });
            }

            setActionStatus('Removing songs from "' + srcName + '"…');
            await removeUris(srcId, uniqueInOrder(uris), function (done, total) {
                setActionStatus("Removing songs: " + done + " / " + total);
            });

            await refreshPlaylists();
            setActionStatus("Moved " + songLabel(uris.length) + ' from "' + srcName + '" to "' + destName + '"' + (skipped ? " (" + skipped + " were already in the destination)" : "") + ".");
        });
    }

    function actionRename() {
        return runAction("Renaming…", async function () {
            var srcIds = Object.keys(selected);
            if (srcIds.length !== 1) return;
            var p = playlists.find(function (x) { return x.id === srcIds[0]; });
            if (!p) return;

            var name = prompt("New name for the playlist:", p.name || "");
            if (name === null) { setActionStatus("Cancelled."); return; }
            var clean = name.trim();
            if (!clean) { setActionStatus("Playlist name is empty."); return; }

            await spotify("/playlists/" + encodeURIComponent(p.id), {
                method: "PUT",
                body: JSON.stringify({ name: clean })
            });
            await refreshPlaylists();
            setActionStatus('Renamed the playlist to "' + clean + '".');
        });
    }

    function actionDedupe() {
        return runAction("Checking for duplicates…", async function () {
            var srcIds = Object.keys(selected);
            if (srcIds.length !== 1) return;
            var p = playlists.find(function (x) { return x.id === srcIds[0]; });
            if (!p) return;

            setActionStatus('Reading "' + p.name + '"…');
            var entries = await getPlaylistEntries(p.id);
            var uris = trackUrisFromEntries(entries);
            if (!uris.length) { setActionStatus('No songs found in "' + p.name + '".'); return; }

            var counts = {};
            uris.forEach(function (u) { counts[u] = (counts[u] || 0) + 1; });
            var dupUris = Object.keys(counts).filter(function (u) { return counts[u] > 1; });
            if (!dupUris.length) {
                setActionStatus('No duplicate songs found in "' + p.name + '".');
                return;
            }

            var duplicateCount = uris.length - Object.keys(counts).length;
            if (!confirm('Found ' + duplicateCount + ' duplicate song(s) in "' + p.name + '". Remove them?')) {
                setActionStatus("Cancelled.");
                return;
            }

            var deduped = uniqueInOrder(uris);
            var allTracks = entries.length === uris.length;

            if (allTracks && deduped.length <= 100) {
                // Exact order kept: replace the whole playlist in one request.
                await spotify("/playlists/" + encodeURIComponent(p.id) + "/items", {
                    method: "PUT",
                    body: JSON.stringify({ uris: deduped })
                });
                setActionStatus("Removed " + duplicateCount + ' duplicate song(s) from "' + p.name + '".');
            } else {
                // Remove every copy of the repeated songs, then add one copy back at the end.
                await removeUris(p.id, dupUris, function (done, total) {
                    setActionStatus("Removing duplicates: " + done + " / " + total);
                });
                await addUris(p.id, dupUris, function (done, total) {
                    setActionStatus("Adding kept copies back: " + done + " / " + total);
                });
                setActionStatus("Removed " + duplicateCount + ' duplicate song(s) from "' + p.name + '". The kept copies of repeated songs are now at the end of the playlist.');
            }

            await refreshPlaylists();
        });
    }

    function actionRemoveFromLibrary() {
        return runAction("Removing from library…", async function () {
            var ids = Object.keys(selected).filter(function (id) { return id !== LIKED_ID; });
            if (!ids.length) { setActionStatus("Liked Songs cannot be removed from your library."); return; }
            var names = ids.map(function (id) { return playlistName(id); });
            var preview = names.slice(0, 10).join("\n") + (names.length > 10 ? "\n…and " + (names.length - 10) + " more" : "");
            if (!confirm("Remove " + ids.length + " playlist(s) from your Spotify library?\n\n" + preview + "\n\nOwned playlists are removed from your library. Other users keep their own copies. You can recover removed playlists from your Spotify account page.")) {
                setActionStatus("Cancelled.");
                return;
            }

            var uris = ids.map(function (id) { return "spotify:playlist:" + id; });
            var batches = chunk(uris, 40);
            for (var i = 0; i < batches.length; i++) {
                await spotify("/me/library?uris=" + encodeURIComponent(batches[i].join(",")), { method: "DELETE" });
            }

            await refreshPlaylists();
            setActionStatus("Removed " + ids.length + " playlist(s) from your library.");
        });
    }

    function refreshButtonAction() {
        return runAction("Refreshing playlists…", async function () {
            await refreshPlaylists();
            setActionStatus("Loaded " + playlists.length + " playlists.");
        });
    }

    /* ============================================================
       YOUTUBE IMPORT
    ============================================================ */

    async function ytFetch(path, params) {
        var url = new URL(YT_BASE + path);
        Object.keys(params || {}).forEach(function (k) {
            if (params[k] !== undefined && params[k] !== null && params[k] !== "") url.searchParams.set(k, params[k]);
        });
        url.searchParams.set("key", $("youtubeKey").value.trim());

        var response;
        try {
            response = await fetch(url.toString());
        } catch (e) {
            throw new Error("Could not reach the YouTube API. Check your internet connection, and make sure the API key allows requests from this website.");
        }

        var data = {};
        try { data = await response.json(); } catch (e) { data = {}; }

        if (!response.ok) {
            var reason = (data.error && data.error.errors && data.error.errors[0] && data.error.errors[0].reason) || "";
            var msg = (data.error && data.error.message) || "YouTube request failed.";
            if (reason === "keyInvalid" || reason === "badRequest") msg = "The YouTube API key is not valid. Check the key in Google Cloud Console.";
            if (reason === "quotaExceeded" || reason === "dailyLimitExceeded") msg = "The YouTube API daily quota is used up. Try again tomorrow.";
            if (reason === "playlistNotFound") msg = "YouTube playlist not found. Make sure it is public or unlisted.";
            if (reason === "ipRefererBlocked" || reason === "forbidden") msg = "This YouTube API key blocks this website. Add this site to the key's website restrictions in Google Cloud Console.";
            if (reason === "accessNotConfigured") msg = "Enable the YouTube Data API v3 for your Google Cloud project first.";
            throw new Error(msg);
        }
        return data;
    }

    function updateImportSummary() {
        var rows = importState.rows;
        var total = rows.length;
        var matched = rows.filter(function (r) { return !!r.match; }).length;
        var ready = rows.filter(function (r) { return r.include && r.match; }).length;
        $("importSummary").textContent = total
            ? matched + " of " + total + " matched · " + ready + " selected for import"
            : "";

        var canCreate = !importState.matching && !importState.creating && rows.some(function (r) { return r.include && r.match; });
        $("createImportBtn").disabled = !canCreate;
        $("loadYtBtn").disabled = importState.matching || importState.creating;
        var stopBtn = $("stopMatchBtn");
        stopBtn.classList.toggle("hidden", !(importState.matching && !importState.cancel));
        stopBtn.textContent = importState.cancel ? "Stopping…" : "Stop matching";
        updateImportDestinationUI();
    }

    function updateImportDestinationUI() {
        var sel = $("importDestination");
        if (!sel) return;
        var value = sel.value;
        var label = $("importPublicLabel");
        if (label) label.classList.toggle("hidden", value !== "__new__");
        var btn = $("createImportBtn");
        if (btn) {
            btn.textContent = value === "__new__"
                ? "Create Spotify playlist"
                : (value === LIKED_ID ? "Save to Spotify Liked Songs" : "Add to selected Spotify playlist");
        }
    }

    function renderImport() {
        var rowsEl = $("importRows");
        rowsEl.textContent = "";
        var card = $("importResultsCard");

        if (!importState.rows.length) {
            card.classList.add("hidden");
            updateImportSummary();
            return;
        }

        card.classList.remove("hidden");
        $("importTitle").textContent = "Matches for “" + (importState.title || "YouTube playlist") + "”";
        importState.rows.forEach(function (row) {
            rowsEl.append(buildRow(row));
        });
        updateImportSummary();
    }

    function rerenderRow(row) {
        var container = $("importRows");
        var selector = '[data-row-id="' + row.id + '"]';
        var old = container.querySelector(selector);
        if (!old) return;
        var fresh = buildRow(row);
        old.replaceWith(fresh);
        if (row.focusEdit) {
            row.focusEdit = false;
            var input = fresh.querySelector(".edit-input");
            if (input) input.focus();
        }
    }

    function chooseManual(row, track) {
        var score = scoreCandidate(row.ytTitle, track);
        row.match = toMatch(track, score);
        row.match.confidence = "manual";
        row.status = "matched";
        row.include = true;
        row.userPicked = true;
        row.editing = false;
        row.manualResults = null;
        row.manualError = "";
        rerenderRow(row);
        updateImportSummary();
    }

    async function runManualSearch(row) {
        var query = String(row.query || "").trim() || cleanTitle(row.ytTitle);
        row.query = query;
        row.manualSearching = true;
        row.manualError = "";
        row.manualResults = null;
        rerenderRow(row);
        try {
            row.manualResults = await searchTracks(query);
        } catch (error) {
            console.error(error);
            row.manualError = error.message;
        }
        row.manualSearching = false;
        rerenderRow(row);
    }

    function buildRow(row) {
        var right = [];

        if (row.editing) {
            var input = h("input", {
                class: "edit-input",
                type: "text",
                placeholder: "Search Spotify for a song…",
                value: row.query || "",
                spellcheck: "false",
                onkeydown: function (e) {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        row.query = input.value;
                        runManualSearch(row);
                    }
                }
            });

            var edit = h("div", { class: "yt-edit" },
                h("div", { class: "yt-edit-bar" },
                    input,
                    h("button", {
                        class: "small",
                        type: "button",
                        onclick: function () { row.query = input.value; runManualSearch(row); }
                    }, "Search"),
                    h("button", {
                        class: "small ghost",
                        type: "button",
                        onclick: function () {
                            row.editing = false;
                            row.manualResults = null;
                            row.manualError = "";
                            rerenderRow(row);
                        }
                    }, "Close")
                )
            );

            if (row.manualSearching) {
                edit.append(h("div", { class: "muted small-text", text: "Searching Spotify…" }));
                edit.append(h("div", { class: "yt-results" }));
            } else if (row.manualError) {
                edit.append(h("div", { class: "error-text small-text", text: row.manualError }));
            } else if (Array.isArray(row.manualResults)) {
                if (!row.manualResults.length) {
                    edit.append(h("div", { class: "muted small-text", text: "No Spotify songs found. Try another search." }));
                } else {
                    var resultList = h("div", { class: "yt-results" });
                    row.manualResults.forEach(function (track) {
                        var artists = (track.artists || []).map(function (a) { return a.name; }).join(", ");
                        var meta = artists + (track.album && track.album.name ? " · " + track.album.name : "");
                        resultList.append(h("button", {
                            class: "result-btn",
                            type: "button",
                            onclick: function () { chooseManual(row, track); }
                        },
                            h("span", { class: "result-name", text: track.name }),
                            h("span", { class: "result-meta", text: meta })
                        ));
                    });
                    edit.append(resultList);
                }
            }
            right.push(edit);
        }

        if (row.match) {
            var badge = h("span", {
                class: "badge badge-" + row.match.confidence,
                text: row.match.confidence === "manual" ? "picked" : row.match.confidence + " match"
            });
            var cover = row.match.image
                ? h("img", { class: "cover-sm", src: row.match.image, alt: "", loading: "lazy" })
                : h("div", { class: "cover-sm cover-placeholder", text: "♪" });
            right.push(h("div", { class: "match" },
                h("div", { class: "match-main" },
                    cover,
                    h("div", { class: "match-info" },
                        h("div", { class: "match-name", text: row.match.name }),
                        h("div", { class: "match-artists", text: row.match.artists + (row.match.album ? " · " + row.match.album : "") })
                    )
                ),
                badge
            ));
        } else if (row.status === "matching") {
            right.push(h("div", { class: "muted small-text", text: "Matching on Spotify…" }));
        } else if (row.status === "pending") {
            right.push(h("div", { class: "muted small-text", text: "Waiting…" }));
        } else if (row.status === "error") {
            right.push(h("div", { class: "error-text small-text", text: "Error: " + (row.error || "unknown error") }));
        } else if (row.status === "nomatch") {
            right.push(h("div", { class: "warn-text small-text", text: "No match found" }));
        }

        var includeCb = h("input", {
            type: "checkbox",
            checked: !!(row.include && row.match),
            disabled: !row.match,
            onchange: function (e) {
                row.include = e.target.checked;
                updateImportSummary();
            }
        });

        right.push(h("button", {
            class: "small ghost",
            type: "button",
            onclick: function () {
                row.editing = !row.editing;
                row.focusEdit = row.editing;
                if (row.editing && !row.query) row.query = cleanTitle(row.ytTitle);
                rerenderRow(row);
            }
        }, row.editing ? "Hide search" : "Change"));

        var source = h("div", { class: "yt-source" },
            h("div", { class: "yt-title", text: row.ytTitle || "(no title)" }),
            h("div", { class: "yt-channel" },
                (row.channel || "YouTube") + " · ",
                h("a", {
                    href: "https://www.youtube.com/watch?v=" + encodeURIComponent(row.videoId),
                    target: "_blank",
                    rel: "noopener noreferrer"
                }, "Watch")
            )
        );

        return h("div", {
            class: "yt-row" + (row.match ? "" : " no-match"),
            dataset: { rowId: row.id }
        },
            h("label", { class: "yt-check" }, includeCb),
            source,
            h("div", { class: "yt-arrow", text: "→" }),
            h("div", { class: "yt-right" }, right)
        );
    }

    async function matchAll() {
        var rows = importState.rows;
        var total = rows.length;
        var done = 0;

        importState.matching = true;
        importState.cancel = false;
        updateImportSummary();
        setYtProgress(0);

        for (var i = 0; i < rows.length; i++) {
            var row = rows[i];

            if (importState.cancel) break;
            if (row.match || row.status === "matched") { done++; continue; }

            row.status = "matching";
            rerenderRow(row);

            try {
                var tracks = await searchTracks(cleanTitle(row.ytTitle));
                row.results = tracks;
                if (!row.userPicked) {
                    var best = bestMatch(row.ytTitle, tracks);
                    if (best) {
                        row.match = toMatch(best.track, best.score);
                        row.status = "matched";
                        row.include = true;
                    } else {
                        row.status = "nomatch";
                    }
                }
            } catch (error) {
                console.error(error);
                if (!row.userPicked) {
                    row.status = "error";
                    row.error = error.message;
                }
            }

            done++;
            rerenderRow(row);
            setYtProgress(done / total);
            setYtStatus("Matching songs on Spotify: " + done + " / " + total + (importState.cancel ? " (stopped)" : ""));
            updateImportSummary();

            if (!importState.cancel) await sleep(120);
        }

        importState.matching = false;
        var matchedCount = rows.filter(function (r) { return !!r.match; }).length;
        setYtProgress(matchedCount / Math.max(1, total));
        setYtStatus((importState.cancel ? "Matching stopped. " : "Ready. ") + matchedCount + " of " + total + " videos matched to Spotify songs. Review the list, then create the playlist.");
        updateImportSummary();
    }

    async function loadYoutubePlaylist() {
        if (importState.matching || importState.creating) return;

        var key = $("youtubeKey").value.trim();
        var input = $("ytUrlInput").value.trim();
        var playlistId = parseYouTubePlaylistId(input);

        if (!key) { setYtStatus("Paste your YouTube Data API key first.", true); return; }
        if (!playlistId) {
            setYtStatus('That does not look like a YouTube playlist link or ID. Paste a link that contains "list=" (or the playlist ID).', true);
            return;
        }

        try { localStorage.setItem(LS_YT, key); } catch (e) { /* ignore */ }

        importState.rows = [];
        importState.title = "";
        rowSeq = 0;
        renderImport();
        setYtProgress(null);
        setYtStatus("Loading YouTube playlist…");

        try {
            var info = await ytFetch("playlists", { part: "snippet", id: playlistId });
            if (!info.items || !info.items.length) {
                throw new Error("YouTube playlist not found. Make sure it is public or unlisted.");
            }

            var title = (info.items[0].snippet && info.items[0].snippet.title) || "YouTube playlist";
            var videos = [];
            var pageToken = "";
            var guard = 0;

            do {
                var params = {
                    part: "snippet,contentDetails",
                    playlistId: playlistId,
                    maxResults: "50"
                };
                if (pageToken) params.pageToken = pageToken;

                var data = await ytFetch("playlistItems", params);
                var items = data.items || [];

                for (var i = 0; i < items.length; i++) {
                    var entry = items[i];
                    var snippet = entry.snippet || {};
                    var t = snippet.title || "";
                    var videoId = (entry.contentDetails && entry.contentDetails.videoId) ||
                        (snippet.resourceId && snippet.resourceId.videoId) || "";
                    if (!videoId) continue;
                    if (/^(private video|deleted video)$/i.test(t.trim())) continue;

                    rowSeq++;
                    videos.push({
                        id: "r" + rowSeq,
                        videoId: videoId,
                        ytTitle: t,
                        channel: snippet.videoOwnerChannelTitle || snippet.channelTitle || "",
                        match: null,
                        results: null,
                        query: "",
                        status: "pending",
                        error: "",
                        include: false,
                        editing: false,
                        manualResults: null,
                        manualSearching: false,
                        manualError: "",
                        userPicked: false,
                        focusEdit: false
                    });
                }

                pageToken = data.nextPageToken || "";
                guard++;
            } while (pageToken && guard < 100);

            importState.title = title;
            importState.rows = videos;
            renderImport();

            if (!videos.length) {
                setYtStatus('The YouTube playlist "' + title + '" has no playable videos.', false);
                return;
            }

            setYtStatus('Loaded "' + title + '" with ' + videos.length + " videos. Matching songs on Spotify…");
            await matchAll();
        } catch (error) {
            console.error(error);
            setYtStatus("Error: " + (error && error.message ? error.message : "Could not load the YouTube playlist."), true);
        }
    }

    async function createPlaylistFromImport() {
        if (importState.matching) { setYtStatus("Wait for matching to finish, or press Stop matching.", true); return; }
        if (importState.creating) return;

        var picked = importState.rows.filter(function (r) { return r.include && r.match && r.match.uri; });
        var originalUnique = uniqueInOrder(picked.map(function (r) { return r.match.uri; }));
        var uris = originalUnique.slice();
        if (!uris.length) { setYtStatus("No songs are selected for import. Match some songs first.", true); return; }

        var destSelect = $("importDestination");
        var destValue = (destSelect && destSelect.value) || "__new__";
        var intoNew = destValue === "__new__";
        var targetId = destValue;
        var targetLabel = "";

        if (intoNew) {
            var defaultName = (importState.title || "YouTube import").slice(0, 100);
            var name = prompt("Name for the new Spotify playlist:", defaultName);
            if (name === null) { setYtStatus("Cancelled."); return; }
            targetLabel = name.trim() || defaultName;
        } else if (destValue === LIKED_ID) {
            targetLabel = "your Spotify Liked Songs";
        } else {
            targetLabel = '"' + playlistName(destValue) + '" (Spotify)';
        }

        importState.creating = true;
        updateImportSummary();
        setYtProgress(0);

        try {
            var alreadyThere = 0;
            if (!intoNew) {
                setYtStatus("Reading the destination in Spotify…");
                var existing = {};
                trackUrisFromEntries(await getPlaylistEntries(targetId)).forEach(function (u) { existing[u] = 1; });
                uris = uris.filter(function (u) {
                    if (existing[u]) { alreadyThere++; return false; }
                    return true;
                });
                if (!uris.length) {
                    setYtStatus("All selected songs are already in " + targetLabel + ". Nothing to add.");
                    importState.creating = false;
                    updateImportSummary();
                    return;
                }
            }

            if (intoNew) {
                setYtStatus('Creating Spotify playlist "' + targetLabel + '"…');
                var created = await createPlaylist(targetLabel, $("importPublic").checked);
                targetId = created.id;
            } else {
                setYtStatus("Adding songs from YouTube to " + targetLabel + "…");
            }

            await addUris(targetId, uris, function (done, total) {
                setYtProgress(done / total);
                setYtStatus("Adding songs: " + done + " / " + total);
            });

            var notes = [];
            var skippedPicks = picked.length - originalUnique.length;
            if (skippedPicks) notes.push(skippedPicks + " duplicate picks skipped");
            if (alreadyThere) notes.push(alreadyThere + " already in the destination");

            setYtStatus("Imported " + songLabel(uris.length) + " from YouTube into " + targetLabel + (notes.length ? " (" + notes.join(", ") + ")" : "") + ".");
            setYtProgress(1);

            try {
                await refreshPlaylists();
            } catch (e) {
                console.error(e);
            }
        } catch (error) {
            console.error(error);
            setYtStatus("Error: " + error.message, true);
        }

        importState.creating = false;
        updateImportSummary();
    }

    /* ============================================================
       STARTUP AND EVENTS
    ============================================================ */

    function wireEvents() {
        $("connectButton").addEventListener("click", function () { login(); });
        $("clientId").addEventListener("keydown", function (e) {
            if (e.key === "Enter") login();
        });
        $("logoutBtn").addEventListener("click", logout);

        document.querySelectorAll(".tab").forEach(function (btn) {
            btn.addEventListener("click", function () { switchTab(btn.dataset.tab); });
        });

        $("refreshBtn").addEventListener("click", refreshButtonAction);
        $("playlistSearch").addEventListener("input", renderPlaylists);
        $("destinationSelect").addEventListener("change", updateActionButtons);
        $("newPlaylistBtn").addEventListener("click", actionNewPlaylist);
        $("mergeBtn").addEventListener("click", actionMerge);
        $("copyBtn").addEventListener("click", actionCopyToDestination);
        $("moveBtn").addEventListener("click", actionMove);
        $("renameBtn").addEventListener("click", actionRename);
        $("dedupeBtn").addEventListener("click", actionDedupe);
        $("deleteBtn").addEventListener("click", actionRemoveFromLibrary);

        $("loadYtBtn").addEventListener("click", loadYoutubePlaylist);
        $("ytUrlInput").addEventListener("keydown", function (e) {
            if (e.key === "Enter") loadYoutubePlaylist();
        });
        $("youtubeKey").addEventListener("change", function () {
            try { localStorage.setItem(LS_YT, $("youtubeKey").value.trim()); } catch (e) { /* ignore */ }
        });
        $("stopMatchBtn").addEventListener("click", function () {
            importState.cancel = true;
            updateImportSummary();
        });
        $("createImportBtn").addEventListener("click", createPlaylistFromImport);
        $("importDestination").addEventListener("change", updateImportDestinationUI);
    }

    async function enterApp() {
        showApp();
        setActionStatus("Loading your playlists…");
        try {
            await refreshPlaylists();
            setActionStatus("Loaded " + playlists.length + " playlists. Select playlists to manage them.");
        } catch (error) {
            console.error(error);
            setActionStatus("Error loading playlists: " + error.message);
            toast("Could not load playlists: " + error.message, true);
        }
    }

    async function start() {
        $("redirectUri").textContent = REDIRECT_URI;
        var savedClient = "";
        var savedYt = "";
        try {
            savedClient = localStorage.getItem(LS_CLIENT) || "";
            savedYt = localStorage.getItem(LS_YT) || "";
        } catch (e) { /* ignore */ }
        if (savedClient) $("clientId").value = savedClient;
        if (savedYt) $("youtubeKey").value = savedYt;

        wireEvents();

        var params = new URLSearchParams(window.location.search);
        var errorParam = params.get("error");

        if (errorParam) {
            history.replaceState({}, document.title, REDIRECT_URI);
            loginMessage("Spotify login failed: " + (params.get("error_description") || errorParam), true);
            return;
        }

        if (params.get("code")) {
            loginMessage("Finishing Spotify login…");
            try {
                await handleCallback(params);
            } catch (error) {
                console.error(error);
                history.replaceState({}, document.title, REDIRECT_URI);
                loginMessage("Login error: " + error.message, true);
                return;
            }
        } else {
            var saved = readAuth();
            if (!saved) return;
            auth = saved;
        }

        try {
            if (!auth.accessToken || Date.now() > auth.expiresAt - 30000) {
                await refreshAccessToken();
            }
            me = await spotify("/me");
            loginMessage("");
            await enterApp();
        } catch (error) {
            console.error(error);
            clearAuth();
            showLogin();
            loginMessage("Could not restore your session: " + error.message, true);
        }
    }

    start();
})();
