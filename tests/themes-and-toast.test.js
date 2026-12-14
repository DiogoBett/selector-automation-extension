import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import SelectorThemes from "../extension/themes.js";
import SelectorContent from "../extension/content.js";

function relativeLuminance(hex) {
  const rgb = hex
    .slice(1)
    .match(/.{2}/g)
    .map((part) => parseInt(part, 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("Themes & WCAG Contrast", () => {
  const EXPECTED_TOKENS = [
    "name",
    "bg",
    "surface",
    "text",
    "textMuted",
    "accent",
    "onAccent",
    "border",
    "focusRing",
    "toastBg",
    "toastText",
  ];

  it("defines identical token sets for Cypress and Playwright", () => {
    const cyKeys = Object.keys(SelectorThemes.THEMES.cypress).sort();
    const pwKeys = Object.keys(SelectorThemes.THEMES.playwright).sort();
    expect(cyKeys).toEqual(EXPECTED_TOKENS.slice().sort());
    expect(pwKeys).toEqual(EXPECTED_TOKENS.slice().sort());
    expect(cyKeys).toEqual(pwKeys);
  });

  it("meets WCAG AA 4.5:1 for all text pairs and 3.0:1 for all UI pairs", () => {
    for (const [name, theme] of Object.entries(SelectorThemes.THEMES)) {
      expect(contrastRatio(theme.text, theme.bg), `${name} text/bg`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.text, theme.surface), `${name} text/surface`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.textMuted, theme.bg), `${name} textMuted/bg`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.textMuted, theme.surface), `${name} textMuted/surface`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.onAccent, theme.accent), `${name} onAccent/accent`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.toastText, theme.toastBg), `${name} toastText/toastBg`).toBeGreaterThanOrEqual(4.5);

      expect(contrastRatio(theme.accent, theme.bg), `${name} accent/bg`).toBeGreaterThanOrEqual(3.0);
      expect(contrastRatio(theme.accent, theme.surface), `${name} accent/surface`).toBeGreaterThanOrEqual(3.0);
      expect(contrastRatio(theme.border, theme.bg), `${name} border/bg`).toBeGreaterThanOrEqual(3.0);
      expect(contrastRatio(theme.border, theme.surface), `${name} border/surface`).toBeGreaterThanOrEqual(3.0);
      expect(contrastRatio(theme.focusRing, theme.bg), `${name} focusRing/bg`).toBeGreaterThanOrEqual(3.0);
    }
  });

  it("styles toast using the active framework's toastBg and toastText", () => {
    const dom = new JSDOM("<!DOCTYPE html><html><body></body></html>");
    globalThis.document = dom.window.document;

    try {
      const pwTheme = SelectorThemes.getTheme("playwright");
      const { toast } = SelectorContent.showToast("Playwright: page.getByRole('button')", pwTheme);
      expect(toast.style.backgroundColor).toBe("rgb(27, 27, 29)");
      expect(toast.style.color).toBe("rgb(69, 186, 75)");
    } finally {
      delete globalThis.document;
    }
  });
});
