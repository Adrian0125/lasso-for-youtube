const test = require("node:test");
const assert = require("node:assert/strict");
const { createSelection } = require("../src/features/playlist-select/selection.js");

const order = ["a", "b", "c", "d", "e"];

test("toggle on/off", () => {
  const s = createSelection();
  s.click("a");
  assert.equal(s.has("a"), true);
  assert.equal(s.size, 1);
  s.click("a");
  assert.equal(s.has("a"), false);
  assert.equal(s.size, 0);
});

test("shift selects range", () => {
  const s = createSelection();
  s.click("b", { order });
  s.click("d", { shift: true, order });
  assert.deepEqual(s.keys().sort(), ["b", "c", "d"]);
});

test("shift deselects range", () => {
  const s = createSelection();
  for (const k of order) s.click(k, { order });
  s.click("b", { order }); // deselect b, anchor b
  s.click("d", { shift: true, order });
  assert.deepEqual(s.keys().sort(), ["a", "e"]);
});

test("shift works backwards", () => {
  const s = createSelection();
  s.click("d", { order });
  s.click("b", { shift: true, order });
  assert.deepEqual(s.keys().sort(), ["b", "c", "d"]);
});

test("shift with stale anchor toggles only target", () => {
  const s = createSelection();
  s.click("z", { order: ["z", ...order] });
  s.click("z", { order: ["z", ...order] }); // z unselected, anchor z
  s.click("c", { shift: true, order }); // z no longer in order
  assert.deepEqual(s.keys(), ["c"]);
});

test("shift with no anchor toggles only target", () => {
  const s = createSelection();
  s.click("c", { shift: true, order });
  assert.deepEqual(s.keys(), ["c"]);
});

test("duplicate videoId rows are independent", () => {
  const s = createSelection();
  s.click("s1");
  assert.equal(s.has("s1"), true);
  assert.equal(s.has("s2"), false);
});

test("keys keep insertion order", () => {
  const s = createSelection();
  s.click("c");
  s.click("a");
  assert.deepEqual(s.keys(), ["c", "a"]);
});

test("removeKeys drops keys and fires onChange once", () => {
  const s = createSelection();
  s.click("a");
  s.click("b");
  s.click("c");
  const calls = [];
  s.onChange((n) => calls.push(n));
  s.removeKeys(["a", "b", "zz"]);
  assert.deepEqual(s.keys(), ["c"]);
  assert.deepEqual(calls, [1]);
});

test("clear fires onChange with 0; clear on empty fires nothing", () => {
  const s = createSelection();
  const calls = [];
  s.onChange((n) => calls.push(n));
  s.clear();
  assert.deepEqual(calls, []);
  s.click("a");
  s.clear();
  assert.deepEqual(calls, [1, 0]);
});

test("shift range that changes nothing fires nothing", () => {
  const s = createSelection();
  s.click("b", { order });
  s.click("c", { order });
  const calls = [];
  s.onChange((n) => calls.push(n));
  s.removeKeys(["zz"]);
  assert.deepEqual(calls, []);
});

test("unsubscribe stops notifications", () => {
  const s = createSelection();
  const calls = [];
  const off = s.onChange((n) => calls.push(n));
  s.click("a");
  off();
  s.click("b");
  assert.deepEqual(calls, [1]);
});
