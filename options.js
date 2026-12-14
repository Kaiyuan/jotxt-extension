"use strict";

var C = JOTXT_COMMON;
var I18N = JOTXT_I18N;
var API = C.api();

var state = {
  settings: null,
  language: "en",
  keyVisible: false,
  testing: false,
  status: null
};

var els = {};

document.addEventListener("DOMContentLoaded", function () {
  var manifest = API.runtime && API.runtime.getManifest ? API.runtime.getManifest() : null;
  var versionLabel = document.getElementById("versionLabel");
  if (manifest && (manifest.version_name || manifest.version) && versionLabel) {
    versionLabel.textContent = "v" + (manifest.version_name || manifest.version);
  }

  init().catch(function (error) {
    console.error("JOTXT options:", error);
    setStatus(
      (error && error.message) || "The settings page could not start.",
      "error"
    );
  });
});

async function init() {
  els = {
    languageSelect: document.getElementById("languageSelect"),
    form: document.getElementById("settingsForm"),
    serviceUrl: document.getElementById("serviceUrl"),
    username: document.getElementById("username"),
    apiKey: document.getElementById("apiKey"),
    toggleKey: document.getElementById("toggleKey"),
    status: document.getElementById("status"),
    saveBtn: document.getElementById("saveBtn"),
    testBtn: document.getElementById("testBtn"),
    testLabel: document.getElementById("testLabel"),
    openApp: document.getElementById("openApp")
  };

  state.settings = await C.loadSettings();
  state.language = state.settings.language;

  populateLanguages();
  fillForm();
  wireEvents();
  applyLanguage(state.language);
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

function fillForm() {
  els.serviceUrl.value = state.settings.serviceUrl;
  els.username.value = state.settings.username;
  els.apiKey.value = state.settings.apiKey;
  setKeyVisible(false);
}

function wireEvents() {
  els.form.addEventListener("submit", saveSettings);
  els.testBtn.addEventListener("click", testConnection);
  els.toggleKey.addEventListener("click", function () {
    setKeyVisible(!state.keyVisible);
  });
  els.languageSelect.addEventListener("change", function (event) {
    changeLanguage(event.target.value);
  });
  els.openApp.addEventListener("click", openJotxt);
}

async function changeLanguage(value) {
  var language = I18N.normalizeLanguage(value);
  state.language = language;
  if (state.settings) state.settings.language = language;
  applyLanguage(language);

  try {
    state.settings = await C.patchSettings({ language: language });
  } catch (error) {
    setStatus(String(error && error.message ? error.message : error), "error");
  }
}

function applyLanguage(language) {
  state.language = language;
  els.languageSelect.value = language;
  I18N.apply(document, language, "optionsTitle");
  if (state.testing) {
    els.testLabel.textContent = I18N.t("testing", language);
  }
  updateKeyButton();
  renderStatus();
}

function updateKeyButton() {
  var label = I18N.t(state.keyVisible ? "hideKey" : "showKey", state.language);
  els.toggleKey.textContent = label;
  els.toggleKey.setAttribute("aria-label", label);
  els.toggleKey.setAttribute("aria-pressed", state.keyVisible ? "true" : "false");
}

function setKeyVisible(visible) {
  state.keyVisible = visible;
  els.apiKey.type = visible ? "text" : "password";
  updateKeyButton();
}

async function saveSettings(event) {
  event.preventDefault();

  var normalized = C.normalizeServiceUrl(els.serviceUrl.value);
  if (!normalized) {
    setStatusKey("errorServiceUrl", null, "error");
    els.serviceUrl.focus();
    return;
  }
  els.serviceUrl.value = normalized;

  var language = I18N.normalizeLanguage(els.languageSelect.value);
  var next = {
    serviceUrl: normalized,
    username: els.username.value.trim(),
    apiKey: els.apiKey.value.trim(),
    language: language,
    defaultTags: (state.settings && state.settings.defaultTags) || "web-clip"
  };

  els.saveBtn.disabled = true;
  try {
    state.settings = await C.saveSettings(next);
    state.language = language;
    applyLanguage(language);
    setStatusKey("savedSettings", null, "success");
  } catch (error) {
    setStatus(String(error && error.message ? error.message : error), "error");
  } finally {
    els.saveBtn.disabled = false;
  }
}

async function testConnection() {
  if (state.testing) return;

  var serviceUrl = C.normalizeServiceUrl(els.serviceUrl.value);
  if (!serviceUrl) {
    setStatusKey("errorServiceUrl", null, "error");
    els.serviceUrl.focus();
    return;
  }

  var apiKey = els.apiKey.value.trim();
  if (!apiKey) {
    setStatusKey("errorApiKey", null, "error");
    els.apiKey.focus();
    return;
  }

  setTesting(true);
  setStatusKey("testing", null, "info");

  try {
    var response = await fetch(C.endpoint(serviceUrl, "/api/extension/v1/me"), {
      method: "GET",
      headers: C.authHeaders(apiKey),
      cache: "no-store",
      credentials: "omit"
    });
    var payload = await C.readJson(response);

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        setStatusKey("testUnauthorized", { status: response.status }, "error");
      } else {
        var message =
          payload && typeof payload.error === "string" && payload.error
            ? payload.error
            : I18N.t("errorHttp", state.language, { status: response.status });
        setStatusKey("testFailed", { message: message }, "error");
      }
      return;
    }

    var user = payload && payload.user ? payload.user : {};
    var username = user.username || "";
    var email = user.email || "";
    if (username && email) {
      setStatusKey("testSuccessUserEmail", { username: username, email: email }, "success");
    } else if (username) {
      setStatusKey("testSuccessUser", { username: username }, "success");
    } else {
      setStatusKey("testSuccess", null, "success");
    }
  } catch (error) {
    var errorMessage =
      error && error.name === "TypeError"
        ? I18N.t("errorNetwork", state.language)
        : (error && error.message) || I18N.t("errorNetwork", state.language);
    setStatusKey("testFailed", { message: errorMessage }, "error");
  } finally {
    setTesting(false);
  }
}

function setTesting(testing) {
  state.testing = testing;
  els.testBtn.disabled = testing;
  els.testBtn.setAttribute("aria-busy", testing ? "true" : "false");
  els.testLabel.textContent = I18N.t(testing ? "testing" : "testConnection", state.language);
}

function openJotxt() {
  var serviceUrl = C.normalizeServiceUrl(els.serviceUrl.value);
  if (!serviceUrl) {
    setStatusKey("errorServiceUrl", null, "error");
    els.serviceUrl.focus();
    return;
  }
  try {
    var result = API.tabs.create({ url: serviceUrl });
    if (result && typeof result.catch === "function") result.catch(function () {});
  } catch (error) {
    /* opening a new tab is best-effort */
  }
}

function setStatus(message, tone) {
  state.status = { text: message, tone: tone };
  renderStatus();
}

function setStatusKey(key, vars, tone) {
  state.status = { key: key, vars: vars, tone: tone };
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
