/*
 * JOTXT Web Clipper — Manifest V3 background service worker.
 * Kept self-contained: it only loads the extension's local i18n/common helpers
 * and talks to the configured JOTXT server with fetch().
 */
"use strict";

importScripts("i18n.js", "common.js");

var C = JOTXT_COMMON;
var I18N = JOTXT_I18N;

var MENU_SELECTION = "jotxt-save-selection";
var MENU_PAGE = "jotxt-save-page";

chrome.runtime.onInstalled.addListener(function () {
  refreshMenus();
});

chrome.runtime.onStartup.addListener(function () {
  refreshMenus();
});

chrome.storage.onChanged.addListener(function (changes, area) {
  if (area === "local" && changes[C.STORAGE_KEY]) {
    refreshMenus();
  }
});

chrome.contextMenus.onClicked.addListener(function (info, tab) {
  var wantSelection = info.menuItemId === MENU_SELECTION;
  if (!wantSelection && info.menuItemId !== MENU_PAGE) return;
  clipFromMenu(info, tab, wantSelection);
});

function refreshMenus() {
  return C.loadSettings().then(function (settings) {
    return new Promise(function (resolve) {
      chrome.contextMenus.removeAll(function () {
        void chrome.runtime.lastError;
        chrome.contextMenus.create(
          {
            id: MENU_SELECTION,
            title: I18N.t("menuSaveSelection", settings.language),
            contexts: ["selection"]
          },
          function () {
            void chrome.runtime.lastError;
          }
        );
        chrome.contextMenus.create(
          {
            id: MENU_PAGE,
            title: I18N.t("menuSavePage", settings.language),
            contexts: ["page", "selection"]
          },
          function () {
            void chrome.runtime.lastError;
            resolve();
          }
        );
      });
    });
  });
}

async function clipFromMenu(info, tab, wantSelection) {
  var settings = await C.loadSettings();
  var language = settings.language;

  try {
    var serviceUrl = C.normalizeServiceUrl(settings.serviceUrl);
    if (!serviceUrl || !settings.apiKey) {
      showNotification(
        language,
        "notifyNotConfiguredTitle",
        "notifyNotConfiguredBody",
        null,
        true
      );
      return;
    }

    if (!tab || typeof tab.id !== "number") {
      throw new Error(I18N.t("errorCapturing", language));
    }

    var target = { tabId: tab.id };
    if (wantSelection && typeof info.frameId === "number") {
      target.frameIds = [info.frameId];
    }

    var results = await chrome.scripting.executeScript({
      target: target,
      func: C.extractFromPage,
      args: [C.MAX_CONTENT]
    });
    var data = results && results[0] ? results[0].result : null;
    if (!data) throw new Error(I18N.t("errorCapturing", language));

    var selected = data.selection || info.selectionText || "";
    var text = wantSelection ? selected : data.article;
    var blocks = (wantSelection ? data.selectionBlocks : data.articleBlocks) || [];
    if ((!text || !text.trim()) && !blocks.length) {
      showNotification(
        language,
        "notifyNoContentTitle",
        "notifyNoContentBody",
        null,
        true
      );
      return;
    }

    blocks = await C.importBlockMedia(settings, blocks);
    var title = String(data.title || tab.title || "").trim() || "JOTXT";
    var response = await fetch(C.endpoint(serviceUrl, "/api/extension/v1/capture"), {
      method: "POST",
      headers: C.authHeaders(settings.apiKey),
      credentials: "omit",
      body: JSON.stringify({
        url: data.url || info.pageUrl || tab.url || "",
        title: title,
        selection: wantSelection ? selected : "",
        text: text,
        blocks: blocks,
        mode: wantSelection ? "selection" : "page",
        background: data.background || "",
        color: data.color || "",
        tags: C.parseTags(settings.defaultTags),
        folderId: settings.defaultFolderId || ""
      })
    });
    var payload = await C.readJson(response);
    if (!response.ok) {
      var apiMessage =
        payload && typeof payload.error === "string" && payload.error
          ? payload.error
          : I18N.t("errorHttp", language, { status: response.status });
      throw new Error(apiMessage);
    }

    var displayTitle = title.length > 80 ? title.slice(0, 77) + "…" : title;
    showNotification(
      language,
      "notifySavedTitle",
      "notifySavedBody",
      { title: displayTitle },
      false
    );
  } catch (error) {
    var message =
      error && error.name === "TypeError"
        ? I18N.t("errorNetwork", language)
        : (error && error.message) || I18N.t("errorNetwork", language);
    showNotification(
      language,
      "notifyFailedTitle",
      "notifyFailedBody",
      { message: message },
      true
    );
  }
}

function showNotification(language, titleKey, messageKey, vars, isError) {
  chrome.notifications.create(
    "jotxt-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8),
    {
      type: "basic",
      iconUrl: chrome.runtime.getURL("icons/icon128.png"),
      title: I18N.t(titleKey, language, vars),
      message: I18N.t(messageKey, language, vars),
      priority: isError ? 2 : 0
    },
    function () {
      void chrome.runtime.lastError;
    }
  );
}
