# Chrome Web Store submission notes

The Chrome Web Store does not read permission justifications from `manifest.json`.
Open the item in the Developer Dashboard, go to **Privacy practices**
(隱私權實務規範), paste the text below into the matching fields, then click
**Save draft** (儲存草稿). The validation messages clear after the draft is saved.

**Live listing:** <https://chromewebstore.google.com/detail/jotxt-web-clipper/fjhfodkpakmldpbccfeilnophklciifa>

- **Privacy policy URL:** `https://kaiyuan.github.io/jotxt/privacy.html`
- **Single purpose:** clip a page's main content or a text selection into the
  user's own self-hosted JOTXT workspace.
- **Remote code:** No. All JavaScript ships in the extension package.

## Permission justifications (English)

### activeTab

The extension reads the active tab only after the user clicks the toolbar icon
or uses the context menu. `activeTab` grants that temporary access so the popup
can read the page title, URL, and article content the user chose to clip. The
extension does not read other tabs or browse in the background.

### scripting

When the user asks to clip a page, the extension injects its extractor into that
tab to read headings, paragraphs, lists, quotes, code, tables, and media URLs and
convert them into JOTXT note blocks. Injection happens only after a user action.

### storage

`chrome.storage.local` stores the user's JOTXT server URL, API key, interface
language, default tags, and default folder so the settings survive restarts.
The API key stays in the browser profile, is not synced by the extension, and is
sent only to the JOTXT server the user configured.

### contextMenus

Adds “Save page to JOTXT” and “Save selection to JOTXT” to the page context menu
so the user can clip without opening the popup.

### notifications

Shows a desktop notification when a context-menu capture finishes or fails.
There is no popup open at that point, so a notification is the only way to report
the result.

### Website access / host permissions

JOTXT is self-hosted and can run on any domain, and the user may clip any public
page they are reading. The extension therefore needs to read the page the user
chooses and download the images and video that page references, then send the
clip only to the server URL in the user's settings. It does not scan or collect
data from other sites in the background.

## Single purpose (English)

JOTXT Web Clipper saves the page or selected text the user is reading into their
own self-hosted JOTXT workspace, converting it into note blocks and importing
referenced media.

## Data usage (English)

The extension handles two categories:

- **Website content** — page URL, title, article text or selection, page
  structure, and media URLs. Read only when the user invokes the extension and
  sent only to the user's own JOTXT server.
- **Authentication information** — the JOTXT API key the user creates. Stored
  locally in `chrome.storage.local` and sent only to the user's own server; the
  developer never receives it.

No analytics, advertising, tracking, telemetry, or sale of data. No human review
of user data by the developer. The extension does not collect health, financial,
location, web history, user activity, or personal communications data. Removing
the extension or clearing its storage deletes the local settings; notes on the
JOTXT server are controlled and deleted by the user.

## 權限用途說明（繁體中文）

### activeTab

只有在使用者點擊工具列圖示或使用右鍵選單後，擴充功能才會讀取目前作用中的分頁。此權限用於取得使用者選擇剪藏之頁面的標題、網址與正文內容；不會讀取其他分頁，也不會在背景瀏覽網頁。

### scripting

當使用者要求剪藏時，擴充功能會將內容擷取程式注入該分頁，讀取標題、段落、清單、引用、程式碼、表格與媒體網址，並轉換為 JOTXT 筆記區塊。注入僅在使用者主動操作後發生。

### storage

使用 `chrome.storage.local` 在使用者裝置上保存 JOTXT 伺服器網址、API 金鑰、介面語言、預設標籤與預設資料夾，以便重新開啟擴充功能時沿用設定。API 金鑰只保存在瀏覽器設定檔中，不會由擴充功能同步，且只會傳送給使用者自行設定的 JOTXT 伺服器。

### contextMenus

在網頁右鍵選單加入「儲存頁面至 JOTXT」與「儲存選取範圍至 JOTXT」，讓使用者不必開啟彈出視窗即可剪藏頁面或選取文字。

### notifications

使用右鍵選單在背景下完成剪藏時，以桌面通知告知成功或失敗。此時沒有開啟的彈出視窗，通知是回報結果的唯一方式。

### 網站存取權限

JOTXT 為自架服務，可安裝在任何網域，使用者也可能剪藏任何公開網頁。因此擴充功能需要讀取使用者主動選擇的頁面，並下載該頁面引用的圖片與影片，再僅傳送到使用者設定中的 JOTXT 伺服器網址。擴充功能不會在背景掃描或收集其他網站的資料。

## 單一用途（繁體中文）

