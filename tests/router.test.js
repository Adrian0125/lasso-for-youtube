const test = require("node:test");
const assert = require("node:assert/strict");
const { createRouter } = require("../src/core/router.js");

function fakeFeature(name, log, match = (u) => u.pathname === "/playlist") {
  return {
    name,
    matches: match,
    start() { log.push(`start:${name}`); },
    stop() { log.push(`stop:${name}`); },
  };
}

function routerAt() {
  let href = "https://www.youtube.com/";
  const router = createRouter({ getUrl: () => new URL(href) });
  return { router, go: (path) => { href = "https://www.youtube.com" + path; router.handleNavigation(); } };
}

test("starts a matching feature once", () => {
  const log = [];
  const { router, go } = routerAt();
  router.register(fakeFeature("a", log));
  go("/playlist?list=WL");
  go("/playlist?list=WL");
  assert.deepEqual(log, ["start:a"]);
});

test("stops a feature when URL stops matching", () => {
  const log = [];
  const { router, go } = routerAt();
  router.register(fakeFeature("a", log));
  go("/playlist?list=WL");
  go("/watch?v=x");
  assert.deepEqual(log, ["start:a", "stop:a"]);
});

test("restarts on a different matching URL", () => {
  const log = [];
  const { router, go } = routerAt();
  router.register(fakeFeature("a", log));
  go("/playlist?list=WL");
  go("/playlist?list=PLabc");
  assert.deepEqual(log, ["start:a", "stop:a", "start:a"]);
});

test("a throwing feature does not block others", (t) => {
  const log = [];
  t.mock.method(console, "error", () => {});
  const { router, go } = routerAt();
  router.register({ ...fakeFeature("a", log), start() { throw new Error("boom"); } });
  router.register(fakeFeature("b", log));
  go("/playlist?list=WL");
  assert.deepEqual(log, ["start:b"]);
  assert.equal(console.error.mock.callCount(), 1);
});
