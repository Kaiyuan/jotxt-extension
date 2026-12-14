"use strict";

var C = JOTXT_COMMON;
var I18N = JOTXT_I18N;
var API = C.api();

var state = {
  settings: null,
  tab: null,
  extraction: null,
  mode: "page",
  structured: true,
  structureManualOff: false,
  edited: false,
  busy: false,
  connection: null,
  status: null,
  language: "en",
  folders: []
};

var els = {};

document.addEventListener("DOMContentLoaded", function () {
  init().catch(function (error) {
    console.error("JOTXT popup:", error);
    setStatus(
      (error && error.message) || "The clipper could not start. Open Settings and try again.",
      "error"
    );
  });
});

async function init() {
  els = {
    connection: document.getElementById("connection"),
    connectionText: document.getElementById("connectionText"),
    languageSelect: document.getElementById("languageSelect"),
    settingsBtn: document.getElementById("settingsBtn"),
    settingsLink: document.getElementById("settingsLink"),
    titleInput: document.getElementById("titleInput"),
    contentInput: document.getElementById("contentInput"),
    charCount: document.getElementById("charCount"),
    modeSelection: document.getElementById("modeSelection"),
    modePage: document.getElementById("modePage"),
    modeHint: document.getElementById("modeHint"),
    structureToggle: document.getElementById("structureToggle"),
    structureToggleHint: document.getElementById("structureToggleHint"),
    tagsInput: document.getElementById("tagsInput"),
    folderSelect: document.getElementById("folderSelect"),
    status: document.getElementById("status"),
    saveBtn: document.getElementById("saveBtn"),
    saveLabel: document.getElementById("saveLabel")
  };

  var manifest = API.runtime && API.runtime.getManifest ? API.runtime.getManifest() : null;
  var versionLabel = document.getElementById("versionLabel");
  if (manifest && (manifest.version_name || manifest.version) && versionLabel) {
    versionLabel.textContent = "v" + (manifest.version_name || manifest.version);
  }

  state.settings = await C.loadSettings();
  state.language = state.settings.language;

  populateLanguages();
  wireEvents();
  applyLanguage(state.language);

  els.tagsInput.value = state.settings.defaultTags;
  populateFolders();
  updateCharCount();

  setConnection("connectionChecking", null, "pending");
  await Promise.allSettled([loadActiveTab(), checkConnection(), loadFolders()]);
}

function populateLanguages() {
  els.languageSelect.textContent = "";
  I18N.LANGUAGES.forEach(function (language) {
    var option = document.createElement("option");
    option.value = language.code;
    option.textContent = language.label;
    els.languageSelect.appendChild(option);
  });
  els.languageSelect.value = state.language;
}

function wireEvents() {
  els.saveBtn.addEventListener("click", function () {
    saveClip();
  });
  els.settingsBtn.addEventListener("click", openOptions);
  els.settingsLink.addEventListener("click", openOptions);
  els.languageSelect.addEventListener("change", function (event) {
    changeLanguage(event.target.value);
  });
  els.modeSelection.addEventListener("click", function () {
    switchMode("selection");
  });
  els.modePage.addEventListener("click", function () {
    switchMode("page");
  });
  els.contentInput.addEventListener("input", updateContent);
  els.structureToggle.addEventListener("change", function (event) {
    var checked = event.target.checked;
    if (checked && state.extraction && (state.edited || els.contentInput.value !== sourceText())) {
      event.target.checked = false;
      state.structured = false;
      state.structureManualOff = false;
      setStatusKey("plainTextOnEdit", null, "info");
      return;
    }
    state.structured = checked;
    state.structureManualOff = !checked;
    if (!checked) state.edited = false;
  });
  els.folderSelect.addEventListener("change", function (event) {
    C.patchSettings({ defaultFolderId: event.target.value }).catch(function () {});
  });
  document.addEventListener("keydown", function (event) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      saveClip();
    }
  });
}

async function changeLanguage(value) {
  var language = I18N.normalizeLanguage(value);
  try {
    state.settings = await C.patchSettings({ language: language });
    state.language = language;
    applyLanguage(language);
  } catch (error) {
    setStatus(String(error && error.message ? error.message : error), "error");
  }
}

function applyLanguage(language) {
  state.language = language;
  els.languageSelect.value = language;
  I18N.apply(document, language, "appName");
  els.saveLabel.textContent = I18N.t(state.busy ? "saving" : "save", language);
  populateFolders();
  renderStatus();
  renderConnection();
  renderModes();
  updateCharCount();
}

function openOptions() {
  var fallback = function () {
    API.tabs.create({ url: API.runtime.getURL("options.html") });
  };
  try {
    var result = API.runtime.openOptionsPage();
    if (result && typeof result.catch === "function") result.catch(fallback);
  } catch (error) {
    fallback();
  }
}

