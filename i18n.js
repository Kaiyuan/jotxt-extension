/*
 * Small, dependency-free localization layer for the JOTXT Web Clipper.
 * Loaded as a classic script by popup/options pages and with importScripts()
 * by the background service worker.
 */
(function (global) {
  "use strict";

  var LANGUAGES = [
    { code: "en", label: "English" },
    { code: "zh-Hans", label: "简体中文" },
    { code: "zh-Hant", label: "繁體中文" },
    { code: "ja", label: "日本語" },
    { code: "ko", label: "한국어" }
  ];

  var STRINGS = {
    en: {
      appName: "JOTXT Web Clipper",
      popupSubtitle: "Save the page's main content",
      optionsSubtitle: "Connect the clipper to your JOTXT server.",
      languageLabel: "Language",
      connectionChecking: "Checking connection…",
      connectionConnected: "Connected",
      connectionConnectedAs: "Connected as {name}",
      connectionNotConfigured: "Add your API key in Settings",
      connectionFailed: "Not connected (HTTP {status})",
      connectionOffline: "Cannot reach JOTXT",
      titleLabel: "Title",
      titlePlaceholder: "Page title",
      contentLabel: "Content",
      captureModeLabel: "Capture mode",
      modeSelection: "Selection",
      modePage: "Main content",
      modeSelectionEmpty: "No text is selected on this page. Showing the main content.",
      convertBlocks: "Convert to note blocks",
      convertBlocksHint: "Headings, lists, images, and video become note blocks. Turns off when you edit the text.",
      plainTextOnEdit: "The text was edited, so this clip will be saved as plain text.",
      readingPage: "Reading page…",
      tagsLabel: "Tags",
      folderLabel: "Folder",
      folderNone: "No folder",
      tagsPlaceholder: "web-clip, reading",
      charCount: "{count} / {max} characters",
      save: "Save to JOTXT",
      saving: "Saving…",
      saved: "Saved to JOTXT.",
      settings: "Settings",
      statusReady: "Ready",
      errorServiceUrl: "Add a valid service URL in Settings.",
      errorApiKey: "Add your API key in Settings.",
      errorTitle: "Give this clip a title.",
      errorEmpty: "There is nothing to save.",
      errorCapturing: "Could not read this page. Try a regular web page.",
      errorHttp: "Request failed (HTTP {status}).",
      errorNetwork: "Network error. Check the service URL and connection.",
      optionsTitle: "JOTXT Web Clipper Settings",
      serviceUrlLabel: "Service URL",
      serviceUrlHint: "Base URL of your JOTXT server, for example http://localhost:58680.",
      usernameLabel: "Username (optional)",
      usernameHint: "Only used as a label in this extension.",
      apiKeyLabel: "API key",
      apiKeyHint: "Create an API key in JOTXT → Settings, then paste it here.",
      showKey: "Show",
      hideKey: "Hide",
      saveSettings: "Save settings",
      savedSettings: "Settings saved.",
      testConnection: "Test connection",
      testing: "Testing…",
      testSuccess: "Connected to JOTXT.",
      testSuccessUser: "Connected as {username}.",
      testSuccessUserEmail: "Connected as {username} ({email}).",
      testUnauthorized: "The API key was rejected (HTTP {status}).",
      testFailed: "Connection failed: {message}",
      back: "Back",
      openApp: "Open JOTXT",
      quickStartTitle: "Connect in three steps",
      quickStartStep1: "Run JOTXT and create an API key under Settings → API.",
      quickStartStep2: "Paste the server URL and API key above, then save.",
      quickStartStep3: "Click the toolbar icon on any page to clip it.",
      menuSaveSelection: "Save selection to JOTXT",
      menuSavePage: "Save main content to JOTXT",
      notifySavedTitle: "Saved to JOTXT",
      notifySavedBody: "“{title}” was clipped.",
      notifyFailedTitle: "Could not save to JOTXT",
      notifyFailedBody: "{message}",
      notifyNotConfiguredTitle: "JOTXT is not configured",
      notifyNotConfiguredBody: "Add your service URL and API key in the extension settings.",
      notifyNoContentTitle: "Nothing to save",
      notifyNoContentBody: "Select some text or try another page."
    },
    "zh-Hans": {
      appName: "JOTXT 网页剪藏",
      popupSubtitle: "保存正在阅读页面的主要内容",
      optionsSubtitle: "将剪藏工具连接到你的 JOTXT 服务器。",
      languageLabel: "语言",
      connectionChecking: "正在检查连接…",
      connectionConnected: "已连接",
      connectionConnectedAs: "已连接：{name}",
      connectionNotConfigured: "请在设置中添加 API 密钥",
      connectionFailed: "未连接（HTTP {status}）",
      connectionOffline: "无法连接 JOTXT",
      titleLabel: "标题",
      titlePlaceholder: "页面标题",
      contentLabel: "内容",
      captureModeLabel: "采集模式",
      modeSelection: "选中内容",
      modePage: "正文内容",
      modeSelectionEmpty: "当前页面没有选中文本，已显示正文内容。",
      convertBlocks: "转换为笔记块",
      convertBlocksHint: "标题、列表、图片和视频会转换为笔记块。编辑文字后将自动关闭。",
      plainTextOnEdit: "文字已被编辑，本次剪藏将保存为纯文本。",
      readingPage: "正在读取页面…",
      tagsLabel: "标签",
      folderLabel: "文件夹",
      folderNone: "不放入文件夹",
      tagsPlaceholder: "网页摘录, 阅读",
      charCount: "{count} / {max} 字符",
      save: "保存到 JOTXT",
      saving: "正在保存…",
      saved: "已保存到 JOTXT。",
      settings: "设置",
      statusReady: "就绪",
      errorServiceUrl: "请在设置中填写有效的服务地址。",
      errorApiKey: "请在设置中添加 API 密钥。",
      errorTitle: "请为这条剪藏填写标题。",
      errorEmpty: "没有可保存的内容。",
      errorCapturing: "无法读取此页面，请尝试普通网页。",
      errorHttp: "请求失败（HTTP {status}）。",
      errorNetwork: "网络错误，请检查服务地址和连接。",
      optionsTitle: "JOTXT 网页剪藏设置",
      serviceUrlLabel: "服务地址",
      serviceUrlHint: "JOTXT 服务器的基础地址，例如 http://localhost:58680。",
      usernameLabel: "用户名（可选）",
      usernameHint: "仅作为此扩展中的显示标签。",
      apiKeyLabel: "API 密钥",
      apiKeyHint: "在 JOTXT → 设置中创建 API 密钥，然后粘贴到这里。",
      showKey: "显示",
      hideKey: "隐藏",
      saveSettings: "保存设置",
      savedSettings: "设置已保存。",
      testConnection: "测试连接",
      testing: "正在测试…",
      testSuccess: "已成功连接到 JOTXT。",
      testSuccessUser: "已连接：{username}。",
      testSuccessUserEmail: "已连接：{username}（{email}）。",
      testUnauthorized: "API 密钥被拒绝（HTTP {status}）。",
      testFailed: "连接失败：{message}",
      back: "返回",
      openApp: "打开 JOTXT",
      quickStartTitle: "三步完成连接",
      quickStartStep1: "运行 JOTXT，在“设置 → API”中创建 API 密钥。",
      quickStartStep2: "在上方粘贴服务器地址和 API 密钥，然后保存。",
      quickStartStep3: "在任意页面点击工具栏图标即可剪藏。",
      menuSaveSelection: "保存选中内容到 JOTXT",
      menuSavePage: "保存正文内容到 JOTXT",
      notifySavedTitle: "已保存到 JOTXT",
      notifySavedBody: "“{title}”已剪藏。",
      notifyFailedTitle: "无法保存到 JOTXT",
      notifyFailedBody: "{message}",
      notifyNotConfiguredTitle: "JOTXT 尚未配置",
      notifyNotConfiguredBody: "请在扩展设置中添加服务地址和 API 密钥。",
      notifyNoContentTitle: "没有可保存的内容",
      notifyNoContentBody: "请选中一些文本或尝试其他页面。"
    },
    "zh-Hant": {
      appName: "JOTXT 網頁擷取",
      popupSubtitle: "儲存正在閱讀頁面的主要內容",
      optionsSubtitle: "將擷取工具連接到你的 JOTXT 伺服器。",
      languageLabel: "語言",
      connectionChecking: "正在檢查連線…",
      connectionConnected: "已連線",
      connectionConnectedAs: "已連線：{name}",
      connectionNotConfigured: "請在設定中新增 API 金鑰",
      connectionFailed: "未連線（HTTP {status}）",
      connectionOffline: "無法連線 JOTXT",
      titleLabel: "標題",
      titlePlaceholder: "頁面標題",
      contentLabel: "內容",
      captureModeLabel: "擷取模式",
      modeSelection: "選取範圍",
      modePage: "正文內容",
      modeSelectionEmpty: "目前頁面沒有選取文字，已顯示正文內容。",
      convertBlocks: "轉換為筆記區塊",
      convertBlocksHint: "標題、清單、圖片和影片會轉換為筆記區塊。編輯文字後將自動關閉。",
      plainTextOnEdit: "文字已被編輯，本次剪藏將儲存為純文字。",
      readingPage: "正在讀取頁面…",
      tagsLabel: "標籤",
      folderLabel: "資料夾",
      folderNone: "不放入資料夾",
      tagsPlaceholder: "網頁摘錄, 閱讀",
      charCount: "{count} / {max} 字元",
      save: "儲存到 JOTXT",
      saving: "正在儲存…",
      saved: "已儲存到 JOTXT。",
      settings: "設定",
      statusReady: "就緒",
      errorServiceUrl: "請在設定中填寫有效的服務網址。",
      errorApiKey: "請在設定中新增 API 金鑰。",
      errorTitle: "請為這則擷取填寫標題。",
      errorEmpty: "沒有可儲存的內容。",
      errorCapturing: "無法讀取此頁面，請嘗試一般網頁。",
      errorHttp: "請求失敗（HTTP {status}）。",
      errorNetwork: "網路錯誤，請檢查服務網址和連線。",
      optionsTitle: "JOTXT 網頁擷取設定",
      serviceUrlLabel: "服務網址",
      serviceUrlHint: "JOTXT 伺服器的基礎網址，例如 http://localhost:58680。",
      usernameLabel: "使用者名稱（選填）",
      usernameHint: "僅作為此擴充功能中的顯示標籤。",
      apiKeyLabel: "API 金鑰",
      apiKeyHint: "在 JOTXT → 設定中建立 API 金鑰，然後貼到這裡。",
      showKey: "顯示",
      hideKey: "隱藏",
      saveSettings: "儲存設定",
      savedSettings: "設定已儲存。",
      testConnection: "測試連線",
      testing: "正在測試…",
      testSuccess: "已成功連線到 JOTXT。",
      testSuccessUser: "已連線：{username}。",
      testSuccessUserEmail: "已連線：{username}（{email}）。",
      testUnauthorized: "API 金鑰遭到拒絕（HTTP {status}）。",
      testFailed: "連線失敗：{message}",
      back: "返回",
      openApp: "開啟 JOTXT",
      quickStartTitle: "三步完成連線",
      quickStartStep1: "執行 JOTXT，在「設定 → API」中建立 API 金鑰。",
      quickStartStep2: "在上方貼上伺服器網址和 API 金鑰，然後儲存。",
      quickStartStep3: "在任意頁面點擊工具列圖示即可擷取。",
      menuSaveSelection: "儲存選取範圍到 JOTXT",
      menuSavePage: "儲存正文內容到 JOTXT",
      notifySavedTitle: "已儲存到 JOTXT",
      notifySavedBody: "「{title}」已擷取。",
      notifyFailedTitle: "無法儲存到 JOTXT",
      notifyFailedBody: "{message}",
      notifyNotConfiguredTitle: "JOTXT 尚未設定",
      notifyNotConfiguredBody: "請在擴充功能設定中新增服務網址和 API 金鑰。",
      notifyNoContentTitle: "沒有可儲存的內容",
      notifyNoContentBody: "請選取一些文字或嘗試其他頁面。"
    },
    ja: {
      appName: "JOTXT Web クリッパー",
      popupSubtitle: "読んでいるページの本文を保存",
      optionsSubtitle: "クリッパーを JOTXT サーバーに接続します。",
      languageLabel: "言語",
      connectionChecking: "接続を確認中…",
      connectionConnected: "接続済み",
      connectionConnectedAs: "{name} として接続",
      connectionNotConfigured: "設定で API キーを追加してください",
      connectionFailed: "未接続（HTTP {status}）",
      connectionOffline: "JOTXT に接続できません",
      titleLabel: "タイトル",
      titlePlaceholder: "ページタイトル",
      contentLabel: "内容",
      captureModeLabel: "取り込みモード",
      modeSelection: "選択範囲",
      modePage: "本文",
      modeSelectionEmpty: "このページではテキストが選択されていません。本文を表示しています。",
      convertBlocks: "ノートブロックに変換",
      convertBlocksHint: "見出し、リスト、画像、動画をノートブロックに変換します。テキストを編集するとオフになります。",
      plainTextOnEdit: "テキストを編集したため、このクリップはプレーンテキストで保存されます。",
      readingPage: "ページを読み取り中…",
      tagsLabel: "タグ",
      folderLabel: "フォルダー",
      folderNone: "フォルダーなし",
      tagsPlaceholder: "web-clip, あとで読む",
      charCount: "{count} / {max} 文字",
      save: "JOTXT に保存",
      saving: "保存中…",
      saved: "JOTXT に保存しました。",
      settings: "設定",
      statusReady: "準備完了",
      errorServiceUrl: "設定で有効なサービス URL を入力してください。",
      errorApiKey: "設定で API キーを追加してください。",
      errorTitle: "このクリップにタイトルを付けてください。",
      errorEmpty: "保存する内容がありません。",
      errorCapturing: "このページを読み取れませんでした。通常の Web ページでお試しください。",
      errorHttp: "リクエストに失敗しました（HTTP {status}）。",
      errorNetwork: "ネットワークエラーです。サービス URL と接続を確認してください。",
      optionsTitle: "JOTXT Web クリッパー設定",
      serviceUrlLabel: "サービス URL",
      serviceUrlHint: "JOTXT サーバーのベース URL（例: http://localhost:58680）。",
      usernameLabel: "ユーザー名（任意）",
      usernameHint: "この拡張機能内の表示ラベルとしてのみ使用されます。",
      apiKeyLabel: "API キー",
      apiKeyHint: "JOTXT → 設定で API キーを作成し、ここに貼り付けます。",
      showKey: "表示",
      hideKey: "非表示",
      saveSettings: "設定を保存",
      savedSettings: "設定を保存しました。",
      testConnection: "接続テスト",
      testing: "テスト中…",
      testSuccess: "JOTXT に接続しました。",
      testSuccessUser: "{username} として接続しました。",
      testSuccessUserEmail: "{username}（{email}）として接続しました。",
      testUnauthorized: "API キーが拒否されました（HTTP {status}）。",
      testFailed: "接続に失敗しました: {message}",
      back: "戻る",
      openApp: "JOTXT を開く",
      quickStartTitle: "3 ステップで接続",
      quickStartStep1: "JOTXT を起動し、「設定 → API」で API キーを作成します。",
      quickStartStep2: "上にサーバー URL と API キーを貼り付けて保存します。",
      quickStartStep3: "任意のページでツールバーのアイコンをクリックしてクリップします。",
      menuSaveSelection: "選択範囲を JOTXT に保存",
      menuSavePage: "本文を JOTXT に保存",
      notifySavedTitle: "JOTXT に保存しました",
      notifySavedBody: "「{title}」をクリップしました。",
      notifyFailedTitle: "JOTXT に保存できませんでした",
      notifyFailedBody: "{message}",
      notifyNotConfiguredTitle: "JOTXT が設定されていません",
      notifyNotConfiguredBody: "拡張機能の設定でサービス URL と API キーを追加してください。",
      notifyNoContentTitle: "保存する内容がありません",
      notifyNoContentBody: "テキストを選択するか、別のページでお試しください。"
    },
    ko: {
      appName: "JOTXT 웹 클리퍼",
      popupSubtitle: "읽고 있는 페이지의 본문을 저장하세요",
      optionsSubtitle: "클리퍼를 JOTXT 서버에 연결합니다.",
      languageLabel: "언어",
      connectionChecking: "연결 확인 중…",
      connectionConnected: "연결됨",
      connectionConnectedAs: "{name}(으)로 연결됨",
      connectionNotConfigured: "설정에서 API 키를 추가하세요",
      connectionFailed: "연결되지 않음 (HTTP {status})",
      connectionOffline: "JOTXT에 연결할 수 없습니다",
      titleLabel: "제목",
      titlePlaceholder: "페이지 제목",
      contentLabel: "내용",
      captureModeLabel: "캡처 모드",
      modeSelection: "선택 영역",
      modePage: "본문",
      modeSelectionEmpty: "이 페이지에서 선택된 텍스트가 없습니다. 본문을 표시합니다.",
      convertBlocks: "노트 블록으로 변환",
      convertBlocksHint: "제목, 목록, 이미지, 동영상을 노트 블록으로 변환합니다. 텍스트를 편집하면 자동으로 꺼집니다.",
      plainTextOnEdit: "텍스트를 편집했으므로 이 클립은 일반 텍스트로 저장됩니다.",
      readingPage: "페이지 읽는 중…",
      tagsLabel: "태그",
      folderLabel: "폴더",
      folderNone: "폴더 없음",
      tagsPlaceholder: "web-clip, 읽기",
      charCount: "{count} / {max}자",
      save: "JOTXT에 저장",
      saving: "저장 중…",
      saved: "JOTXT에 저장했습니다.",
      settings: "설정",
      statusReady: "준비됨",
      errorServiceUrl: "설정에서 올바른 서비스 URL을 입력하세요.",
      errorApiKey: "설정에서 API 키를 추가하세요.",
      errorTitle: "이 클립에 제목을 입력하세요.",
      errorEmpty: "저장할 내용이 없습니다.",
      errorCapturing: "이 페이지를 읽을 수 없습니다. 일반 웹 페이지에서 시도하세요.",
      errorHttp: "요청 실패 (HTTP {status}).",
      errorNetwork: "네트워크 오류입니다. 서비스 URL과 연결을 확인하세요.",
      optionsTitle: "JOTXT 웹 클리퍼 설정",
      serviceUrlLabel: "서비스 URL",
      serviceUrlHint: "JOTXT 서버의 기본 URL입니다. 예: http://localhost:58680.",
      usernameLabel: "사용자 이름 (선택)",
      usernameHint: "이 확장 프로그램의 표시 이름으로만 사용됩니다.",
      apiKeyLabel: "API 키",
      apiKeyHint: "JOTXT → 설정에서 API 키를 만든 뒤 여기에 붙여넣으세요.",
      showKey: "표시",
      hideKey: "숨기기",
      saveSettings: "설정 저장",
      savedSettings: "설정을 저장했습니다.",
      testConnection: "연결 테스트",
      testing: "테스트 중…",
      testSuccess: "JOTXT에 연결했습니다.",
      testSuccessUser: "{username}(으)로 연결했습니다.",
      testSuccessUserEmail: "{username} ({email})(으)로 연결했습니다.",
      testUnauthorized: "API 키가 거부되었습니다 (HTTP {status}).",
      testFailed: "연결 실패: {message}",
      back: "뒤로",
      openApp: "JOTXT 열기",
      quickStartTitle: "세 단계로 연결",
      quickStartStep1: "JOTXT를 실행하고 설정 → API에서 API 키를 만드세요.",
      quickStartStep2: "위에 서버 URL과 API 키를 붙여넣고 저장하세요.",
      quickStartStep3: "아무 페이지에서 도구 모음 아이콘을 클릭하여 클립하세요.",
      menuSaveSelection: "선택 영역을 JOTXT에 저장",
      menuSavePage: "본문을 JOTXT에 저장",
      notifySavedTitle: "JOTXT에 저장됨",
      notifySavedBody: "“{title}”을(를) 클립했습니다.",
      notifyFailedTitle: "JOTXT에 저장할 수 없습니다",
      notifyFailedBody: "{message}",
      notifyNotConfiguredTitle: "JOTXT가 설정되지 않았습니다",
      notifyNotConfiguredBody: "확장 프로그램 설정에서 서비스 URL과 API 키를 추가하세요.",
      notifyNoContentTitle: "저장할 내용이 없습니다",
      notifyNoContentBody: "텍스트를 선택하거나 다른 페이지에서 시도하세요."
    }
  };

  function normalizeLanguage(tag) {
    var value = String(tag || "").toLowerCase();
    if (value.indexOf("zh") === 0) {
      return /hant|tw|hk|mo/.test(value) ? "zh-Hant" : "zh-Hans";
    }
    if (value.indexOf("ja") === 0) return "ja";
    if (value.indexOf("ko") === 0) return "ko";
    return "en";
  }

  function detectLanguage() {
    var tag = "";
    try {
      var api = null;
      if (typeof browser !== "undefined" && browser.i18n) api = browser;
      else if (typeof chrome !== "undefined" && chrome.i18n) api = chrome;
      if (api && api.i18n && api.i18n.getUILanguage) {
        var value = api.i18n.getUILanguage();
        if (typeof value === "string") tag = value;
      }
    } catch (error) {
      tag = "";
    }
    if (!tag && typeof navigator !== "undefined") {
      tag = navigator.language || (navigator.languages && navigator.languages[0]) || "en";
    }
    return normalizeLanguage(tag);
  }

  function t(key, language, vars) {
    var lang = STRINGS[language] ? language : "en";
    var value = (STRINGS[lang] && STRINGS[lang][key]) || STRINGS.en[key] || key;
    if (vars) {
      value = value.replace(/\{(\w+)\}/g, function (match, name) {
        return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match;
      });
    }
    return value;
  }

  function apply(root, language, titleKey) {
    var scope = root || (typeof document !== "undefined" ? document : null);
    if (!scope) return;
    var lang = normalizeLanguage(language);
    var nodes = scope.querySelectorAll("[data-i18n]");
    for (var i = 0; i < nodes.length; i += 1) {
      nodes[i].textContent = t(nodes[i].getAttribute("data-i18n"), lang);
    }
    var placeholders = scope.querySelectorAll("[data-i18n-placeholder]");
    for (var j = 0; j < placeholders.length; j += 1) {
      placeholders[j].setAttribute(
        "placeholder",
        t(placeholders[j].getAttribute("data-i18n-placeholder"), lang)
      );
    }
    var titles = scope.querySelectorAll("[data-i18n-title]");
    for (var k = 0; k < titles.length; k += 1) {
      titles[k].setAttribute("title", t(titles[k].getAttribute("data-i18n-title"), lang));
    }
    var labels = scope.querySelectorAll("[data-i18n-aria-label]");
    for (var m = 0; m < labels.length; m += 1) {
      labels[m].setAttribute(
        "aria-label",
        t(labels[m].getAttribute("data-i18n-aria-label"), lang)
      );
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
      if (titleKey) document.title = t(titleKey, lang);
    }
  }

  global.JOTXT_I18N = {
    LANGUAGES: LANGUAGES,
    STRINGS: STRINGS,
    normalizeLanguage: normalizeLanguage,
    detectLanguage: detectLanguage,
    t: t,
    apply: apply
  };
})(typeof self !== "undefined" ? self : this);
