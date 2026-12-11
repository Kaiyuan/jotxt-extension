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
    var htmlLimit = 300000;
    var nodeLimit = 6000;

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

    function escapeHtml(value) {
      return String(value == null ? "" : value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function absoluteUrl(raw) {
      var value = String(raw == null ? "" : raw).trim();
      if (!value) return "";
      try {
        var url = new URL(value, location.href);
        if (url.protocol === "http:" || url.protocol === "https:") return url.href;
        if (url.protocol === "data:" && /^data:image\//i.test(value)) return url.href;
      } catch (error) {
        return "";
      }
      return "";
    }

    var blockTags = {
      ADDRESS: 1, ARTICLE: 1, ASIDE: 1, BLOCKQUOTE: 1, DD: 1, DIV: 1, DL: 1,
      DT: 1, FIGCAPTION: 1, FIGURE: 1, FOOTER: 1, H1: 1, H2: 1, H3: 1,
      H4: 1, H5: 1, H6: 1, HEADER: 1, HR: 1, LI: 1, MAIN: 1, OL: 1, P: 1,
      PRE: 1, SECTION: 1, TABLE: 1, UL: 1
    };

    var keepTags = {
      A: 1, ABBR: 1, ADDRESS: 1, ARTICLE: 1, B: 1, BLOCKQUOTE: 1, BR: 1,
      CAPTION: 1, CITE: 1, CODE: 1, COL: 1, COLGROUP: 1, DD: 1, DEL: 1,
      DETAILS: 1, DFN: 1, DIV: 1, DL: 1, DT: 1, EM: 1, FIGCAPTION: 1,
      FIGURE: 1, FOOTER: 1, H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1,
      HEADER: 1, HR: 1, I: 1, IMG: 1, INS: 1, KBD: 1, LI: 1, MAIN: 1,
      MARK: 1, OL: 1, P: 1, PRE: 1, Q: 1, S: 1, SAMP: 1, SECTION: 1,
      SMALL: 1, SPAN: 1, STRONG: 1, SUB: 1, SUMMARY: 1, SUP: 1, TABLE: 1,
      TBODY: 1, TD: 1, TFOOT: 1, TH: 1, THEAD: 1, TIME: 1, TR: 1, U: 1,
      UL: 1, VAR: 1, WBR: 1
    };

    var noiseSelector =
      "script,style,noscript,template,svg,canvas,iframe,form,nav,aside,button," +
      "input,select,textarea,[aria-hidden='true'],[hidden],[role='navigation']," +
      "[role='complementary'],[role='banner'],[role='contentinfo'],[role='dialog']," +
      ".ad,.ads,.advert,.advertisement,.cookie,.cookies,.newsletter,.share," +
      ".social,.sidebar,.menu,.comments,.comment";

    function isNoise(el, usingBody) {
      var tag = el.tagName;
      if (usingBody && (tag === "HEADER" || tag === "FOOTER" || tag === "NAV" || tag === "ASIDE")) {
        return true;
      }
      try {
        return el.matches(noiseSelector);
      } catch (error) {
        return false;
      }
    }

    function pickRoot() {
      var articles = document.querySelectorAll("article");
      var best = null;
      var bestLength = 0;
      for (var i = 0; i < articles.length; i += 1) {
        var length = (articles[i].innerText || "").length;
        if (length > bestLength) {
          best = articles[i];
          bestLength = length;
        }
      }
      if (best && bestLength >= 200) return { root: best, usingBody: false };
      var main = document.querySelector("main") || document.querySelector("[role='main']");
      if (main) return { root: main, usingBody: false };
      return { root: document.body, usingBody: true };
    }

    function transparentColor(value) {
      if (!value) return true;
      var color = String(value).replace(/\s+/g, "").toLowerCase();
      return color === "transparent" || color === "rgba(0,0,0,0)";
    }

    function px(value, min, max) {
      var number = parseFloat(value);
      if (!isFinite(number)) return 0;
      if (number < min) return min;
      if (number > max) return max;
      return number;
    }

    function pushStyle(styles, property, value) {
      value = String(value == null ? "" : value).trim();
      if (!value || value === "none" || value === "normal" || value === "auto") return;
      if (value.length > 220) return;
      styles.push(property + ":" + value);
    }

    function styleFor(el, cs, tag) {
      var styles = [];
      if (!transparentColor(cs.color)) pushStyle(styles, "color", cs.color);
      if (!transparentColor(cs.backgroundColor)) pushStyle(styles, "background-color", cs.backgroundColor);
      if (cs.fontFamily) pushStyle(styles, "font-family", cs.fontFamily);
      if (cs.fontSize) pushStyle(styles, "font-size", cs.fontSize);
      if (cs.fontWeight && cs.fontWeight !== "400" && cs.fontWeight !== "normal") {
        pushStyle(styles, "font-weight", cs.fontWeight);
      }
      if (cs.fontStyle && cs.fontStyle !== "normal") pushStyle(styles, "font-style", cs.fontStyle);
      if (cs.fontVariant && cs.fontVariant !== "normal") pushStyle(styles, "font-variant", cs.fontVariant);
      if (cs.lineHeight && cs.lineHeight !== "normal") pushStyle(styles, "line-height", cs.lineHeight);
      if (cs.letterSpacing && cs.letterSpacing !== "normal" && cs.letterSpacing !== "0px") {
        pushStyle(styles, "letter-spacing", cs.letterSpacing);
      }
      if (cs.wordSpacing && cs.wordSpacing !== "normal" && cs.wordSpacing !== "0px") {
        pushStyle(styles, "word-spacing", cs.wordSpacing);
      }
      if (cs.textAlign && cs.textAlign !== "start" && cs.textAlign !== "left") {
        pushStyle(styles, "text-align", cs.textAlign);
      }
      if (cs.textDecorationLine && cs.textDecorationLine !== "none") {
        var decoration = cs.textDecorationLine;
        if (!transparentColor(cs.textDecorationColor) && cs.textDecorationColor !== cs.color) {
          decoration += " " + cs.textDecorationColor;
        }
        pushStyle(styles, "text-decoration", decoration);
      }
      if (cs.textTransform && cs.textTransform !== "none") pushStyle(styles, "text-transform", cs.textTransform);
      if (cs.whiteSpace === "pre" || cs.whiteSpace === "pre-wrap" || cs.whiteSpace === "pre-line" || cs.whiteSpace === "break-spaces") {
        pushStyle(styles, "white-space", cs.whiteSpace);
      }

      if (tag === "LI" || tag === "UL" || tag === "OL") {
        if (cs.listStyleType && cs.listStyleType !== "disc" && cs.listStyleType !== "none") {
          pushStyle(styles, "list-style-type", cs.listStyleType);
        }
      }

      if (blockTags[tag] === 1) {
        var sides = ["Top", "Right", "Bottom", "Left"];
        for (var i = 0; i < sides.length; i += 1) {
          var side = sides[i].toLowerCase();
          var margin = px(cs["margin" + sides[i]], -48, 96);
          if (margin !== 0) pushStyle(styles, "margin-" + side, margin + "px");
          var padding = px(cs["padding" + sides[i]], 0, 96);
          if (padding > 0) pushStyle(styles, "padding-" + side, padding + "px");
        }
      }

      if (tag === "BLOCKQUOTE" || tag === "TABLE" || tag === "TD" || tag === "TH" ||
          tag === "PRE" || tag === "HR" || tag === "FIGURE") {
        var borders = ["Top", "Right", "Bottom", "Left"];
        for (var b = 0; b < borders.length; b += 1) {
          var borderSide = borders[b].toLowerCase();
          var borderWidth = px(cs["border" + borders[b] + "Width"], 0, 8);
          var borderStyle = cs["border" + borders[b] + "Style"];
          if (borderWidth > 0 && borderStyle && borderStyle !== "none" && borderStyle !== "hidden") {
            pushStyle(styles, "border-" + borderSide,
              borderWidth + "px " + borderStyle + " " + cs["border" + borders[b] + "Color"]);
          }
        }
        var radius = px(cs.borderTopLeftRadius, 0, 64);
        if (radius > 0) pushStyle(styles, "border-radius", cs.borderTopLeftRadius);
      }

      if (tag === "TABLE") {
        if (cs.borderCollapse && cs.borderCollapse !== "separate") {
          pushStyle(styles, "border-collapse", cs.borderCollapse);
        }
        pushStyle(styles, "max-width", "100%");
      }
      if (tag === "TD" || tag === "TH") {
        if (cs.verticalAlign && cs.verticalAlign !== "baseline") {
          pushStyle(styles, "vertical-align", cs.verticalAlign);
        }
      }
      if (tag === "PRE") pushStyle(styles, "white-space", "pre-wrap");
      return styles;
    }

    function attrsFor(el, tag) {
      var out = "";
      if (tag === "A") {
        var href = absoluteUrl(el.getAttribute("href"));
        if (href) {
          out += ' href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer nofollow"';
        }
      } else if (tag === "TD" || tag === "TH") {
        var colspan = parseInt(el.getAttribute("colspan") || "", 10);
        if (colspan > 1 && colspan <= 100) out += ' colspan="' + colspan + '"';
        var rowspan = parseInt(el.getAttribute("rowspan") || "", 10);
        if (rowspan > 1 && rowspan <= 100) out += ' rowspan="' + rowspan + '"';
      } else if (tag === "OL") {
        var start = parseInt(el.getAttribute("start") || "", 10);
        if (start > 0 && start <= 100000) out += ' start="' + start + '"';
        var type = el.getAttribute("type") || "";
        if (/^[A-Za-z1i]$/.test(type)) out += ' type="' + escapeHtml(type) + '"';
      } else if (tag === "LI") {
        var value = parseInt(el.getAttribute("value") || "", 10);
        if (value > 0 && value <= 100000) out += ' value="' + value + '"';
      } else if (tag === "TIME") {
        var datetime = el.getAttribute("datetime") || "";
        if (datetime) out += ' datetime="' + escapeHtml(datetime.slice(0, 80)) + '"';
      } else if (tag === "DETAILS") {
        if (el.hasAttribute("open")) out += " open";
      } else if (tag === "COL" || tag === "COLGROUP") {
        var span = parseInt(el.getAttribute("span") || "", 10);
        if (span > 1 && span <= 100) out += ' span="' + span + '"';
      } else if (tag === "ABBR") {
        var title = el.getAttribute("title") || "";
        if (title) out += ' title="' + escapeHtml(title.slice(0, 300)) + '"';
      }
      return out;
    }

    function serialize(root, usingBody) {
      var state = { html: "", nodes: 0, done: false };

      function add(value) {
        if (!value || state.done) return;
        var remaining = htmlLimit - state.html.length;
        if (remaining <= 0) {
          state.done = true;
          return;
        }
        if (value.length > remaining) {
          value = value.slice(0, remaining);
          state.done = true;
        }
        state.html += value;
      }

      function walkChildren(node, inPre) {
        var children = node.childNodes;
        for (var i = 0; i < children.length; i += 1) {
          walk(children[i], inPre);
          if (state.done) return;
        }
      }

      function writeImage(el) {
        var raw = el.currentSrc || el.getAttribute("src") ||
          el.getAttribute("data-src") || el.getAttribute("data-original") || "";
        var src = absoluteUrl(raw);
        if (!src) return;
        if (/^data:image\//i.test(src) && src.length > 120000) return;
        var width = el.naturalWidth || parseInt(el.getAttribute("width") || "", 10) || 0;
        var height = el.naturalHeight || parseInt(el.getAttribute("height") || "", 10) || 0;
        if (width > 0 && height > 0 && width <= 2 && height <= 2) return;
        var attrs = ' src="' + escapeHtml(src) + '" alt="' +
          escapeHtml(el.getAttribute("alt") || "") + '" loading="lazy" decoding="async"';
        if (width > 0 && width <= 2000) attrs += ' width="' + width + '"';
        if (height > 0 && height <= 2000) attrs += ' height="' + height + '"';
        add('<img' + attrs + ' style="max-width:100%;height:auto">');
      }

      function walk(node, inPre) {
        if (!node || state.done) return;
        if (node.nodeType === 3) {
          var text = node.nodeValue || "";
          if (!inPre) text = text.replace(/[\t\r\n ]+/g, " ");
          text = text.replace(/[\u200b-\u200d\ufeff]/g, "");
          if (text) add(escapeHtml(text));
          return;
        }
        if (node.nodeType !== 1) return;
        var tag = node.tagName;
        if (tag === "BR") {
          add("<br>");
          return;
        }
        if (isNoise(node, usingBody)) return;
        var cs = window.getComputedStyle(node);
        if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") return;
        if (!keepTags[tag]) {
          walkChildren(node, inPre);
          return;
        }
        state.nodes += 1;
        if (state.nodes > nodeLimit) {
          state.done = true;
          return;
        }
        if (tag === "IMG") {
          writeImage(node);
          return;
        }
        var name = tag.toLowerCase();
        var styles = styleFor(node, cs, tag);
        var styleAttr = styles.length ? ' style="' + escapeHtml(styles.join(";")) + '"' : "";
        if (tag === "HR" || tag === "COL" || tag === "WBR") {
          add("<" + name + styleAttr + attrsFor(node, tag) + ">");
          return;
        }
        add("<" + name + styleAttr + attrsFor(node, tag) + ">");
        walkChildren(node, inPre || tag === "PRE");
        add("</" + name + ">");
      }

      walkChildren(root, false);
      return state.html;
    }

    function selectionMarkup() {
      var sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return "";
      var range = sel.getRangeAt(0);
      var anchor = range.commonAncestorContainer;
      if (anchor && anchor.nodeType !== 1) anchor = anchor.parentElement;
      var container = document.createElement("div");
      var cs = anchor ? window.getComputedStyle(anchor) : null;
      if (cs) {
        container.style.fontFamily = cs.fontFamily;
        container.style.fontSize = cs.fontSize;
        container.style.fontWeight = cs.fontWeight;
        container.style.lineHeight = cs.lineHeight;
        container.style.color = cs.color;
        container.style.letterSpacing = cs.letterSpacing;
      }
      container.style.position = "fixed";
      container.style.left = "-100000px";
      container.style.top = "0";
      var width = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect().width : 800;
      container.style.width = Math.max(320, Math.min(1200, width || 800)) + "px";
      try {
        container.appendChild(range.cloneContents());
        document.body.appendChild(container);
        return serialize(container, false);
      } catch (error) {
        return "";
      } finally {
        if (container.parentNode) container.parentNode.removeChild(container);
      }
    }

    var selection = "";
    try {
      var sel = window.getSelection();
      if (sel) selection = cleanText(sel.toString());
    } catch (error) {
      selection = "";
    }

    var selectionHtml = "";
    try {
      selectionHtml = selectionMarkup();
    } catch (error) {
      selectionHtml = "";
    }

    var picked = pickRoot();
    var root = picked.root;
    var usingBody = picked.usingBody;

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

    var articleHtml = "";
    var background = "";
    var color = "";
    try {
      if (root) {
        articleHtml = serialize(root, usingBody);
        var rootStyle = window.getComputedStyle(root);
        background = rootStyle.backgroundColor;
        color = rootStyle.color;
        if (transparentColor(background)) {
          background = window.getComputedStyle(document.body).backgroundColor;
        }
        if (transparentColor(background)) {
          background = window.getComputedStyle(document.documentElement).backgroundColor;
        }
        if (transparentColor(background)) background = "";
      }
    } catch (error) {
      articleHtml = "";
    }

    return {
      selection: selection.slice(0, limit),
      article: article.slice(0, limit),
      selectionHtml: selectionHtml,
      articleHtml: articleHtml,
      selectionLength: selection.length,
      articleLength: article.length,
      title: cleanText(document.title || ""),
      url: String(location.href || ""),
      background: background,
      color: color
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
