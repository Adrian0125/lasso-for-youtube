const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const root = path.join(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));

// Reads a PNG's size, colour type and the alpha of its top-left pixel.
function readPng(file) {
  const buf = fs.readFileSync(file);
  assert.deepEqual([...buf.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], `${file} is not a PNG`);
  const width = buf.readUInt32BE(16), height = buf.readUInt32BE(20);
  const bitDepth = buf[24], colorType = buf[25];
  const idat = [];
  for (let off = 8; off < buf.length; ) {
    const len = buf.readUInt32BE(off), type = buf.toString("latin1", off + 4, off + 8);
    if (type === "IDAT") idat.push(buf.subarray(off + 8, off + 8 + len));
    off += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  // Row 0 is a filter byte, then RGBA. Every PNG filter predicts 0 for the first pixel of the
  // first row (no left or upper neighbour), so its bytes are stored as-is.
  const firstAlpha = raw[4];
  return { width, height, bitDepth, colorType, firstAlpha };
}

test("manifest icons exist at their declared size with transparent corners", () => {
  assert.ok(manifest.icons, "manifest.icons is missing");
  for (const size of ["16", "32", "48", "128"]) {
    const rel = manifest.icons[size];
    assert.ok(rel, `no ${size}px icon declared`);
    const png = readPng(path.join(root, rel));
    assert.equal(png.width, Number(size), `${rel} width`);
    assert.equal(png.height, Number(size), `${rel} height`);
    assert.equal(png.bitDepth, 8, `${rel} bit depth`);
    assert.equal(png.colorType, 6, `${rel} must be RGBA`);
    assert.equal(png.firstAlpha, 0, `${rel} top-left pixel must be transparent`);
  }
});

test("manifest carries the Lasso branding", () => {
  assert.equal(manifest.name, "Lasso: Multi-select for YouTube playlists");
  assert.equal(manifest.short_name, "Lasso");
  assert.equal(manifest.description, "Select many videos in your YouTube playlists and remove them in one click. Free and open source.");
  assert.ok(manifest.description.length <= 132, "store short description is at most 132 characters");
});

test("LICENSE is MIT", () => {
  const license = fs.readFileSync(path.join(root, "LICENSE"), "utf8");
  assert.ok(license.startsWith("MIT License"));
  assert.ok(license.includes("Copyright (c) 2026 Adrian0125"));
});

test("no personal first name in tracked files", () => {
  const { execFileSync } = require("node:child_process");
  const name = new RegExp("\\b" + "adr" + "ian" + "\\b", "i"); // "Adrian0125" (the license holder) doesn't match
  const files = execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
  const hits = files.filter((f) => !/\.(png|webp|jpg)$/.test(f) && name.test(fs.readFileSync(path.join(root, f), "utf8")));
  assert.deepEqual(hits, []);
});

const chrome = ["google-chrome", "chromium", "chromium-browser"].find((c) => {
  try { require("node:child_process").execFileSync("which", [c], { stdio: "ignore" }); return true; } catch { return false; }
});

test("build-icons.sh fails loudly and keeps the old PNG when an SVG can't render", { skip: !chrome && "no Chrome on PATH" }, () => {
  const { spawnSync } = require("node:child_process");
  const os = require("node:os");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lasso-icons-"));
  try {
    fs.mkdirSync(path.join(tmp, "dev"));
    fs.mkdirSync(path.join(tmp, "assets", "icons"), { recursive: true });
    fs.copyFileSync(path.join(root, "dev/build-icons.sh"), path.join(tmp, "dev/build-icons.sh"));
    fs.copyFileSync(path.join(root, "assets/icon-16.svg"), path.join(tmp, "assets/icon-16.svg"));
    fs.writeFileSync(path.join(tmp, "assets/icon.svg"), "<svg this is not valid");
    const before = fs.readFileSync(path.join(root, "assets/icons/icon-32.png"));
    fs.writeFileSync(path.join(tmp, "assets/icons/icon-32.png"), before);
    const r = spawnSync("bash", [path.join(tmp, "dev/build-icons.sh")], { encoding: "utf8" });
    assert.notEqual(r.status, 0, "script must fail");
    assert.match(r.stderr, /failed to render assets\/icons\/icon-32\.png/);
    assert.deepEqual(fs.readFileSync(path.join(tmp, "assets/icons/icon-32.png")), before, "old PNG must be kept");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