async function loadActiveTab() {
  setStatusKey("readingPage", null, "info");

  var tabs;
  try {
    tabs = await API.tabs.query({ active: true, currentWindow: true });
  } catch (error) {
    setStatusKey("errorCapturing", null, "error");
    return;
  }

  var tab = tabs && tabs[0];
  state.tab = tab;

  if (!tab || typeof tab.id !== "number") {
    setStatusKey("errorCapturing", null, "error");
    return;
  }

  els.titleInput.value = tab.title || "";

  if (!/^https?:/i.test(tab.url || "")) {
    setStatusKey("errorCapturing", null, "error");
    return;
  }

  try {
    var results = await API.scripting.executeScript({
      target: { tabId: tab.id },
      func: C.extractFromPage,
      args: [C.MAX_CONTENT]
    });
    var data = results && results[0] ? results[0].result : null;
    if (!data) throw new Error("The page returned no content.");

    state.extraction = data;
    if (!els.titleInput.value) els.titleInput.value = data.title || "";
    state.mode = "page";
    state.structured = true;
    state.structureManualOff = false;
    state.edited = false;
    els.contentInput.value = sourceText();
    renderModes();
    updateStructureToggle();
    updateCharCount();
    clearStatus();
  } catch (error) {
    state.extraction = null;
    state.mode = "page";
    state.structured = false;
    state.edited = false;
    renderModes();
    updateStructureToggle();
    setStatusKey("errorCapturing", null, "error");
  }
}

function sourceText() {
  if (!state.extraction) return "";
  if (state.mode === "selection") return state.extraction.selection || "";
  return state.extraction.article || "";
}

function sourceBlocks() {
  if (!state.extraction) return [];
  if (state.mode === "selection") return state.extraction.selectionBlocks || [];
  return state.extraction.articleBlocks || [];
}

function updateContent() {
  updateCharCount();
  if (state.structured && state.extraction && els.contentInput.value !== sourceText()) {
    state.structured = false;
    state.edited = true;
    updateStructureToggle();
    setStatusKey("plainTextOnEdit", null, "info");
  }
}

function updateStructureToggle() {
  if (!els.structureToggle) return;
  var available = sourceBlocks().length > 0;
  els.structureToggle.disabled = !available;
  els.structureToggle.checked = available && state.structured;
  if (els.structureToggleHint) els.structureToggleHint.hidden = !available;
}

function switchMode(mode) {
  if (mode === "selection" && !(state.extraction && state.extraction.selection)) return;
  state.mode = mode;
  if (!state.structureManualOff) {
    state.structured = true;
    state.edited = false;
  }
  if (state.structured) clearStatus();
  els.contentInput.value = sourceText();
  renderModes();
  updateStructureToggle();
  updateCharCount();
}

function renderModes() {
  var hasSelection = !!(state.extraction && state.extraction.selection);
  if (state.mode === "selection" && !hasSelection) state.mode = "page";

  els.modeSelection.disabled = !hasSelection;
  els.modeSelection.setAttribute("aria-pressed", state.mode === "selection" ? "true" : "false");
  els.modePage.setAttribute("aria-pressed", state.mode === "page" ? "true" : "false");
  els.modeHint.hidden = !(state.extraction && !hasSelection && state.extraction.article);
}

function updateCharCount() {
  var count = els.contentInput ? els.contentInput.value.length : 0;
  if (!els.charCount) return;
  els.charCount.textContent = I18N.t("charCount", state.language, {
    count: count,
    max: C.MAX_CONTENT
  });
}

async function loadFolders() {
  var settings = state.settings;
  if (!settings || !settings.apiKey) {
    state.folders = [];
    populateFolders();
    return;
  }
  var serviceUrl = C.normalizeServiceUrl(settings.serviceUrl);
  if (!serviceUrl) return;
  try {
    var response = await fetch(C.endpoint(serviceUrl, "/api/extension/v1/folders"), {
      method: "GET",
      headers: C.authHeaders(settings.apiKey),
      cache: "no-store",
      credentials: "omit"
    });
    if (!response.ok) return;
    var payload = await C.readJson(response);
    state.folders = payload && Array.isArray(payload.folders) ? payload.folders : [];
    populateFolders();
  } catch (error) {
    /* keep the current folder list */
  }
}

function populateFolders() {
  if (!els.folderSelect) return;
  var selected = els.folderSelect.value || state.settings.defaultFolderId || "";
  els.folderSelect.textContent = "";
  var none = document.createElement("option");
  none.value = "";
  none.textContent = I18N.t("folderNone", state.language);
  els.folderSelect.appendChild(none);
  state.folders.forEach(function (folder) {
    var option = document.createElement("option");
    option.value = folder.id;
    option.textContent = folder.name;
    els.folderSelect.appendChild(option);
  });
  var exists = state.folders.some(function (folder) { return folder.id === selected; });
  els.folderSelect.value = exists ? selected : "";
}

