/*
 * Shared settings, URL and extraction helpers for the JOTXT Web Clipper.
 * Classic script; also loaded by the MV3 service worker via importScripts().
 */
(function (global) {
  "use strict";

  var STORAGE_KEY = "jotxtSettings";
  var DEFAULT_SERVICE_URL = "http://localhost:58680";
  var MAX_CONTENT = 20000;

  function defaultSettings() {
    return {
      serviceUrl: DEFAULT_SERVICE_URL,
      username: "",
      apiKey: "",
      language: global.JOTXT_I18N.detectLanguage(),
      defaultTags: "web-clip",
      defaultFolderId: ""
    };
  }

  function normalizeServiceUrl(raw) {
    var value = String(raw == null ? "" : raw).trim();
    if (!value) return "";
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
      value = "http://" + value;
    }
    var url;
    try {
      url = new URL(value);
    } catch (error) {
      return "";
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    var path = url.pathname.replace(/\/+$/, "");
    return url.origin + path;
  }

  function isValidServiceUrl(raw) {
    return normalizeServiceUrl(raw) !== "";
  }

  function loadSettings() {
    return chrome.storage.local.get(STORAGE_KEY).then(
      function (data) {
        var stored = data && data[STORAGE_KEY] ? data[STORAGE_KEY] : {};
        var fallback = defaultSettings();
        var settings = Object.assign({}, fallback, stored);
        settings.serviceUrl = normalizeServiceUrl(settings.serviceUrl) || fallback.serviceUrl;
        settings.username = String(settings.username || "").trim();
        settings.apiKey = String(settings.apiKey || "").trim();
        settings.language = global.JOTXT_I18N.normalizeLanguage(
          settings.language || fallback.language
        );
        settings.defaultTags =
          String(settings.defaultTags || fallback.defaultTags).trim() || fallback.defaultTags;
        settings.defaultFolderId = String(settings.defaultFolderId || "").trim();
        return settings;
      },
      function () {
        return defaultSettings();
      }
    );
  }

  function saveSettings(settings) {
    var payload = Object.assign({}, defaultSettings(), settings || {});
    payload.serviceUrl = normalizeServiceUrl(payload.serviceUrl);
    payload.username = String(payload.username || "").trim();
    payload.apiKey = String(payload.apiKey || "").trim();
    payload.language = global.JOTXT_I18N.normalizeLanguage(payload.language);
    payload.defaultTags =
      String(payload.defaultTags || "").trim() || defaultSettings().defaultTags;
    payload.defaultFolderId = String(payload.defaultFolderId || "").trim();
    var data = {};
    data[STORAGE_KEY] = payload;
    return chrome.storage.local.set(data).then(function () {
      return payload;
    });
  }

  function patchSettings(patch) {
    return loadSettings().then(function (current) {
      return saveSettings(Object.assign({}, current, patch || {}));
    });
  }

  function parseTags(raw) {
    var seen = {};
    return String(raw || "")
      .split(/[,，]/)
      .map(function (tag) {
        return tag.trim().replace(/^#+/, "").trim();
      })
      .filter(function (tag) {
        if (!tag || seen[tag.toLowerCase()]) return false;
        seen[tag.toLowerCase()] = true;
        return true;
      })
      .slice(0, 30);
  }

  function authHeaders(apiKey) {
    return {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: "Bearer " + String(apiKey || "").trim()
    };
  }

  function endpoint(serviceUrl, path) {
    var base = normalizeServiceUrl(serviceUrl);
    if (!base) return "";
    if (!path) return base;
    return base + (path.charAt(0) === "/" ? path : "/" + path);
  }

  function readJson(response) {
    return response
      .json()
      .catch(function () {
        return null;
      });
  }

  /*
   * Runs inside the active tab through chrome.scripting.executeScript.
   * It must not reference any outer variables: only its `maxLength` argument
   * and page globals are available in the serialized function.
   */
  function extractFromPage(maxLength) {
    var limit = Math.max(1000, Number(maxLength) || 20000);

    function cleanText(value) {
      return String(value || "")
        .replace(/\u00a0/g, " ")
        .replace(/[\u200b-\u200d\ufeff]/g, "")
        .replace(/[ \t\f\v]+/g, " ")
        .replace(/ *\n */g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    }

    function textFrom(node) {
      var blockTags = {
        ADDRESS: 1, ARTICLE: 1, ASIDE: 1, BLOCKQUOTE: 1, DD: 1, DIV: 1, DL: 1,
        DT: 1, FIELDSET: 1, FIGCAPTION: 1, FIGURE: 1, FOOTER: 1, FORM: 1,
        H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, HEADER: 1, HR: 1, LI: 1,
        MAIN: 1, NAV: 1, OL: 1, P: 1, PRE: 1, SECTION: 1, TABLE: 1, TR: 1,
        UL: 1
      };
      var out = "";

      function walk(current) {
        if (!current || out.length > limit * 2) return;
        if (current.nodeType === 3) {
          out += current.nodeValue;
          return;
        }
        if (current.nodeType !== 1) return;
        var tag = current.tagName;
        if (tag === "BR") {
          out += "\n";
          return;
        }
        var isBlock = blockTags[tag] === 1;
        if (isBlock) out += "\n";
        if (tag === "LI") out += "- ";
        var children = current.childNodes;
        for (var i = 0; i < children.length; i += 1) {
          walk(children[i]);
          if (out.length > limit * 2) break;
        }
        if (tag === "TD" || tag === "TH") out += "\t";
        if (isBlock) out += "\n";
      }

      walk(node);
      return out;
    }

    var selection = "";
    try {
      var sel = window.getSelection();
      if (sel) selection = cleanText(sel.toString());
    } catch (error) {
      selection = "";
    }

    var root = document.querySelector("article");
    if (!root) root = document.querySelector("main");
    if (!root) root = document.querySelector("[role='main']");
    var usingBody = !root;
    if (!root) root = document.body;

    var article = "";
    if (root) {
      var clone = root.cloneNode(true);
      var noise =
        "script,style,noscript,svg,canvas,iframe,form,nav,aside,button,input," +
        "select,textarea,[aria-hidden='true'],[hidden],[role='navigation']," +
        "[role='complementary'],[role='banner'],[role='contentinfo']," +
        ".ad,.ads,.advert,.advertisement,.cookie,.cookies,.newsletter,.share," +
        ".social,.sidebar,.menu,.comments,.comment";
      var junk = clone.querySelectorAll(noise);
      for (var j = 0; j < junk.length; j += 1) junk[j].remove();
      if (usingBody) {
        var pageHeader = clone.querySelectorAll("header,footer");
        for (var k = 0; k < pageHeader.length; k += 1) pageHeader[k].remove();
      }
      article = cleanText(textFrom(clone));
    }

    return {
      selection: selection.slice(0, limit),
      article: article.slice(0, limit),
      selectionLength: selection.length,
      articleLength: article.length,
      title: cleanText(document.title || ""),
      url: String(location.href || "")
    };
  }

  global.JOTXT_COMMON = {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULT_SERVICE_URL: DEFAULT_SERVICE_URL,
    MAX_CONTENT: MAX_CONTENT,
    defaultSettings: defaultSettings,
    normalizeServiceUrl: normalizeServiceUrl,
    isValidServiceUrl: isValidServiceUrl,
    loadSettings: loadSettings,
    saveSettings: saveSettings,
    patchSettings: patchSettings,
    parseTags: parseTags,
    authHeaders: authHeaders,
    endpoint: endpoint,
    readJson: readJson,
    extractFromPage: extractFromPage
  };
})(typeof self !== "undefined" ? self : this);
