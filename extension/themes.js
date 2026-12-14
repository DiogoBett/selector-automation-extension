(function (root) {
  "use strict";

  const THEMES = {
    cypress: {
      name: "Cypress",
      bg: "#1B1E2E",
      surface: "#252A40",
      text: "#F4F6FA",
      textMuted: "#B8C0D4",
      accent: "#69D3A7",
      onAccent: "#0E2219",
      border: "#6E789C",
      focusRing: "#69D3A7",
      toastBg: "#1B1E2E",
      toastText: "#69D3A7",
    },
    playwright: {
      name: "Playwright",
      bg: "#1B1B1D",
      surface: "#262629",
      text: "#F5F5F7",
      textMuted: "#B5B5BD",
      accent: "#2EAD33",
      onAccent: "#081C09",
      border: "#70707C",
      focusRing: "#45BA4B",
      toastBg: "#1B1B1D",
      toastText: "#45BA4B",
    },
  };

  function getTheme(framework) {
    return THEMES[framework] || THEMES.cypress;
  }

  const exported = {
    THEMES,
    getTheme,
  };

  root.SelectorThemes = exported;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
