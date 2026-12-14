(function (root) {
  "use strict";

  function getExt() {
    return root.browser ?? root.chrome;
  }

  function callApi(apiObj, method, ...args) {
    if (!apiObj || typeof apiObj[method] !== "function") {
      return Promise.reject(new Error(`Extension API method "${method}" is unavailable.`));
    }

    // Firefox (and Promise-based Chrome MV3) return a Promise directly.
    // Callback-only Chrome implementations accept a trailing callback.
    try {
      const result = apiObj[method](...args);
      if (result && typeof result.then === "function") {
        return result;
      }
    } catch (syncErr) {
      return Promise.reject(syncErr);
    }

    return new Promise((resolve, reject) => {
      try {
        apiObj[method](...args, (res) => {
          const extApi = getExt();
          const err = extApi?.runtime?.lastError;
          if (err) {
            reject(new Error(err.message || String(err)));
          } else {
            resolve(res);
          }
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  function storageGet(keys) {
    const extApi = getExt();
    return callApi(extApi?.storage?.local, "get", keys);
  }

  function storageSet(items) {
    const extApi = getExt();
    return callApi(extApi?.storage?.local, "set", items);
  }

  function queryActiveTab() {
    const extApi = getExt();
    return callApi(extApi?.tabs, "query", { active: true, currentWindow: true });
  }

  function executeScripts(tabId, files) {
    const extApi = getExt();
    return callApi(extApi?.scripting, "executeScript", {
      target: { tabId },
      files,
    });
  }

  function setActionIcon(imageData) {
    const extApi = getExt();
    return callApi(extApi?.action, "setIcon", { imageData });
  }

  function setActionTitle(title) {
    const extApi = getExt();
    return callApi(extApi?.action, "setTitle", { title });
  }

  async function copyToClipboard(text) {
    if (
      typeof navigator !== "undefined" &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === "function"
    ) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through to execCommand fallback for non-HTTPS or restricted contexts.
      }
    }

    if (typeof document !== "undefined" && document.body) {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.top = "-9999px";
      textarea.style.left = "-9999px";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      try {
        const ok = document.execCommand("copy");
        textarea.remove();
        if (ok) return true;
      } catch {
        textarea.remove();
      }
    }

    throw new Error("Unable to copy text to clipboard.");
  }

  const api = {
    getExt,
    storageGet,
    storageSet,
    queryActiveTab,
    executeScripts,
    setActionIcon,
    setActionTitle,
    copyToClipboard,
  };

  root.ext = getExt();
  root.SelectorExtApi = api;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