JOTXT Web Clipper 將使用者正在閱讀的網頁或選取文字，轉換為筆記區塊並儲存到使用者自行架設的 JOTXT 工作區，同時匯入頁面引用的媒體。

## 資料使用情形（繁體中文）

本擴充功能處理兩類資料：

- **網站內容** — 頁面網址、標題、正文或選取文字、頁面結構與媒體網址。僅在使用者主動使用擴充功能時讀取，且僅傳送到使用者自行架設的 JOTXT 伺服器。
- **驗證資訊** — 使用者自行建立的 JOTXT API 金鑰。保存在本機 `chrome.storage.local`，且僅傳送到使用者自己的伺服器；開發者不會收到。

沒有分析、廣告、追蹤、遙測或資料販售，開發者不會人工審閱使用者資料。不收集健康、財務、位置、瀏覽紀錄、使用者活動或個人通訊資料。移除擴充功能或清除其儲存空間會刪除本機設定；JOTXT 伺服器上的筆記由使用者自行控制與刪除。

## Optional: Verified CRX Uploads

The dashboard notice “為進一步提升安全性，你可能要使用自己的金鑰，更新已簽署的項目”
points to [Verified CRX Uploads](https://developer.chrome.com/docs/webstore/update#protect-package-updates).
It is **optional** and is not required to publish the item. Enable it only if you
want every future update to be signed with a key you control, so a compromised
Google account cannot push an update by itself.

```bash
tools/sign-extension.sh --init-key   # once; creates the private and public keys
tools/sign-extension.sh --public-key # print dist/jotxt-extension-public.pem
tools/sign-extension.sh              # clean ZIP + signed dist/jotxt-extension-<version>.crx
```

`--init-key` creates `keys/jotxt-extension.pem` (private) and
`dist/jotxt-extension-public.pem` (public). If the public key file is missing
later, `--public-key` regenerates and prints it without needing Chrome. Chrome
or Chromium is only required for the final CRX signing step.

On Windows, use the PowerShell script or its `.cmd` launcher:

```powershell
.\tools\sign-extension.cmd -PublicKey
.\tools\sign-extension.cmd -ZipOnly
.\tools\sign-extension.cmd
```

If the private key was created on Linux or macOS, copy
`keys/jotxt-extension.pem` to the Windows checkout first (or pass
`-KeyPath "D:\secure\jotxt-extension.pem"`). Do **not** run `-InitKey` again,
because a new key would no longer match the public key registered in the store.
Creating a key on Windows requires OpenSSL; Git for Windows provides it and the
script finds `C:\Program Files\Git\usr\bin\openssl.exe` automatically.

Then:

1. Open **Package → Verified CRX Uploads → Opt In**.
2. Paste the contents of `dist/jotxt-extension-public.pem` as the public key.
3. From then on, upload `dist/jotxt-extension-<version>.crx` with **Upload New
   Package** instead of a ZIP.

Keep the private key offline and backed up. Losing it requires Chrome Web Store
support and can take up to a week to recover. Never commit the private key;
`.gitignore` already excludes `*.pem`, `*.key`, `/dist/`, and `/keys/`.

## Store listing images

Ready-to-upload assets are in [`promo/`](promo/). Upload them in this order:

| File | Size | Slot |
| --- | --- | --- |
| `screenshot-1-save-the-web.png` | 1280×800 | Screenshot 1 |
| `screenshot-2-structured-blocks.png` | 1280×800 | Screenshot 2 |
| `screenshot-3-private-by-design.png` | 1280×800 | Screenshot 3 |
| `screenshot-4-selection-mode.png` | 1280×800 | Screenshot 4 |
| `small-promo-tile-440x280.png` | 440×280 | Small promo tile |
| `marquee-1400x560.png` | 1400×560 | Marquee promo tile |
| `store-icon-128.png` | 128×128 | Store icon |

The screenshots show the real popup with demo data and a fictional article.
Update them whenever the popup layout, feature set, or beta marker changes.

## Checklist

1. Open **Developer Dashboard → your item → Privacy practices**.
2. Paste each justification into its field.
3. Fill **Single purpose**.
4. Select **Website content** and **Authentication information** under data types.
5. Certify the data-use statements (no sale, no unrelated use, no credit checks).
6. Set **Remote code** to **No**.
7. Enter the privacy policy URL above.
8. Click **Save draft**, then submit the item for review.
9. Upload the screenshots, promo tiles, and store icon from `promo/`.
10. If you opted into Verified CRX Uploads, upload the signed `.crx` instead of
    the `.zip` for every update.
