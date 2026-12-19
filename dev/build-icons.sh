#!/usr/bin/env bash
# Renders assets/icons/icon-<size>.png from the SVG sources with headless Chrome.
# The SVG is drawn on a canvas at the exact size and read back with toDataURL,
# because Chrome's --screenshot mis-crops windows smaller than its minimum size.
# Usage: dev/build-icons.sh   (needs google-chrome or chromium on PATH)
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="$(command -v google-chrome || command -v chromium || command -v chromium-browser)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p assets/icons
for size in 16 32 48 128; do
  src="assets/icon.svg"
  [ "$size" = 16 ] && src="assets/icon-16.svg"
  svg64="$(base64 -w0 "$src")"
  cat > "$TMP/render.html" <<HTML
<!DOCTYPE html><html><body><script>
const img = new Image();
img.onload = () => {
  const c = document.createElement("canvas");
  c.width = c.height = $size;
  c.getContext("2d").drawImage(img, 0, 0, $size, $size);
  document.body.textContent = "PNG:" + c.toDataURL("image/png").split(",")[1] + ":END";
};
img.onerror = () => { document.body.textContent = "ERR"; };
img.src = "data:image/svg+xml;base64,$svg64";
</script></body></html>
HTML
  out="assets/icons/icon-$size.png"
  # Render into a temp file and only replace the real PNG when it's non-empty, so a failed
  # render never leaves an empty or half-written icon behind.
  { "$CHROME" --headless=new --disable-gpu --virtual-time-budget=3000 --dump-dom "file://$TMP/render.html" 2>"$TMP/chrome.log" \
      | grep -o 'PNG:[^:]*:END' | sed 's/^PNG://; s/:END$//' | base64 -d > "$TMP/out.png"; } || true
  if [ ! -s "$TMP/out.png" ]; then
    echo "failed to render $out from $src (Chrome log: see below)" >&2
    tail -n 5 "$TMP/chrome.log" >&2 || true
    exit 1
  fi
  mv "$TMP/out.png" "$out"
  echo "$out"
done