async function checkConnection() {
  var settings = state.settings;
  if (!settings || !settings.apiKey) {
    setConnection("connectionNotConfigured", null, "idle");
    return;
  }

  var serviceUrl = C.normalizeServiceUrl(settings.serviceUrl);
  if (!serviceUrl) {
    setConnection("connectionNotConfigured", null, "idle");
    return;
  }

  setConnection("connectionChecking", null, "pending");
  try {
    var response = await fetch(C.endpoint(serviceUrl, "/api/extension/v1/me"), {
      method: "GET",
      headers: C.authHeaders(settings.apiKey),
      cache: "no-store",
      credentials: "omit"
    });
    var payload = await C.readJson(response);
    if (!response.ok) {
      setConnection("connectionFailed", { status: response.status }, "error");
      return;
    }
    var user = payload && payload.user ? payload.user : {};
    var name = user.username || user.email || settings.username || "";
    if (name) {
      setConnection("connectionConnectedAs", { name: name }, "ok");
    } else {
      setConnection("connectionConnected", null, "ok");
    }
  } catch (error) {
    setConnection("connectionOffline", null, "error");
  }
}

async function saveClip() {
  if (state.busy) return;

  var settings = await C.loadSettings();
  state.settings = settings;

  var serviceUrl = C.normalizeServiceUrl(settings.serviceUrl);
  if (!serviceUrl) {
    setStatusKey("errorServiceUrl", null, "error");
    return;
  }
  if (!settings.apiKey) {
    setStatusKey("errorApiKey", null, "error");
    return;
  }

  var title = els.titleInput.value.trim();
  var text = els.contentInput.value.trim();
  var selection =
    state.mode === "selection" && state.extraction ? state.extraction.selection || "" : "";
  var url =
    (state.extraction && state.extraction.url) || (state.tab && state.tab.url) || "";

  if (!title) {
    setStatusKey("errorTitle", null, "error");
    els.titleInput.focus();
    return;
  }
  var blocks = state.structured && !state.edited ? sourceBlocks() : [];
  if (!text && !blocks.length) {
    setStatusKey("errorEmpty", null, "error");
    els.contentInput.focus();
    return;
  }

  setBusy(true);
  setStatusKey("saving", null, "info");

  try {
    blocks = await C.importBlockMedia(settings, blocks);
    var response = await fetch(C.endpoint(serviceUrl, "/api/extension/v1/capture"), {
      method: "POST",
      headers: C.authHeaders(settings.apiKey),
      credentials: "omit",
      body: JSON.stringify({
        url: url,
        title: title,
        selection: selection,
        text: text,
        blocks: blocks,
        mode: state.mode,
        background: (state.extraction && state.extraction.background) || "",
        color: (state.extraction && state.extraction.color) || "",
        tags: C.parseTags(els.tagsInput.value),
        folderId: els.folderSelect.value || ""
      })
    });
    var payload = await C.readJson(response);
    if (!response.ok) {
      var message =
        payload && typeof payload.error === "string" && payload.error
          ? payload.error
          : I18N.t("errorHttp", state.language, { status: response.status });
      throw new Error(message);
    }
    setStatusKey("saved", null, "success");
  } catch (error) {
    var textMessage =
      error && error.name === "TypeError"
        ? I18N.t("errorNetwork", state.language)
        : (error && error.message) || I18N.t("errorNetwork", state.language);
    setStatus(textMessage, "error");
  } finally {
    setBusy(false);
  }
}

function setBusy(busy) {
  state.busy = busy;
  els.saveBtn.disabled = busy;
  els.saveBtn.setAttribute("aria-busy", busy ? "true" : "false");
  els.saveLabel.textContent = I18N.t(busy ? "saving" : "save", state.language);
}

function setConnection(key, vars, tone) {
  state.connection = { key: key, vars: vars, tone: tone };
  renderConnection();
}

function renderConnection() {
  if (!els.connection) return;
  var connection = state.connection || {
    key: "connectionNotConfigured",
    vars: null,
    tone: "idle"
  };
  els.connection.dataset.state = connection.tone;
  els.connectionText.textContent = I18N.t(
    connection.key,
    state.language,
    connection.vars
  );
  els.connection.title = els.connectionText.textContent;
}

function setStatus(message, tone) {
  state.status = { text: message, tone: tone };
  renderStatus();
}

function setStatusKey(key, vars, tone) {
  state.status = { key: key, vars: vars, tone: tone };
  renderStatus();
}

function clearStatus() {
  state.status = null;
  renderStatus();
}

function renderStatus() {
  if (!els.status) return;
  var status = state.status;
  if (!status) {
    els.status.hidden = true;
    els.status.textContent = "";
    els.status.removeAttribute("data-tone");
    return;
  }
  els.status.hidden = false;
  els.status.dataset.tone = status.tone || "info";
  els.status.textContent = status.key
    ? I18N.t(status.key, state.language, status.vars)
    : status.text || "";
}
