const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const api = require("../src/features/playlist-select/api.js");

const origin = "https://www.youtube.com";
const ts = 1700000000;
const sha1 = (s) => createHash("sha1").update(s).digest("hex");

test("sapisidHash matches YouTube's scheme", async () => {
  const h = await api.sapisidHash({ sapisid: "abc", origin, timestamp: ts });
  assert.equal(h, `${ts}_${sha1(`${ts} abc ${origin}`)}`);
});

test("authHeader with all three cookies", async () => {
  const h = await api.authHeader({
    cookies: { SAPISID: "a", "__Secure-1PAPISID": "b", "__Secure-3PAPISID": "c" },
    origin, timestamp: ts,
  });
  assert.equal(h, [
    `SAPISIDHASH ${ts}_${sha1(`${ts} a ${origin}`)}`,
    `SAPISID1PHASH ${ts}_${sha1(`${ts} b ${origin}`)}`,
    `SAPISID3PHASH ${ts}_${sha1(`${ts} c ${origin}`)}`,
  ].join(" "));
});

test("authHeader with only SAPISID", async () => {
  const h = await api.authHeader({ cookies: { SAPISID: "a" }, origin, timestamp: ts });
  assert.equal(h, `SAPISIDHASH ${ts}_${sha1(`${ts} a ${origin}`)}`);
});

test("authHeader with no cookies is null", async () => {
  assert.equal(await api.authHeader({ cookies: {}, origin, timestamp: ts }), null);
});

test("parseCookies splits document.cookie", () => {
  assert.deepEqual(api.parseCookies("a=1; SAPISID=x/y=z; b="), { a: "1", SAPISID: "x/y=z", b: "" });
  assert.deepEqual(api.parseCookies(""), {});
});

test("buildRemoveBody passes actions through in order", () => {
  const actions = [
    { action: "ACTION_REMOVE_VIDEO", setVideoId: "S1" },
    { action: "ACTION_REMOVE_VIDEO", setVideoId: "S2" },
  ];
  const context = { client: { clientName: "WEB" } };
  assert.deepEqual(api.buildRemoveBody({ context, playlistId: "WL", actions }), { context, playlistId: "WL", actions });
});

test("chunk splits arrays", () => {
  assert.deepEqual(api.chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(api.chunk([], 2), []);
});

const ids = (n) => Array.from({ length: n }, (_, i) => `S${i}`);

test("removeInChunks all succeed", async () => {
  const sent = [];
  const r = await api.removeInChunks({ setVideoIds: ids(250), send: async (c) => { sent.push(c.length); } });
  assert.deepEqual(sent, [100, 100, 50]);
  assert.deepEqual(r, { removed: ids(250), failed: [], error: null });
});

test("removeInChunks partial failure keeps the rest", async () => {
  let n = 0;
  const err = new Error("nope");
  const r = await api.removeInChunks({
    setVideoIds: ids(250),
    send: async () => { if (++n === 2) throw err; },
  });
  assert.equal(n, 2);
  assert.deepEqual(r.removed, ids(100));
  assert.deepEqual(r.failed, ids(250).slice(100));
  assert.equal(r.error, err);
});

test("removeInChunks empty sends nothing", async () => {
  let n = 0;
  const r = await api.removeInChunks({ setVideoIds: [], send: async () => { n++; } });
  assert.equal(n, 0);
  assert.deepEqual(r, { removed: [], failed: [], error: null });
});

test("buildRemoveBody refuses a missing action", () => {
  assert.throws(() => api.buildRemoveBody({ context: {}, playlistId: "WL", actions: [{ action: "ACTION_REMOVE_VIDEO", setVideoId: "S1" }, undefined] }), /missing/i);
});

test("removeInChunks pauses between chunks", async () => {
  const times = [];
  await api.removeInChunks({ setVideoIds: ids(3), size: 1, pauseMs: 40, send: async () => { times.push(Date.now()); } });
  assert.equal(times.length, 3);
  assert.ok(times[1] - times[0] >= 35, `gap ${times[1] - times[0]}`);
  assert.ok(times[2] - times[1] >= 35, `gap ${times[2] - times[1]}`);
});
