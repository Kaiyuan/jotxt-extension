# JOTXT Web Clipper

A Manifest V3 extension for Chrome and Edge that clips the page you are reading,
or just your selected text, into a self-hosted [JOTXT](https://github.com/Kaiyuan/jotxt) workspace.
There is no build step and no external dependency: load the folder as-is.

**License:** [GPL-3.0-or-later](LICENSE)

## Install (Chrome or Edge)

1. Start your JOTXT server (for example `./jotxt` or `docker compose up -d`).
2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode**.
4. Choose **Load unpacked** and select this `jotxt-extension/` folder.
5. Pin **JOTXT Web Clipper** to the toolbar.

Updates are picked up by pressing **Reload** on the extension card after files change.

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
key. Settings live in `chrome.storage.local` under the single key `jotxtSettings`.
The API key is stored locally in your browser profile (not synced by this extension);
treat the browser profile as sensitive and revoke keys you no longer use.

## Use

- Click the toolbar icon to open the popup. The title is prefilled from the tab, and
  the editor is prefilled with your selection or, if nothing is selected, readable
  article text (capped at 20,000 characters).
- Switch between **Selection** and **Full page** with the segmented control. The
  selection mode is disabled when the page has no selection.
- **Keep page styling** is on by default. The extension captures a sanitized HTML
  snapshot with the page's fonts, colors, margins, lists, tables, code, and images,
  and JOTXT renders it as a web-clip block. Editing the text turns styling off so
  the note never mixes edited text with the original snapshot.
- Edit the title, text, or comma-separated tags (default: `web-clip`), then press
  **Save to JOTXT** (or `Ctrl`/`Cmd` + `Enter`).
- Right-click a page or a text selection for **Save page to JOTXT** /
  **Save selection to JOTXT**. The background worker posts the styled clip and
  shows a desktop notification for success or failure.

Saving calls `POST /api/extension/v1/capture` with:

```json
{
  "url": "https://example.com/article",
  "title": "Article title",
  "selection": "selected text, or an empty string",
  "text": "the content that was captured",
  "html": "sanitized styled HTML snapshot",
  "mode": "page",
  "background": "#ffffff",
  "color": "#171717",
  "tags": ["web-clip"],
  "folderId": "fold_optional"
}
```

The server re-sanitizes `html` before storage. It keeps semantic tags and a
conservative set of inline styles, and removes scripts, event handlers, forms,
iframes, SVG, unsafe URLs, positioning, and CSS that could load remote code.
Clipped pages may include remote images; their hosts can see that the note was
opened, so treat clips like any other web content.

## Permissions

| Permission | Why it is needed |
| --- | --- |
| `storage` | Save the service URL, API key, language, and default tags locally. |
| `activeTab` | Read the current tab only after you click the extension or use its context menu. |
| `scripting` | Inject the readable-text and styled-HTML extractor into the active tab. |
| `contextMenus` | Add the two right-click capture actions. |
| `notifications` | Report background capture success or failure. |
| `host_permissions` (`http://*/*`, `https://*/*`) | Talk to a self-hosted JOTXT server at any URL you configure, and read pages you choose to clip. |

The extension has no analytics, no remote code, no CDN assets, and no cookies. It
only sends a capture when you explicitly save, and only to the Service URL you set.
Clip content is not sent anywhere else.

## Files

```
jotxt-extension/
├── manifest.json      MV3 manifest
├── popup.html/css/js  toolbar popup and page extraction
├── options.html/css/js settings, API key, test connection
├── background.js      context menus + notifications service worker
├── common.js          settings, URL normalization, readable-text extractor
├── i18n.js            five-language dictionary and language detection
├── icons/             SVG source plus 16/48/128 PNGs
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

- **“Could not read this page”** — browser-internal pages (`chrome://`, the Web
  Store, other extensions) cannot be scripted. Use a regular http(s) page.
- **Connection failed / HTTP 401** — recheck the API key in Settings. The key is
  validated with `/api/extension/v1/me`.
- **Network error** — confirm the server is running and that the Service URL has the
  right scheme and port. The JOTXT extension endpoints must allow CORS from any
  origin; if you proxy JOTXT, forward the `Authorization` header and do not strip
  CORS response headers.
- **Nothing is clipped from a JavaScript app** — the extractor reads rendered text.
  Select the text manually and use **Selection**, or give the page a moment to load
  before opening the popup.
- **Wrong language** — use the language selector in the popup or options page. It is
  stored per browser profile; it does not change the language of your notes.
