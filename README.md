<p align="center"><img src="assets/icons/icon-128.png" width="96" height="96" alt="Lasso logo"></p>

<h1 align="center">Lasso</h1>

<p align="center"><b>Multi-select for YouTube playlists.</b><br>Select many videos in your YouTube playlists and remove them in one click. Free and open source.</p>

Works in Chrome, Brave, Edge and other Chromium browsers.

## Features

### Select and remove playlist videos

On any playlist you can edit (Watch later, your own playlists), you can remove several videos in **n + 1 clicks**:

1. Hover a video's thumbnail and click the round checkbox in its corner. That turns on **select mode**.
2. In select mode, clicking anywhere on a video (thumbnail, title, empty space) selects or unselects it. It never opens the video. The ⋮ menu still works. Shift-click selects or unselects a whole range.
3. Click **Remove N selected** under Play all / Shuffle.

Select mode ends when nothing is selected: unselect the last video, click **Clear**, press **Esc**, or finish a removal.

There's no confirmation and no undo. Removed rows disappear right away. Their position numbers update the next time you reload. Only loaded videos can be selected: YouTube loads 100 at a time as you scroll.

## Install

Lasso isn't in the Chrome Web Store yet, so you install it from this repository. It takes about a minute.

### 1. Get the files

Pick one:

- **Download ZIP (no tools needed):** on this page, click the green **Code** button, then **Download ZIP**. Unzip it into a folder you'll keep, for example `Documents/lasso`.
- **Git:** `git clone https://github.com/Adrian0125/lasso-for-youtube.git`

Keep the folder where it is. The browser loads the extension from that folder every time it starts, so moving or deleting it removes the extension.

### 2. Load it into your browser

1. Open the extensions page: type `chrome://extensions` in the address bar (`brave://extensions` in Brave, `edge://extensions` in Edge).
2. Turn on **Developer mode** (top right; in Edge it's on the left).
3. Click **Load unpacked** and select the folder that contains `manifest.json`. With the ZIP, that's usually the folder ending in `-main`, one level inside where you unzipped it.
4. Reload any open YouTube tabs.

Open one of your playlists, for example [Watch later](https://www.youtube.com/playlist?list=WL), and hover a video's thumbnail. The round checkbox means it's working.

Your browser may show a notice about developer-mode extensions when it starts. That's normal for extensions installed this way.

### Update

Download the ZIP again and replace the folder's contents, or run `git pull` in it. Then click the reload icon (↻) on Lasso's card on the extensions page, and reload YouTube.

### Uninstall

Click **Remove** on Lasso's card on the extensions page, then delete the folder.

## Disclaimer

Lasso is an unofficial, independent project. It is not affiliated with, endorsed by or sponsored by YouTube or Google.

It works through YouTube's own web page and the internal API that page uses. Neither is a public, documented interface, so a YouTube update can break Lasso at any time. If it does, please open an issue.

Removals happen immediately on your YouTube account and can't be undone by Lasso. Lasso sends requests only to youtube.com. It collects nothing and has no servers.

## Development

There's no build step and there are no dependencies.

- `npm test` runs the unit tests (Node 22+).
- `dev/build-icons.sh` regenerates `assets/icons/*.png` from `assets/icon.svg` (and `assets/icon-16.svg` for the 16px size). It needs Chrome or Chromium installed.
- `dev/fixture.html` is a fake playlist page for trying the UI without a YouTube account. Serve the repo (`python3 -m http.server`) and open `/dev/fixture.html`. Add `?fail` to make removal fail. `?rows=2000` adds extra rows. `dev/fixture-checks.js` holds the page-behavior regression checks: paste it into the console on `/dev/fixture.html?list=WL&rows=2000`.

How it fits together:

- Every script is a classic content script in YouTube's page context (`"world": "MAIN"`). The scripts share the `globalThis.YTX` namespace.
- `src/core/router.js` starts and stops features on YouTube's in-page navigation (`yt-navigate-finish`).
- Each feature lives in `src/features/<name>/` and pushes `{ name, matches(url), start(), stop() }` onto `YTX.features`.
- YouTube enforces Trusted Types, so never use `innerHTML`. Build DOM with `createElement` and `textContent`.

To add a feature:

1. Create its folder.
2. List its scripts in `manifest.json` before `src/main.js`, plus any CSS.
3. Push it onto `YTX.features`.

## License

[MIT](LICENSE)
