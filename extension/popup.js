(function (root) {
  "use strict";

  const STORAGE_KEY_FRAMEWORK = "framework";
  const STORAGE_KEY_TEST_ID = "testIdAttribute";
  const DEFAULT_FRAMEWORK = "cypress";
  const DEFAULT_TEST_ID = "data-testid";
  const ICON_SIZES = [16, 32, 48, 128];

  function drawCrosshairIcon(theme) {
    if (typeof document === "undefined") return null;
    const accentColor = typeof theme === "string" ? theme : theme.accent;
    const bgColor = typeof theme === "string" ? "#1B1E2E" : theme.bg;
    const borderColor = typeof theme === "string" ? "#6E789C" : theme.border;

    const imageData = {};
    for (const size of ICON_SIZES) {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
      if (!ctx) return null;

      const pad = Math.max(1, size * 0.06);
      const badgeSize = size - pad * 2;
      const cornerRadius = size * 0.22;
      const center = size / 2;
      const ringRadius = size * 0.25;
      const strokeWidth = Math.max(1.4, size * 0.09);

      ctx.clearRect(0, 0, size, size);

      // Rounded badge background for contrast on both light and dark browser toolbars.
      ctx.beginPath();
      ctx.roundRect(pad, pad, badgeSize, badgeSize, cornerRadius);
      ctx.fillStyle = bgColor;
      ctx.fill();
      ctx.lineWidth = Math.max(1, size * 0.05);
      ctx.strokeStyle = borderColor;
      ctx.stroke();

      // Target crosshair glyph in theme accent.
      ctx.strokeStyle = accentColor;
      ctx.fillStyle = accentColor;
      ctx.lineWidth = strokeWidth;
      ctx.lineCap = "round";

      ctx.beginPath();
      ctx.arc(center, center, ringRadius, 0, Math.PI * 2);
      ctx.stroke();

      const tickInner = ringRadius * 0.58;
      const tickOuter = size * 0.37;
      const dirs = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ];
      for (const [dx, dy] of dirs) {
        ctx.beginPath();
        ctx.moveTo(center + dx * tickInner, center + dy * tickInner);
        ctx.lineTo(center + dx * tickOuter, center + dy * tickOuter);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(center, center, Math.max(1.1, size * 0.075), 0, Math.PI * 2);
      ctx.fill();

      imageData[size] = ctx.getImageData(0, 0, size, size);
    }
    return imageData;
  }

  async function syncToolbarAction(api, theme) {
    const title = `Selector Automation Extension - ${theme.name}`;
    try {
      await api.setActionTitle(title);
    } catch {
      // Ignore in test environments without browser action API.
    }
    const iconData = drawCrosshairIcon(theme);
    if (iconData) {
      try {
        await api.setActionIcon(iconData);
      } catch {
        // Ignore in test environments without browser action API.
      }
    }
  }

  async function initPopup(deps = {}) {
    const doc = deps.document || document;
    const api = deps.api || root.SelectorExtApi;
    const themes = deps.themes || root.SelectorThemes;
    const engine = deps.engine || root.SelectorEngine;

    const rootEl = doc.documentElement;
    const wordmarkEl = doc.getElementById("framework-wordmark");
    const toggleGroup = doc.getElementById("framework-toggle");
    const radioButtons = Array.from(doc.querySelectorAll('#framework-toggle [role="radio"]'));
    const pwSettings = doc.getElementById("playwright-settings");
    const testIdInput = doc.getElementById("test-id-attr");
    const pickButton = doc.getElementById("simple-selector");
    const htmlInput = doc.getElementById("element-html");
    const getSelectorButton = doc.getElementById("get-selector");
    const selectorOutput = doc.getElementById("selector-output");
    const uniquenessNote = doc.getElementById("uniqueness-note");

    let currentFramework = DEFAULT_FRAMEWORK;
    let currentTestIdAttr = DEFAULT_TEST_ID;
    let hasGeneratedOutput = false;

    function applyFrameworkUI(framework) {
      const fw = framework === "playwright" ? "playwright" : "cypress";
      currentFramework = fw;
      const theme = themes.getTheme(fw);

      rootEl.setAttribute("data-framework", fw);
      if (wordmarkEl) wordmarkEl.textContent = theme.name;

      for (const btn of radioButtons) {
        const isSelected = btn.getAttribute("data-value") === fw;
        btn.setAttribute("aria-checked", isSelected ? "true" : "false");
        btn.setAttribute("tabindex", isSelected ? "0" : "-1");
      }

      if (pwSettings) {
        pwSettings.hidden = fw !== "playwright";
      }

      return theme;
    }

    function renderOutput(selector, framework) {
      const labelText =
        framework === "playwright"
          ? "Generated Playwright Locator:"
          : "Generated Cypress Selector:";
      selectorOutput.textContent = "";

      const labelSpan = doc.createElement("span");
      labelSpan.className = "output-label";
      labelSpan.textContent = labelText;

      const codeEl = doc.createElement("code");
      codeEl.textContent = selector;

      selectorOutput.appendChild(labelSpan);
      selectorOutput.appendChild(codeEl);

      if (uniquenessNote) {
        uniquenessNote.textContent = "Uniqueness cannot be checked in pasted-HTML mode.";
        uniquenessNote.hidden = false;
      }
      hasGeneratedOutput = true;
    }

    async function generateFromHtml(shouldCopy) {
      const htmlSnippet = htmlInput.value;
      if (!htmlSnippet.trim()) {
        selectorOutput.textContent = "Please paste a valid HTML snippet.";
        if (uniquenessNote) uniquenessNote.hidden = true;
        hasGeneratedOutput = false;
        return;
      }

      try {
        const ParserCtor = root.DOMParser || doc.defaultView?.DOMParser;
        const parser = new ParserCtor();
        const parsedDoc = parser.parseFromString(htmlSnippet, "text/html");
        const element = parsedDoc.body.firstElementChild;

        if (!element) {
          selectorOutput.textContent = "Invalid HTML snippet. Please try again.";
          if (uniquenessNote) uniquenessNote.hidden = true;
          hasGeneratedOutput = false;
          return;
        }

        const result = engine.generateSelector(element, currentFramework, {
          testIdAttribute: currentTestIdAttr,
          checkUniqueness: false,
        });

        renderOutput(result.selector, currentFramework);

        if (shouldCopy) {
          await api.copyToClipboard(result.selector);
        }
      } catch (error) {
        selectorOutput.textContent = "An error occurred while processing the HTML. Please try again.";
        if (uniquenessNote) uniquenessNote.hidden = true;
        hasGeneratedOutput = false;
      }
    }

    async function selectFramework(fw, { persist = true, focusBtn = false } = {}) {
      const normalized = fw === "playwright" ? "playwright" : "cypress";
      const theme = applyFrameworkUI(normalized);

      if (focusBtn) {
        const targetBtn = radioButtons.find((b) => b.getAttribute("data-value") === normalized);
        if (targetBtn) targetBtn.focus();
      }

      if (persist) {
        try {
          await api.storageSet({ [STORAGE_KEY_FRAMEWORK]: normalized });
        } catch {
          // Ignore storage errors if unavailable.
        }
      }

      await syncToolbarAction(api, theme);

      if (hasGeneratedOutput && htmlInput.value.trim()) {
        await generateFromHtml(false);
      }
    }

    // Load persisted preferences before revealing the popup to prevent theme flash.
    try {
      const stored = await api.storageGet([STORAGE_KEY_FRAMEWORK, STORAGE_KEY_TEST_ID]);
      if (stored && stored[STORAGE_KEY_FRAMEWORK]) {
        currentFramework = stored[STORAGE_KEY_FRAMEWORK];
      }
      if (stored && typeof stored[STORAGE_KEY_TEST_ID] === "string" && stored[STORAGE_KEY_TEST_ID].trim()) {
        currentTestIdAttr = stored[STORAGE_KEY_TEST_ID].trim();
      }
    } catch {
      // Fallback to defaults.
    }

    if (testIdInput) {
      testIdInput.value = currentTestIdAttr;
      testIdInput.addEventListener("input", async () => {
        const val = testIdInput.value.trim() || DEFAULT_TEST_ID;
        currentTestIdAttr = val;
        try {
          await api.storageSet({ [STORAGE_KEY_TEST_ID]: val });
        } catch {
          // Ignore storage errors.
        }
        if (hasGeneratedOutput && htmlInput.value.trim() && currentFramework === "playwright") {
          await generateFromHtml(false);
        }
      });
    }

    const initialTheme = applyFrameworkUI(currentFramework);
    rootEl.setAttribute("data-ready", "true");
    await syncToolbarAction(api, initialTheme);

    for (const btn of radioButtons) {
      btn.addEventListener("click", () => {
        selectFramework(btn.getAttribute("data-value"), { persist: true });
      });
    }

    if (toggleGroup) {
      toggleGroup.addEventListener("keydown", (event) => {
        const idx = radioButtons.indexOf(doc.activeElement);
        if (idx === -1) return;

        if (event.key === "ArrowRight" || event.key === "ArrowDown") {
          event.preventDefault();
          const next = radioButtons[(idx + 1) % radioButtons.length];
          selectFramework(next.getAttribute("data-value"), { persist: true, focusBtn: true });
        } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
          event.preventDefault();
          const prev = radioButtons[(idx - 1 + radioButtons.length) % radioButtons.length];
          selectFramework(prev.getAttribute("data-value"), { persist: true, focusBtn: true });
        } else if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          selectFramework(radioButtons[idx].getAttribute("data-value"), { persist: true });
        }
      });
    }

    if (pickButton) {
      pickButton.addEventListener("click", async () => {
        try {
          const tabs = await api.queryActiveTab();
          if (tabs && tabs[0]) {
            await api.executeScripts(tabs[0].id, [
              "browser-api.js",
              "themes.js",
              "selector-engine.js",
              "content.js",
            ]);
          }
        } catch (err) {
          selectorOutput.textContent = "Unable to activate element picker on this page.";
        }
      });
    }

    if (getSelectorButton) {
      getSelectorButton.addEventListener("click", () => {
        generateFromHtml(true);
      });
    }

    return {
      getFramework: () => currentFramework,
      selectFramework,
      generateFromHtml,
    };
  }

  if (typeof document !== "undefined" && document.getElementById("framework-toggle")) {
    initPopup();
  }

  const exported = { initPopup, drawCrosshairIcon, syncToolbarAction };
  root.SelectorPopup = exported;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
