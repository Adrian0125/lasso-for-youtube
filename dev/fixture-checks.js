// Regression checks for the page behavior. Open /dev/fixture.html?list=WL&rows=2000,
// paste this into the DevTools console, and every result should have pass: true.
(async () => {
  const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const feature = YTX.features[0];
  const rowN = (n) => document.querySelector(`ytd-playlist-video-renderer:nth-child(${n})`);
  const selectedKeys = () => [...document.querySelectorAll(".ytx-selected")].map((r) => r.dataset.ytxKey);
  const results = {};
  const reset = async () => { feature.stop(); location.hash = ""; await sleep(20); feature.start(); await frame(); };
  await frame();

  // R1: row gets new data with no DOM mutation; a click must use the new entry.
  await reset();
  const r1 = rowN(1);
  r1.data = { ...r1.data, setVideoId: "S9", menu: { menuRenderer: { items: [{ menuServiceItemRenderer: { serviceEndpoint: { playlistEditEndpoint: { playlistId: "WL", actions: [{ setVideoId: "S9", action: "ACTION_REMOVE_VIDEO" }] } } } }] } } };
  r1.querySelector(".ytx-check").click();
  results.R1_staleKey = { selected: selectedKeys(), pass: selectedKeys().join() === "S9" };

  // R2: a mutation inside one row must not re-scan every row.
  await reset();
  const qs = Element.prototype.querySelector;
  let calls = 0;
  Element.prototype.querySelector = function (...a) { calls++; return qs.apply(this, a); };
  rowN(2).querySelector("ytd-thumbnail").append(document.createElement("span"));
  await frame();
  Element.prototype.querySelector = qs;
  const rowCount = document.querySelectorAll("ytd-playlist-video-renderer").length;
  results.R2_fullScan = { rowCount, querySelectorCalls: calls, pass: calls < 20 };

  // R3: in select mode, a row without a remove action must not open.
  await reset();
  rowN(2).querySelector(".ytx-check").click();
  rowN(5).querySelector("#video-title").click();
  results.R3_nonRemovable = { hash: location.hash, stillSelected: selectedKeys(), pass: location.hash === "" && selectedKeys().join() === "S2" };

  // R4: Esc that closes an open ⋮ dropdown must keep the selection.
  const dd = document.createElement("tp-yt-iron-dropdown");
  dd.style.cssText = "display:block;position:fixed;top:0;left:0;width:10px;height:10px";
  document.body.append(dd);
  document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  results.R4_escWithMenu = { stillSelected: selectedKeys(), pass: selectedKeys().join() === "S2" };
  dd.style.display = "none";
  document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  results.R4b_escWithoutMenu = { selected: selectedKeys(), pass: selectedKeys().length === 0 };
  dd.remove();

  // R5: navigating away mid-removal; on return the removed rows stay hidden.
  await reset();
  rowN(3).querySelector(".ytx-check").click();
  document.querySelector(".ytx-remove").click();
  await sleep(50);
  feature.stop(); // SPA navigation while the request is in flight
  await sleep(600);
  feature.start();
  await frame();
  results.R5_navMidRemove = { row3Hidden: getComputedStyle(rowN(3)).display === "none", pass: getComputedStyle(rowN(3)).display === "none" };

  return results;
})()
