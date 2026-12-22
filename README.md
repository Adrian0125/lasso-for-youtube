<p align="center"><a href="#install"><img src="assets/readme/banner.png" width="100%" alt="Lasso — Multi-select for YouTube playlists"></a></p>

Cleaning up **Watch later**? Select the videos you’re done with and remove them in one click. Lasso works on any YouTube playlist you can edit.

**[Install Lasso](#install)** · Free and open source · Chrome, Brave, Edge and other Chromium browsers

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/demo-dark.webp">
  <img src="assets/readme/demo-light.webp" width="100%" alt="Five videos selected in a YouTube playlist, then removed together with one click">
</picture>

<sub>Films © Blender Foundation / Blender Studio, CC BY</sub>

## Features

- **Start with one video.** Hover over its thumbnail and click the round checkbox.
- **Pick the rest.** Click anywhere on another row to select it. Click again to deselect it. Videos stay closed and the ⋮ menu still works.
- **Select a range.** Shift-click a second video to select or deselect the whole stretch between the two. Scroll to load more videos first if you need them. YouTube loads 100 at a time.
- **Remove your selection.** Check the count on **Remove N selected** below the playlist controls. Clicking it removes those videos immediately, **without confirmation or undo**. The rows disappear right away. YouTube updates the numbering on reload.

To leave select mode without removing anything, press **Esc**, click **Clear** or deselect the last video.

Lasso has no servers and no tracking, and it sends requests only to youtube.com. See the [privacy policy](PRIVACY.md).

## Install

Lasso isn't in the Chrome Web Store yet, so you install it by hand. It takes about a minute.

### 1. Get the files

Pick one:

- **Download (no tools needed):** get [lasso.zip](https://github.com/Adrian0125/lasso-for-youtube/releases/latest/download/lasso.zip) from the [latest release](https://github.com/Adrian0125/lasso-for-youtube/releases/latest). Unzip it into a folder you'll keep, for example `Documents/lasso`.
- **Git:** `git clone https://github.com/Adrian0125/lasso-for-youtube.git`

Keep the folder where it is. The browser loads the extension from that folder every time it starts, so moving or deleting it removes the extension.

### 2. Load it into your browser

1. Open the extensions page: type `chrome://extensions` in the address bar (`brave://extensions` in Brave, `edge://extensions` in Edge).
2. Turn on **Developer mode** (top right; in Edge it's on the left).
3. Click **Load unpacked** and select the folder that contains `manifest.json`.
4. Reload any open YouTube tabs.

Open one of your playlists, for example [Watch later](https://www.youtube.com/playlist?list=WL), and hover a video's thumbnail. The round checkbox means it's working.

Your browser may show a notice about developer-mode extensions when it starts. That's normal for extensions installed this way.

### Update

Download [lasso.zip](https://github.com/Adrian0125/lasso-for-youtube/releases/latest/download/lasso.zip) again and replace the folder's contents, or run `git pull` in it. Then click the reload icon (↻) on Lasso's card on the extensions page, and reload YouTube.

### Uninstall

Click **Remove** on Lasso's card on the extensions page, then delete the folder.

## Disclaimer

Lasso is an unofficial, independent project. It is not affiliated with, endorsed by or sponsored by YouTube or Google.

It works through YouTube's own web page and the internal API that page uses. Neither is a public, documented interface, so a YouTube update can break Lasso at any time. If it does, please open an issue.

Removals happen immediately on your YouTube account and can't be undone by Lasso. Lasso uses your YouTube sign-in cookies in your browser to sign those requests, and sends them only to youtube.com. It saves nothing and has no servers. The [privacy policy](PRIVACY.md) has the details.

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
