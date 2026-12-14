/*
 * Shared settings, URL and extraction helpers for the JOTXT Web Clipper.
 * Classic script; also loaded by the MV3 service worker via importScripts().
 */
(function (global) {
  "use strict";

  var STORAGE_KEY = "jotxtSettings";
  var DEFAULT_SERVICE_URL = "http://localhost:58680";
  var nativePromiseApi = Boolean(global.browser && global.browser.runtime);

  function extensionApi() {
    if (global.browser && global.browser.runtime) return global.browser;
    if (global.chrome && global.chrome.runtime) return global.chrome;
    return global.browser || global.chrome || null;
  }

  function isPromise(value) {
    return Boolean(value && typeof value.then === "function");
  }

  function contextMenusRemoveAll() {
    var api = extensionApi();
    if (!api || !api.contextMenus) return Promise.resolve();
    if (nativePromiseApi) {
      try {
        return Promise.resolve(api.contextMenus.removeAll()).catch(function () {});
      } catch (error) {
        return Promise.resolve();
      }
    }
    return new Promise(function (resolve) {
      try {
        api.contextMenus.removeAll(function () {
          void api.runtime.lastError;
          resolve();
        });
      } catch (error) {
        resolve();
      }
    });
  }

  function contextMenusCreate(options) {
    var api = extensionApi();
    if (!api || !api.contextMenus) return Promise.resolve();
    if (nativePromiseApi) {
      try {
        return Promise.resolve(api.contextMenus.create(options)).catch(function () {});
      } catch (error) {
        return Promise.resolve();
      }
    }
    return new Promise(function (resolve) {
      try {
        api.contextMenus.create(options, function () {
          void api.runtime.lastError;
          resolve();
        });
      } catch (error) {
        resolve();
      }
    });
  }

  function notificationsCreate(id, options) {
    var api = extensionApi();
    if (!api || !api.notifications) return;
    if (nativePromiseApi) {
      try {
        var maybe = api.notifications.create(id, options);
        if (isPromise(maybe)) maybe.catch(function () {});
      } catch (error) {
        /* notifications are best-effort */
      }
      return;
    }
    try {
      api.notifications.create(id, options, function () {
        void api.runtime.lastError;
      });
    } catch (error) {
      /* notifications are best-effort */
    }
  }
  var MAX_CONTENT = 20000;
  var MAX_MEDIA_BYTES = 24 * 1024 * 1024;
  var MAX_MEDIA_ITEMS = 30;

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
    var api = extensionApi();
    return Promise.resolve(api.storage.local.get(STORAGE_KEY)).then(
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
    var api = extensionApi();
    return Promise.resolve(api.storage.local.set(data)).then(function () {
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

  function isLocalMedia(url) {
    return /^\/(media|assets)\//.test(String(url || ""));
  }

  function mediaFilename(url) {
    try {
      var path = new URL(url).pathname;
      var last = path.split("/").pop() || "";
      last = decodeURIComponent(last).replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 100);
      if (last && last !== ".." && last.indexOf(".") > 0) return last;
    } catch (error) {
      /* data URLs and malformed paths fall through */
    }
    return "clip-media";
  }

  async function uploadExtensionMedia(serviceUrl, apiKey, url) {
    var response = await fetch(url, { credentials: "omit", cache: "force-cache" });
    if (!response.ok) throw new Error("media fetch " + response.status);
    var length = parseInt(response.headers.get("Content-Length") || "", 10);
    if (length > MAX_MEDIA_BYTES) throw new Error("media too large");
    var blob = await response.blob();
    if (!blob || !blob.size) throw new Error("empty media");
    if (blob.size > MAX_MEDIA_BYTES) throw new Error("media too large");

    var form = new FormData();
    form.append("file", blob, mediaFilename(url));
    var res = await fetch(endpoint(serviceUrl, "/api/extension/v1/media"), {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: "Bearer " + String(apiKey || "").trim()
      },
      body: form,
      credentials: "omit"
    });
    if (!res.ok) throw new Error("media upload " + res.status);
    var payload = await readJson(res);
    if (!payload || typeof payload.url !== "string" || !payload.url) {
      throw new Error("media upload failed");
    }
    return payload.url;
  }

  /*
   * Downloads images and video referenced by clipped blocks and stores them in
   * the JOTXT data folder. Remote URLs that cannot be fetched (hotlink
   * protection, size limits) are kept as links rather than losing the media.
   */
  async function importBlockMedia(settings, blocks) {
    if (!Array.isArray(blocks) || !blocks.length) return blocks;
    var serviceUrl = normalizeServiceUrl(settings && settings.serviceUrl);
    var apiKey = settings && settings.apiKey ? settings.apiKey : "";
    if (!serviceUrl || !apiKey) return blocks;

    var urls = [];
    blocks.forEach(function (block) {
      if (!block || !block.props) return;
      if (block.type === "image" && block.props.src) urls.push(block.props.src);
      if (block.type === "video") {
        if (block.props.src) urls.push(block.props.src);
        if (block.props.poster) urls.push(block.props.poster);
      }
    });

    var unique = [];
    urls.forEach(function (url) {
      var value = String(url || "").trim();
      if (!value || isLocalMedia(value) || unique.indexOf(value) !== -1) return;
      if (!/^(https?:|data:image\/)/i.test(value)) return;
      unique.push(value);
    });
    unique = unique.slice(0, MAX_MEDIA_ITEMS);

    var replacements = {};
    for (var i = 0; i < unique.length; i += 1) {
      try {
        replacements[unique[i]] = await uploadExtensionMedia(serviceUrl, apiKey, unique[i]);
      } catch (error) {
        /* keep the remote URL as a fallback */
      }
    }

    return blocks.map(function (block) {
      if (!block || !block.props) return block;
      var clone = Object.assign({}, block, { props: Object.assign({}, block.props) });
      if (clone.type === "image" && replacements[clone.props.src]) {
        clone.props.src = replacements[clone.props.src];
      }
      if (clone.type === "video") {
        if (replacements[clone.props.src]) clone.props.src = replacements[clone.props.src];
        if (replacements[clone.props.poster]) clone.props.poster = replacements[clone.props.poster];
      }
      return clone;
    });
  }

  /*
   * Runs inside the active tab through the extension scripting API.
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
      if (main && (main.innerText || "").trim().length >= 200) {
        return { root: main, usingBody: false };
      }

      // Sites without <article> or <main> still need a main-content root. Score
      // paragraph-bearing containers by text volume, depth, and link density so
      // a site wrapper with navigation and comments does not win over the
      // reading column.
      var scores = new Map();
      var blocks = document.querySelectorAll("p,pre,blockquote,li,h1,h2,h3,h4,h5,h6");
      var skipWithin =
        "nav,aside,footer,header,form,.comments,.comment,.sidebar,.menu,.share," +
        ".social,.newsletter,.ad,.ads,.advert,.advertisement";
      for (var b = 0; b < blocks.length; b += 1) {
        var block = blocks[b];
        if (isHidden(block)) continue;
        try {
          if (block.closest(skipWithin)) continue;
        } catch (error) {
          /* closest is unavailable on detached nodes */
        }
        var blockText = (block.innerText || "").trim();
        if (blockText.length < 20) continue;
        var weight = /^H[1-6]$/.test(block.tagName) ? blockText.length * 0.25 : blockText.length;
        var parent = block.parentElement;
        for (var depth = 0; parent && parent !== document.body && depth < 8; depth += 1) {
          if (/^(DIV|SECTION|ARTICLE|MAIN)$/.test(parent.tagName) && !isNoise(parent, false)) {
            var previous = scores.get(parent) || 0;
            scores.set(parent, previous + weight / (1 + depth * 0.12));
          }
          parent = parent.parentElement;
        }
      }

      var bestRoot = null;
      var bestScore = 0;
      var bestDepth = 0;
      scores.forEach(function (score, el) {
        var allText = (el.innerText || "").trim();
        if (allText.length < 200) return;
        var linkText = 0;
        var links = el.querySelectorAll("a");
        for (var l = 0; l < links.length; l += 1) {
          linkText += (links[l].innerText || "").length;
        }
        var density = Math.min(0.85, linkText / Math.max(1, allText.length));
        var adjusted = score * (1 - density);
        if (adjusted < 200) return;
        var elDepth = 0;
        for (var node = el; node && node !== document.body; node = node.parentElement) elDepth += 1;
        if (adjusted > bestScore * 1.08 || (adjusted > bestScore * 0.88 && elDepth > bestDepth)) {
          bestRoot = el;
          bestScore = adjusted;
          bestDepth = elDepth;
        }
      });
      if (bestRoot) return { root: bestRoot, usingBody: false };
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

    var clipBlockLimit = 400;
    var clipTextLimit = 8000;
    var blockUsingBody = false;

    function isHidden(el) {
      try {
        var cs = window.getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden") return true;
        if (parseFloat(cs.opacity || "1") === 0) return true;
      } catch (error) {
        /* detached nodes have no computed style */
      }
      if (el.hasAttribute("hidden")) return true;
      if ((el.getAttribute("aria-hidden") || "").toLowerCase() === "true") return true;
      return false;
    }

    function pushBlock(out, block) {
      if (out.length >= clipBlockLimit) return;
      if (!block.props) block.props = {};
      if (block.text != null) {
        var text = String(block.text);
        text = block.type === "code"
          ? text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+|\n+$/g, "")
          : cleanText(text);
        block.text = text.slice(0, clipTextLimit);
      }
      if (block.type !== "image" && block.type !== "video" && block.type !== "divider" && !block.text) {
        return;
      }
      out.push(block);
    }

    function inlineTextOf(node) {
      if (!node) return "";
      if (node.nodeType === 3) return node.nodeValue || "";
      if (node.nodeType !== 1) return "";
      var tag = node.tagName;
      if (tag === "BR") return "\n";
      if (tag === "IMG" || tag === "VIDEO" || tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT") {
        return "";
      }
      if (isNoise(node, blockUsingBody) || isHidden(node)) return "";
      var text = "";
      for (var i = 0; i < node.childNodes.length; i += 1) {
        text += inlineTextOf(node.childNodes[i]);
      }
      return text;
    }

    function dimensionOf(el) {
      var attrWidth = parseInt(el.getAttribute("width") || "", 10) || 0;
      var attrHeight = parseInt(el.getAttribute("height") || "", 10) || 0;
      var width = attrWidth > 0 ? attrWidth : (el.naturalWidth || 0);
      var height = attrHeight > 0 ? attrHeight : (el.naturalHeight || 0);
      return {
        width: width > 0 && width <= 4000 ? width : 0,
        height: height > 0 && height <= 4000 ? height : 0
      };
    }

    function addImage(out, img, caption) {
      var raw = img.currentSrc || img.getAttribute("src") ||
        img.getAttribute("data-src") || img.getAttribute("data-original") || "";
      var src = absoluteUrl(raw);
      if (!src) return;
      if (/^data:image\//i.test(src) && src.length > 400000) return;
      var size = dimensionOf(img);
      if (size.width > 0 && size.height > 0 && size.width <= 2 && size.height <= 2) return;
      pushBlock(out, {
        type: "image",
        text: caption || "",
        props: {
          src: src,
          alt: (img.getAttribute("alt") || "").slice(0, 300),
          width: size.width,
          height: size.height
        }
      });
    }

    function addVideo(out, video, caption) {
      var raw = video.currentSrc || video.getAttribute("src") || "";
      if (!raw) {
        var source = video.querySelector("source[src]");
        if (source) raw = source.getAttribute("src");
      }
      var src = absoluteUrl(raw);
      if (!src) return;
      var poster = absoluteUrl(video.getAttribute("poster") || "");
      var size = dimensionOf(video);
      pushBlock(out, {
        type: "video",
        text: caption || "",
        props: { src: src, poster: poster, width: size.width, height: size.height }
      });
    }

    function addHeading(out, el) {
      var tag = el.tagName;
      var type = tag === "H1" ? "heading1" : tag === "H2" ? "heading2" : "heading3";
      var text = cleanText(inlineTextOf(el));
      if (text) pushBlock(out, { type: type, text: text });
    }

    function addParagraph(out, el) {
      var media = el.querySelectorAll("img, video");
      if (media.length) {
        for (var i = 0; i < media.length; i += 1) {
          if (media[i].tagName === "IMG") addImage(out, media[i], "");
          else addVideo(out, media[i], "");
        }
        var text = cleanText(inlineTextOf(el));
        if (text) pushBlock(out, { type: "text", text: text });
        return;
      }
      var plain = cleanText(inlineTextOf(el));
      if (plain) pushBlock(out, { type: "text", text: plain });
    }

    function addCode(out, el) {
      var codeEl = el.querySelector("code") || el;
      var text = String(codeEl.textContent || "");
      if (!text.trim()) return;
      var language = "";
      var cls = String(codeEl.className || "") + " " + String(el.className || "");
      var match = /(?:language|lang)-([a-z0-9+#._-]+)/i.exec(cls);
      if (match) language = match[1].toLowerCase();
      pushBlock(out, {
        type: "code",
        text: text,
        props: language ? { language: language } : {}
      });
    }

    function addList(out, list, ordered) {
      var items = list.children;
      for (var i = 0; i < items.length; i += 1) {
        var item = items[i];
        if (item.tagName !== "LI" || isHidden(item)) continue;
        var buffer = "";
        var nested = [];
        for (var j = 0; j < item.childNodes.length; j += 1) {
          var child = item.childNodes[j];
          if (child.nodeType === 1 && (child.tagName === "UL" || child.tagName === "OL")) {
            nested.push(child);
            continue;
          }
          buffer += inlineTextOf(child);
        }
        var text = cleanText(buffer);
        if (text) pushBlock(out, { type: ordered ? "numbered" : "bullet", text: text });
        for (var k = 0; k < nested.length; k += 1) {
          addList(out, nested[k], nested[k].tagName === "OL");
        }
      }
    }

    function addTable(out, table) {
      var rows = table.rows || [];
      for (var i = 0; i < rows.length && i < 80; i += 1) {
        var cells = rows[i].cells || [];
        var parts = [];
        for (var j = 0; j < cells.length; j += 1) {
          var value = cleanText(inlineTextOf(cells[j]));
          if (value) parts.push(value);
        }
        var line = parts.join(" | ");
        if (line) pushBlock(out, { type: "text", text: line });
      }
    }

    function walkFigure(out, figure) {
      var captionEl = figure.querySelector("figcaption");
      var caption = captionEl ? cleanText(captionEl.textContent) : "";
      var img = figure.querySelector("img");
      if (img) {
        addImage(out, img, caption);
        return;
      }
      var video = figure.querySelector("video");
      if (video) {
        addVideo(out, video, caption);
        return;
      }
      walkBlocks(out, figure);
    }

    var containerTags = {
      DIV: 1, SECTION: 1, ARTICLE: 1, MAIN: 1, HEADER: 1, FOOTER: 1, ASIDE: 1,
      FORM: 1, FIELDSET: 1, DETAILS: 1, SUMMARY: 1, DL: 1, ADDRESS: 1
    };

    function walkBlocks(out, container) {
      var buffer = "";
      function flushText() {
        var text = cleanText(buffer);
        buffer = "";
        if (text) pushBlock(out, { type: "text", text: text });
      }
      var children = container.childNodes;
      for (var i = 0; i < children.length; i += 1) {
        if (out.length >= clipBlockLimit) return;
        var child = children[i];
        if (child.nodeType === 3) {
          buffer += child.nodeValue;
          continue;
        }
        if (child.nodeType !== 1) continue;
        var tag = child.tagName;
        if (isNoise(child, blockUsingBody) || isHidden(child)) continue;
        if (tag === "BR") {
          buffer += "\n";
          continue;
        }
        if (tag === "IMG") {
          flushText();
          addImage(out, child, "");
          continue;
        }
        if (tag === "VIDEO") {
          flushText();
          addVideo(out, child, "");
          continue;
        }
        if (tag === "HR") {
          flushText();
          pushBlock(out, { type: "divider" });
          continue;
        }
        if (tag === "FIGURE") {
          flushText();
          walkFigure(out, child);
          continue;
        }
        if (tag === "TABLE") {
          flushText();
          addTable(out, child);
          continue;
        }
        if (tag === "PRE") {
          flushText();
          addCode(out, child);
          continue;
        }
        if (tag === "UL" || tag === "OL") {
          flushText();
          addList(out, child, tag === "OL");
          continue;
        }
        if (tag === "BLOCKQUOTE") {
          flushText();
          var quote = cleanText(inlineTextOf(child));
          if (quote) pushBlock(out, { type: "quote", text: quote });
          continue;
        }
        if (/^H[1-6]$/.test(tag)) {
          flushText();
          addHeading(out, child);
          continue;
        }
        if (tag === "P" || tag === "DT" || tag === "DD") {
          flushText();
          addParagraph(out, child);
          continue;
        }
        if (tag === "A") {
          var media = child.querySelector("img, video");
          if (media) {
            flushText();
            if (media.tagName === "IMG") addImage(out, media, "");
            else addVideo(out, media, "");
            continue;
          }
        }
        if (containerTags[tag]) {
          flushText();
          walkBlocks(out, child);
          continue;
        }
        buffer += inlineTextOf(child);
      }
      flushText();
    }

    function buildBlocks(root, usingBodyFlag) {
      blockUsingBody = Boolean(usingBodyFlag);
      var out = [];
      if (root) walkBlocks(out, root);
      return out;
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

    var selectionBlocks = [];
    try {
      var blockSel = window.getSelection();
      if (blockSel && blockSel.rangeCount > 0 && !blockSel.isCollapsed) {
        var holder = document.createElement("div");
        holder.appendChild(blockSel.getRangeAt(0).cloneContents());
        selectionBlocks = buildBlocks(holder, false);
      }
    } catch (error) {
      selectionBlocks = [];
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
    var articleBlocks = [];
    var background = "";
    var color = "";
    try {
      if (root) {
        articleHtml = serialize(root, usingBody);
        articleBlocks = buildBlocks(root, usingBody);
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
      selectionBlocks: selectionBlocks,
      articleHtml: articleHtml,
      articleBlocks: articleBlocks,
      selectionLength: selection.length,
      articleLength: article.length,
      title: cleanText(document.title || ""),
      url: String(location.href || ""),
      background: background,
      color: color
    };
  }

  global.JOTXT_COMMON = {
    api: extensionApi,
    contextMenusRemoveAll: contextMenusRemoveAll,
    contextMenusCreate: contextMenusCreate,
    notificationsCreate: notificationsCreate,
    STORAGE_KEY: STORAGE_KEY,
    DEFAULT_SERVICE_URL: DEFAULT_SERVICE_URL,
    MAX_CONTENT: MAX_CONTENT,
    MAX_MEDIA_BYTES: MAX_MEDIA_BYTES,
    MAX_MEDIA_ITEMS: MAX_MEDIA_ITEMS,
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
    importBlockMedia: importBlockMedia,
    extractFromPage: extractFromPage
  };
})(typeof self !== "undefined" ? self : this);
