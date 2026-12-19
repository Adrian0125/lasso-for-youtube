const test = require("node:test");
const assert = require("node:assert/strict");
const { extractRowInfo, getRowData, expandRemoved } = require("../src/features/playlist-select/row-data.js");

function row({ setVideoId = "S1", action = { setVideoId: "S1", action: "ACTION_REMOVE_VIDEO" }, menu = true } = {}) {
  const data = { videoId: "v1" };
  if (setVideoId) data.setVideoId = setVideoId;
  if (menu) {
    data.menu = { menuRenderer: { items: [
      { menuServiceItemRenderer: { serviceEndpoint: { addToPlaylistServiceEndpoint: { videoId: "v1" } } } },
      { menuServiceItemRenderer: { serviceEndpoint: { playlistEditEndpoint: { playlistId: "WL", actions: [action] } } } },
    ] } };
  }
  return data;
}

test("live Watch Later shape is removable", () => {
  assert.deepEqual(extractRowInfo(row()), {
    videoId: "v1",
    setVideoId: "S1",
    removeAction: { setVideoId: "S1", action: "ACTION_REMOVE_VIDEO" },
    removable: true,
  });
});

test("no menu means not removable", () => {
  const info = extractRowInfo(row({ menu: false }));
  assert.equal(info.removable, false);
  assert.equal(info.removeAction, null);
  assert.equal(info.setVideoId, "S1");
});

test("setVideoId only inside the action is picked up", () => {
  const info = extractRowInfo(row({ setVideoId: null }));
  assert.equal(info.setVideoId, "S1");
  assert.equal(info.removable, true);
});

test("BY_VIDEO_ID variant is picked up", () => {
  const action = { action: "ACTION_REMOVE_VIDEO_BY_VIDEO_ID", removedVideoId: "v1" };
  const info = extractRowInfo(row({ action }));
  assert.deepEqual(info.removeAction, action);
  assert.equal(info.removable, true);
});

test("returned removeAction is a copy", () => {
  const data = row();
  const info = extractRowInfo(data);
  info.removeAction.action = "CHANGED";
  assert.equal(data.menu.menuRenderer.items[1].menuServiceItemRenderer.serviceEndpoint.playlistEditEndpoint.actions[0].action, "ACTION_REMOVE_VIDEO");
});

test("null and junk inputs never throw", () => {
  const empty = { videoId: null, setVideoId: null, removeAction: null, removable: false };
  assert.deepEqual(extractRowInfo(null), empty);
  assert.deepEqual(extractRowInfo(undefined), empty);
  assert.deepEqual(extractRowInfo("x"), empty);
});

test("cyclic data does not hang", () => {
  const data = row();
  data.menu.self = data.menu; // cycle inside the searched subtree
  assert.equal(extractRowInfo(data).removable, true);
});

test("getRowData prefers data, then __data.data, then polymerController.data", () => {
  const a = {}, b = {}, c = {};
  assert.equal(getRowData({ data: a, __data: { data: b }, polymerController: { data: c } }), a);
  assert.equal(getRowData({ __data: { data: b }, polymerController: { data: c } }), b);
  assert.equal(getRowData({ polymerController: { data: c } }), c);
  assert.equal(getRowData({}), null);
  assert.equal(getRowData(null), null);
});

function editItem(endpoint) {
  return { menuServiceItemRenderer: { serviceEndpoint: { playlistEditEndpoint: endpoint } } };
}

test("action for a different playlist is ignored", () => {
  const data = { videoId: "v1", setVideoId: "S1", menu: { menuRenderer: { items: [
    editItem({ playlistId: "PLother", actions: [{ setVideoId: "S1", action: "ACTION_REMOVE_VIDEO" }] }),
  ] } } };
  assert.equal(extractRowInfo(data, { playlistId: "WL" }).removable, false);
  assert.equal(extractRowInfo(data, { playlistId: "PLother" }).removable, true);
});

test("endpoint without playlistId is accepted", () => {
  const data = { videoId: "v1", setVideoId: "S1", menu: { menuRenderer: { items: [
    editItem({ actions: [{ setVideoId: "S1", action: "ACTION_REMOVE_VIDEO" }] }),
  ] } } };
  assert.equal(extractRowInfo(data, { playlistId: "WL" }).removable, true);
});

test("actions outside the menu are ignored (e.g. the Watch later overlay toggle)", () => {
  const data = { videoId: "v1", setVideoId: "S1", thumbnailOverlays: [
    { toggle: { playlistEditEndpoint: { playlistId: "WL", actions: [{ action: "ACTION_REMOVE_VIDEO_BY_VIDEO_ID", removedVideoId: "v1" }] } } },
  ] };
  assert.equal(extractRowInfo(data, { playlistId: "WL" }).removable, false);
});

test("prefers the action matching this row's setVideoId", () => {
  const data = { videoId: "v1", setVideoId: "S2", menu: { menuRenderer: { items: [
    editItem({ playlistId: "WL", actions: [{ setVideoId: "S1", action: "ACTION_REMOVE_VIDEO" }] }),
    editItem({ playlistId: "WL", actions: [{ setVideoId: "S2", action: "ACTION_REMOVE_VIDEO" }] }),
  ] } } };
  assert.equal(extractRowInfo(data, { playlistId: "WL" }).removeAction.setVideoId, "S2");
});

test("same video twice gets different keys and actions", () => {
  const mk = (s) => ({ videoId: "v1", setVideoId: s, menu: { menuRenderer: { items: [
    editItem({ playlistId: "WL", actions: [{ setVideoId: s, action: "ACTION_REMOVE_VIDEO" }] }),
  ] } } });
  const a = extractRowInfo(mk("S1"), { playlistId: "WL" });
  const b = extractRowInfo(mk("S2"), { playlistId: "WL" });
  assert.notEqual(a.setVideoId, b.setVideoId);
  assert.notDeepEqual(a.removeAction, b.removeAction);
});

test("expandRemoved adds other copies removed by a BY_VIDEO_ID action", () => {
  const entries = [
    { key: "S1", videoId: "v1", action: { action: "ACTION_REMOVE_VIDEO_BY_VIDEO_ID", removedVideoId: "v1" } },
    { key: "S2", videoId: "v1", action: { action: "ACTION_REMOVE_VIDEO_BY_VIDEO_ID", removedVideoId: "v1" } },
    { key: "S3", videoId: "v3", action: { action: "ACTION_REMOVE_VIDEO", setVideoId: "S3" } },
    { key: "S4", videoId: "v3", action: { action: "ACTION_REMOVE_VIDEO", setVideoId: "S4" } },
  ];
  assert.deepEqual(expandRemoved({ removedKeys: ["S1", "S3"], entries }).sort(), ["S1", "S2", "S3"]);
});
