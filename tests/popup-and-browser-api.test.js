import { describe, it, expect, vi, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { JSDOM } from "jsdom";
import { fileURLToPath } from "node:url";
import SelectorThemes from "../extension/themes.js";
import SelectorEngine from "../extension/selector-engine.js";
import SelectorPopup from "../extension/popup.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const popupHtmlPath = path.resolve(__dirname, "../extension/popup.html");
const browserApiPath = path.resolve(__dirname, "../extension/browser-api.js");

afterEach(() => {
  delete globalThis.browser;
  delete globalThis.chrome;
  delete globalThis.ext;
  delete globalThis.SelectorExtApi;
});

describe("Browser API shim", () => {
  it("resolves ext to browser when present, otherwise chrome", () => {
    const require = createRequire(import.meta.url);
    const resolvedPath = require.resolve("../extension/browser-api.js");
    const browserMock = { name: "firefox-browser" };
    const chromeMock = { name: "chrome-api" };

    globalThis.browser = browserMock;
    globalThis.chrome = chromeMock;
    delete require.cache[resolvedPath];
    const mod1 = require(resolvedPath);
    expect(mod1.getExt()).toBe(browserMock);
    expect(globalThis.ext).toBe(browserMock);

    delete globalThis.browser;
    delete require.cache[resolvedPath];
    const mod2 = require(resolvedPath);
    expect(mod2.getExt()).toBe(chromeMock);
    expect(globalThis.ext).toBe(chromeMock);
    expect(fs.existsSync(browserApiPath)).toBe(true);
  });
});

describe("Popup toggle & live regeneration", () => {
  function setupPopupDom(initialStorage = {}) {
    const html = fs.readFileSync(popupHtmlPath, "utf8");
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    const store = { ...initialStorage };

    const api = {
      storageGet: vi.fn(async (keys) => {
        const res = {};
        for (const k of keys) {
          if (k in store) res[k] = store[k];
        }
        return res;
      }),
      storageSet: vi.fn(async (items) => {
        Object.assign(store, items);
      }),
      queryActiveTab: vi.fn(async () => [{ id: 1 }]),
      executeScripts: vi.fn(async () => {}),
      setActionIcon: vi.fn(async () => {}),
      setActionTitle: vi.fn(async () => {}),
      copyToClipboard: vi.fn(async () => true),
    };

    return { dom, doc, store, api };
  }

  it("defaults to cypress, sets data-framework, and loads persisted framework", async () => {
    const { doc, api } = setupPopupDom();
    await SelectorPopup.initPopup({
      document: doc,
      api,
      themes: SelectorThemes,
      engine: SelectorEngine,
    });

    expect(doc.documentElement.getAttribute("data-framework")).toBe("cypress");
    expect(doc.documentElement.getAttribute("data-ready")).toBe("true");
    expect(doc.getElementById("toggle-cypress").getAttribute("aria-checked")).toBe("true");
    expect(doc.getElementById("toggle-playwright").getAttribute("aria-checked")).toBe("false");
    expect(api.setActionTitle).toHaveBeenCalledWith("Selector Automation Extension - Cypress");

    const saved = setupPopupDom({ framework: "playwright" });
    await SelectorPopup.initPopup({
      document: saved.doc,
      api: saved.api,
      themes: SelectorThemes,
      engine: SelectorEngine,
    });
    expect(saved.doc.documentElement.getAttribute("data-framework")).toBe("playwright");
    expect(saved.doc.getElementById("toggle-playwright").getAttribute("aria-checked")).toBe("true");
  });

  it("saves selection and regenerates pasted-HTML output on toggle without copying", async () => {
    const { doc, store, api } = setupPopupDom();
    globalThis.DOMParser = doc.defaultView.DOMParser;

    try {
      await SelectorPopup.initPopup({
        document: doc,
        api,
        themes: SelectorThemes,
        engine: SelectorEngine,
      });

      const htmlInput = doc.getElementById("element-html");
      htmlInput.value = '<button data-cy="save-btn">Save</button>';
      doc.getElementById("get-selector").click();
      await new Promise((r) => setTimeout(r, 0));

      expect(doc.getElementById("selector-output").textContent).toContain('[data-cy="save-btn"]');
      expect(api.copyToClipboard).toHaveBeenCalledTimes(1);

      doc.getElementById("toggle-playwright").click();
      await new Promise((r) => setTimeout(r, 0));

      expect(store.framework).toBe("playwright");
      expect(doc.documentElement.getAttribute("data-framework")).toBe("playwright");
      expect(doc.getElementById("selector-output").textContent).toContain(
        "page.getByRole('button', { name: 'Save' })"
      );
      expect(api.copyToClipboard).toHaveBeenCalledTimes(1);
    } finally {
      delete globalThis.DOMParser;
    }
  });
});
