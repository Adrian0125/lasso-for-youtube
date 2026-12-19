// Removes videos from a playlist with the same request YouTube's own ⋮ → Remove sends.
(function () {
  const ORIGIN = "https://www.youtube.com";
  const AUTH_COOKIES = [
    ["SAPISID", "SAPISIDHASH"],
    ["__Secure-1PAPISID", "SAPISID1PHASH"],
    ["__Secure-3PAPISID", "SAPISID3PHASH"],
  ];

  async function sapisidHash({ sapisid, origin, timestamp }) {
    const bytes = new TextEncoder().encode(`${timestamp} ${sapisid} ${origin}`);
    const digest = await crypto.subtle.digest("SHA-1", bytes);
    const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    return `${timestamp}_${hex}`;
  }

  async function authHeader({ cookies, origin, timestamp }) {
    const parts = [];
    for (const [cookie, scheme] of AUTH_COOKIES) {
      if (cookies[cookie]) parts.push(`${scheme} ${await sapisidHash({ sapisid: cookies[cookie], origin, timestamp })}`);
    }
    return parts.length ? parts.join(" ") : null;
  }

  function parseCookies(str) {
    const out = {};
    for (const pair of str.split("; ")) {
      if (!pair) continue;
      const i = pair.indexOf("=");
      out[i === -1 ? pair : pair.slice(0, i)] = i === -1 ? "" : pair.slice(i + 1);
    }
    return out;
  }

  function buildRemoveBody({ context, playlistId, actions }) {
    if (actions.some((a) => !a)) throw new Error("Missing remove action for a selected video");
    return { context, playlistId, actions };
  }

  function chunk(arr, size) {
    const out = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
  }

  async function removeInChunks({ setVideoIds, size = 100, pauseMs = 0, send }) {
    const removed = [];
    const chunks = chunk(setVideoIds, size);
    for (let i = 0; i < chunks.length; i++) {
      if (i > 0 && pauseMs > 0) await new Promise((r) => setTimeout(r, pauseMs));
      try {
        await send(chunks[i]);
        removed.push(...chunks[i]);
      } catch (error) {
        return { removed, failed: chunks.slice(i).flat(), error };
      }
    }
    return { removed, failed: [], error: null };
  }

  function createSender({ playlistId, actionFor }) {
    return async (keys) => {
      const cfg = (k) => globalThis.ytcfg?.get?.(k);
      const auth = await authHeader({
        cookies: parseCookies(document.cookie),
        origin: ORIGIN,
        timestamp: Math.floor(Date.now() / 1000),
      });
      if (!auth) throw new Error("Not signed in");
      const body = buildRemoveBody({ context: cfg("INNERTUBE_CONTEXT"), playlistId, actions: keys.map(actionFor) });
      const res = await fetch(`/youtubei/v1/browse/edit_playlist?key=${encodeURIComponent(cfg("INNERTUBE_API_KEY"))}&prettyPrint=false`, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          Authorization: auth,
          "X-Origin": ORIGIN,
          "X-Goog-AuthUser": String(cfg("SESSION_INDEX") ?? 0),
          "X-Youtube-Client-Name": String(cfg("INNERTUBE_CONTEXT_CLIENT_NAME") ?? cfg("INNERTUBE_CLIENT_NAME") ?? ""),
          "X-Youtube-Client-Version": String(cfg("INNERTUBE_CLIENT_VERSION") ?? ""),
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`YouTube returned ${res.status}`);
      const json = await res.json().catch(() => ({}));
      if (json.status && json.status !== "STATUS_SUCCEEDED") throw new Error(`YouTube said ${json.status}`);
    };
  }

  const api = { sapisidHash, authHeader, parseCookies, buildRemoveBody, chunk, removeInChunks, createSender };
  if (typeof module !== "undefined") module.exports = api;
  else (globalThis.YTX ??= {}).api = api;
})();
