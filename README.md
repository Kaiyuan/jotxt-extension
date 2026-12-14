# JOTXT Web Clipper

> **Beta.** This clipper is currently published as a beta. The beta marker lives in
> `manifest.json` (`name` and `version_name`) and is shown in the popup and options
> pages. Remove those markers when promoting a stable store release.

A Manifest V3 extension for Chrome, Edge, and Firefox that clips the page you are reading,
or just your selected text, into a self-hosted [JOTXT](https://github.com/Kaiyuan/jotxt) workspace.
There is no build step and no external dependency: load the folder as-is. The shared
root `manifest.json` includes both Chrome's `background.service_worker` and Firefox's
`background.scripts` event page plus the `browser_specific_settings.gecko` ID,
Firefox 140+ minimum version (Firefox for Android 142+), and the required
`data_collection_permissions` declaration (`none` — the extension does not
collect or transmit usage data).

**Chrome Web Store:** <https://chromewebstore.google.com/detail/jotxt-web-clipper/fjhfodkpakmldpbccfeilnophklciifa>

**Firefox Add-ons:** <https://addons.mozilla.org/zh-CN/firefox/addon/jotxt-web-clipper/>

**License:** [GPL-3.0-or-later](LICENSE)

## Install (Chrome, Edge, or Firefox)

### From the Chrome Web Store (Chrome or Edge)

1. Open the [JOTXT Web Clipper listing](https://chromewebstore.google.com/detail/jotxt-web-clipper/fjhfodkpakmldpbccfeilnophklciifa).
2. Choose **Add to Chrome** (Edge also supports installing Chrome extensions) and confirm the permissions.
3. Pin **JOTXT Web Clipper** to the toolbar, then open the extension settings to set your JOTXT **Service URL** and API key.

### From Firefox Add-ons (Firefox)

1. Open [JOTXT Web Clipper on Firefox Add-ons](https://addons.mozilla.org/zh-CN/firefox/addon/jotxt-web-clipper/).
2. Choose **Add to Firefox** and confirm the permissions.
3. Pin **JOTXT Web Clipper** to the toolbar, then open the extension settings to set your JOTXT **Service URL** and API key.

### Temporary Firefox install (development)

1. Start your JOTXT server (for example `./jotxt` or `docker compose up -d`).
2. Open `about:debugging#/runtime/this-firefox` in Firefox.
3. Choose **Load Temporary Add-on** and select `manifest.json` in this `jotxt-extension/` folder.
4. Pin **JOTXT Web Clipper** to the toolbar, then open the extension settings to set your JOTXT **Service URL** and API key.

Temporary add-ons stay active until Firefox restarts. You can also build
`dist/jotxt-extension-0.0.3-firefox.zip` with `tools/sign-extension.sh --zip-only`
(or `.\tools\sign-extension.cmd -ZipOnly` on Windows) and submit it to
[Firefox Add-ons (AMO)](https://addons.mozilla.org/developers/) for signing.
The extension uses the promise-based `browser.*` APIs in Firefox and the
callback-compatible `chrome.*` APIs in Chromium browsers.

### From source (Chrome or Edge development)

1. Start your JOTXT server (for example `./jotxt` or `docker compose up -d`).
2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode**.
4. Choose **Load unpacked** and select this `jotxt-extension/` folder.
5. Pin **JOTXT Web Clipper** to the toolbar.

Updates are picked up by pressing **Reload** on the extension card after files change.

## Beta status

`manifest.json` marks this build as beta with `version_name` (`0.0.3 beta`),
which Chrome shows alongside the numeric version. The popup and options pages
also show a small **BETA** badge, while the extension and store listing name stay
stable as “JOTXT Web Clipper”. To promote a stable store release, remove
`version_name` and bump `version` in `manifest.json`.

## Privacy and store submission

The public privacy policy is at
<https://kaiyuan.github.io/jotxt/privacy.html>. It explains what the extension
reads, where clips go, and what stays on the device. Copy-paste text for every
Chrome Web Store “Privacy practices” field (permissions, single purpose, and data
usage) is in [`CHROME-WEB-STORE.md`](CHROME-WEB-STORE.md).

## Store listing images

Ready-to-upload Chrome Web Store screenshots, the small promotional tile, the
marquee tile, and the 128×128 store icon live in [`promo/`](promo/). The
screenshots use the real popup with demo data, so they show the current beta
build without mock browser chrome.

## Packaging and optional signed updates

`tools/sign-extension.sh` builds clean packages containing only the runtime
files (no `.git`, `tools`, or docs), with browser-specific manifests:

```bash
tools/sign-extension.sh --zip-only
# dist/jotxt-extension-0.0.3.zip          (Chrome Web Store manifest)
# dist/jotxt-extension-0.0.3-firefox.zip  (Firefox MV3 event-page manifest)
```

The script writes a Chrome manifest without Firefox-only keys and a Firefox
manifest with `background.scripts` and `browser_specific_settings.gecko` (and
without Chrome's `version_name`). The bash helper uses `python3` for the JSON
manifest transformation; the PowerShell helper uses built-in JSON support.

The Chrome Web Store dashboard may suggest protecting package updates with your
own key ("Verified CRX Uploads"). **This is optional** — you can publish the ZIP
without it. If you opt in, every later update must be a CRX signed with your
key:

```bash
tools/sign-extension.sh --init-key   # once; writes the private key and the public key
tools/sign-extension.sh --public-key # print/copy dist/jotxt-extension-public.pem
tools/sign-extension.sh              # clean ZIP + signed CRX
# paste dist/jotxt-extension-public.pem into Package → Verified CRX Uploads
```

`--init-key` writes `keys/jotxt-extension.pem` (private) and
`dist/jotxt-extension-public.pem` (public). `--public-key` only rewrites and
prints the public key, so you can copy it into the dashboard without Chrome.
Chrome or Chromium is required only for the final CRX signing step; set
`CHROME_BIN` if it is not on your `PATH`.

Keep the private key offline and backed up. Losing it requires Chrome Web Store
support and can take up to a week to recover. Never commit or upload the private
key; only the public key is shared with the store.

### Windows

#### Package the extension ZIPs (no key or Chrome required)

Open PowerShell in the repository root and run the `.cmd` launcher:

```powershell
.\tools\sign-extension.cmd -ZipOnly
```

This creates both ready-to-upload packages:

- `dist\jotxt-extension-0.0.3.zip` — Chrome / Edge (clean Chrome manifest)
- `dist\jotxt-extension-0.0.3-firefox.zip` — Firefox (MV3 event-page manifest with Gecko ID)

`-ZipOnly` needs only built-in Windows PowerShell/.NET ZIP support: no Python,
OpenSSL, or Chrome installation is required. The `.cmd` launcher runs
PowerShell with `-ExecutionPolicy Bypass`, so it also works when script
execution is disabled by policy. To call the PowerShell script directly:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\sign-extension.ps1 -ZipOnly
```

#### Optional Chrome CRX signing

Besides the two ZIPs, the same helper can print the public key or build a signed
CRX for Chrome Web Store "Verified CRX Uploads":

```powershell
.\tools\sign-extension.cmd -InitKey     # once; creates keys\jotxt-extension.pem + public key
.\tools\sign-extension.cmd -PublicKey   # print dist\jotxt-extension-public.pem
.\tools\sign-extension.cmd              # ZIPs + signed dist\jotxt-extension-0.0.3.crx
```

The CRX signing step applies only to Chrome. It requires the private key and a
local Chrome/Chromium executable; use `-ChromePath` if Chrome is not detected
automatically. The Firefox ZIP is built in the same pass without signing.

Chrome is detected from `PATH`, the registry, and the usual install folders. If
it is not found, pass the executable explicitly:

```powershell
.\tools\sign-extension.cmd -ChromePath "C:\Program Files\Google\Chrome\Application\chrome.exe"
```

**If you already created the key on Linux or macOS, copy
`keys/jotxt-extension.pem` into the Windows checkout (or pass
`-KeyPath "D:\secure\jotxt-extension.pem"`). Do not run `-InitKey` again**, or the
public key will no longer match the one registered in Chrome Web Store. Creating
a new key on Windows needs OpenSSL; Git for Windows includes it, and the script
detects `C:\Program Files\Git\usr\bin\openssl.exe` automatically.

Manual equivalent if you prefer not to use the script:

```powershell
# 1. Make dist\package containing only manifest.json, the JS/HTML/CSS files,
#    and icons/ (the script does this for you).
# 2. Sign it with Chrome. Chrome writes dist\package.crx.
& "C:\Program Files\Google\Chrome\Application\chrome.exe" `
  --pack-extension="$PWD\dist\package" `
  --pack-extension-key="$PWD\keys\jotxt-extension.pem" `
  --user-data-dir="$env:TEMP\jotxt-pack"

# 3. Show the matching public key (Git for Windows includes openssl).
& "C:\Program Files\Git\usr\bin\openssl.exe" rsa `
  -in "$PWD\keys\jotxt-extension.pem" -pubout
```

Close all Chrome windows if packing fails; Chrome refuses to pack while another
instance is using the same profile.

## Configure

Open the extension's **Settings** page (the gear in the popup, or *Details → Extension
options*):

| Field | Meaning |
| --- | --- |
| **Service URL** | Base URL of your JOTXT server, e.g. `http://localhost:58680` or `https://notes.example.com`. A trailing slash is removed automatically. |
| **Username (optional)** | A local display label; it is never sent to the server. |
| **API key** | Create one in JOTXT under **Settings → API**, then paste it here. It is sent as `Authorization: Bearer <key>`. |
| **Language** | English, Simplified Chinese, Traditional Chinese, Japanese, or Korean. The choice is stored locally. |

Press **Test connection** to call `GET /api/extension/v1/me` and confirm the URL and
key. Settings live in the extension's local storage (`chrome.storage.local` in Chromium or `browser.storage.local` in Firefox) under the single key `jotxtSettings`.
The API key is stored locally in your browser profile (not synced by this extension);
treat the browser profile as sensitive and revoke keys you no longer use.

## Use

- Click the toolbar icon to open the popup. The title is prefilled from the tab, and
  the editor is prefilled with the page's main content (capped at 20,000
  characters). A text selection can be chosen explicitly with the segmented control.
- Switch between **Selection** and **Main content** with the segmented control. The
  selection mode is disabled when the page has no selection.
- **Convert to note blocks** is on by default. The extension maps the article's
  tags into JOTXT blocks: headings, paragraphs, bulleted and numbered lists,
  quotes, code, dividers, tables (as text rows), images, and video. It also
  downloads the images, video files, and video posters it can reach and uploads
  them to your JOTXT data folder, so clips keep working when the source page
  changes. Remote files that cannot be fetched (hotlink protection, a size over
  24 MB) stay as links. Editing the text turns conversion off and saves plain
  text instead, so edited text never mixes with stale blocks.
- Edit the title, text, or comma-separated tags (default: `web-clip`), then press
  **Save to JOTXT** (or `Ctrl`/`Cmd` + `Enter`).
- Right-click a page or a text selection for **Save main content to JOTXT** /
  **Save selection to JOTXT**. The background worker uses the same block
  conversion and shows a desktop notification for success or failure.

Saving calls `POST /api/extension/v1/capture` with:

```json
{
  "url": "https://example.com/article",
  "title": "Article title",
  "selection": "selected text, or an empty string",
  "text": "the content that was captured",
  "blocks": [
    {"type": "heading1", "text": "Section", "props": {}},
    {"type": "bullet", "text": "First point", "props": {}},
    {"type": "image", "text": "Caption", "props": {"src": "/media/usr_…/photo.png", "alt": "…", "width": 1200, "height": 800}},
    {"type": "video", "text": "", "props": {"src": "/media/usr_…/clip.mp4", "poster": "/media/usr_…/poster.jpg"}}
  ],
  "mode": "page",
  "background": "#ffffff",
  "color": "#171717",
  "tags": ["web-clip"],
  "folderId": "fold_optional"
}
```

Media is first sent to `POST /api/extension/v1/media` as multipart form data.
The server sniffs the content type, accepts common image and video formats up to
32 MB, stores the file under the signed-in user's folder in `data/files`, and
returns a `/media/…` URL. The capture endpoint validates block types and media
URLs again before saving. Clips that predate block conversion, or API clients
that still send `html`, continue to be stored as a sanitized web-clip block.

## Permissions

| Permission | Why it is needed |
| --- | --- |
| `storage` | Save the service URL, API key, language, and default tags locally. |
| `activeTab` | Read the current tab only after you click the extension or use its context menu. |
| `scripting` | Inject the readable-text and styled-HTML extractor into the active tab. |
| `contextMenus` | Add the two right-click capture actions. |
| `notifications` | Report background capture success or failure. |
| `host_permissions` (`http://*/*`, `https://*/*`) | Talk to a self-hosted JOTXT server at any URL you configure, read pages you choose to clip, and download the images and video those pages reference. |

The extension has no analytics, no remote code, no CDN assets, and no cookies. It
only sends a capture when you explicitly save, and only to the Service URL you set.
Clip content is not sent anywhere else.

## Files

```
jotxt-extension/
├── manifest.json      cross-browser MV3 manifest (Chrome service worker + Firefox event page)
├── popup.html/css/js  toolbar popup and page extraction
├── options.html/css/js settings, API key, test connection
├── background.js      context menus + notifications (service worker / Firefox event page)
├── common.js          settings, promise/callback API shim, extraction, media import
├── i18n.js            five-language dictionary and language detection
├── icons/             SVG source plus 16/48/128 PNGs
├── tools/             clean Chrome/Firefox packages and optional CRX signing helper
└── README.md
```

## License

JOTXT Web Clipper is free software licensed under the **GNU General Public
License, version 3 or later** (GPL-3.0-or-later). You may redistribute and/or
modify it under the terms of the GNU General Public License as published by the
Free Software Foundation, either version 3 of the License, or (at your option)
any later version.

See [`LICENSE`](LICENSE) for the complete license text and [`NOTICE`](NOTICE)
for the copyright notice. Third-party dependencies and bundled assets remain
under their respective licenses.

## Troubleshooting

- **“Could not read this page”** — browser-internal pages (`chrome://`, `about:`,
  the extension store, other extensions) cannot be scripted. Use a regular http(s) page.
- **Connection failed / HTTP 401** — recheck the API key in Settings. The key is
  validated with `/api/extension/v1/me`.
- **Network error** — confirm the server is running and that the Service URL has the
  right scheme and port. The JOTXT extension endpoints must allow CORS from any
  origin; if you proxy JOTXT, forward the `Authorization` header and do not strip
  CORS response headers.
- **Firefox removes the extension after restarting** — that is expected for a
  temporary add-on loaded from `about:debugging`. Use the Firefox ZIP and AMO
  signing for a persistent installation.
- **Nothing is clipped from a JavaScript app** — the extractor reads rendered text.
  Select the text manually and use **Selection**, or give the page a moment to load
  before opening the popup.
- **Wrong language** — use the language selector in the popup or options page. It is
  stored per browser profile; it does not change the language of your notes.
