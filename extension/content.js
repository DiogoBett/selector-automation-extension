(function (root) {
  "use strict";

  const TOAST_HOST_ID = "selector-automation-toast-host";

  function showToast(message, theme, warning) {
    const doc = document;
    const existing = doc.getElementById(TOAST_HOST_ID);
    if (existing) existing.remove();

    const host = doc.createElement("div");
    host.id = TOAST_HOST_ID;
    host.style.all = "initial";
    host.style.position = "fixed";
    host.style.bottom = "20px";
    host.style.right = "20px";
    host.style.zIndex = "2147483647";
    host.style.pointerEvents = "none";

    const shadow = typeof host.attachShadow === "function" ? host.attachShadow({ mode: "open" }) : host;

    const toast = doc.createElement("div");
    toast.className = "selector-toast";
    toast.style.backgroundColor = theme.toastBg;
    toast.style.color = theme.toastText;
    toast.style.border = `1px solid ${theme.border}`;
    toast.style.borderRadius = "6px";
    toast.style.padding = "10px 14px";
    toast.style.maxWidth = "380px";
    toast.style.fontFamily = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
    toast.style.fontSize = "13px";
    toast.style.lineHeight = "1.4";
    toast.style.boxShadow = "0 4px 12px rgba(0, 0, 0, 0.35)";
    toast.style.opacity = "0";
    toast.style.transform = "translateY(12px)";
    toast.style.transition = "opacity 0.2s ease, transform 0.2s ease";
    toast.style.wordBreak = "break-word";

    const mainLine = doc.createElement("div");
    mainLine.textContent = message;
    mainLine.style.fontWeight = "600";
    toast.appendChild(mainLine);

    if (warning) {
      const warnLine = doc.createElement("div");
      warnLine.textContent = warning;
      warnLine.style.marginTop = "4px";
      warnLine.style.fontSize = "12px";
      warnLine.style.color = theme.textMuted;
      toast.appendChild(warnLine);
    }

    shadow.appendChild(toast);
    doc.body.appendChild(host);

    setTimeout(() => {
      toast.style.opacity = "1";
      toast.style.transform = "translateY(0)";
    }, 0);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(12px)";
      setTimeout(() => {
        host.remove();
      }, 250);
    }, 3500);

    return { host, toast };
  }

  function activatePicker() {
    if (root.__selectorExtensionActive) return;
    root.__selectorExtensionActive = true;

    const previousCursor = document.body.style.cursor;
    document.body.style.cursor = "crosshair";

    async function handleClick(event) {
      event.preventDefault();
      event.stopPropagation();

      document.body.style.cursor = previousCursor;
      root.__selectorExtensionActive = false;

      const element = event.target;
      const api = root.SelectorExtApi;
      const themes = root.SelectorThemes;
      const engine = root.SelectorEngine;

      let framework = "cypress";
      let testIdAttribute = "data-testid";

      try {
        const stored = await api.storageGet(["framework", "testIdAttribute"]);
        if (stored && stored.framework === "playwright") {
          framework = "playwright";
        }
        if (stored && typeof stored.testIdAttribute === "string" && stored.testIdAttribute.trim()) {
          testIdAttribute = stored.testIdAttribute.trim();
        }
      } catch {
        // Fallback to defaults.
      }

      const theme = themes.getTheme(framework);
      const result = engine.generateSelector(element, framework, {
        testIdAttribute,
        checkUniqueness: true,
      });

      const warning =
        result.matchCount > 1
          ? `${result.matchCount} matches found on page. ${result.suggestion}`
          : null;

      try {
        await api.copyToClipboard(result.selector);
        showToast(`${theme.name}: ${result.selector}`, theme, warning);
      } catch {
        showToast(`${theme.name} (copy failed): ${result.selector}`, theme, warning);
      }
    }

    document.addEventListener("click", handleClick, { once: true, capture: true });
  }

  if (typeof document !== "undefined" && typeof module === "undefined") {
    activatePicker();
  }

  const exported = { showToast, activatePicker, TOAST_HOST_ID };
  root.SelectorContent = exported;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
