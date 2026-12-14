(function (root) {
  "use strict";

  const NON_INTERACTIVE_TEXT_TAGS = new Set([
    "p",
    "span",
    "div",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "li",
    "dt",
    "dd",
    "td",
    "th",
    "caption",
    "figcaption",
    "blockquote",
    "strong",
    "em",
    "small",
    "label",
  ]);

  const CYPRESS_TEXT_TAGS = new Set([
    "button",
    "a",
    "span",
    "label",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "p",
    "li",
  ]);

  const LABELABLE_TAGS = new Set([
    "input",
    "select",
    "textarea",
    "button",
    "meter",
    "output",
    "progress",
  ]);

  const NAME_FROM_CONTENT_TAGS = new Set([
    "button",
    "a",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "li",
    "label",
    "option",
    "summary",
  ]);

  function normalizeText(str) {
    return typeof str === "string" ? str.replace(/\s+/g, " ").trim() : "";
  }

  function escapeCssIdent(value) {
    if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
      return CSS.escape(value);
    }
    const str = String(value);
    let result = "";
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      const code = str.charCodeAt(i);
      if (code === 0x0000) {
        result += "\uFFFD";
      } else if (
        (code >= 0x0001 && code <= 0x001f) ||
        code === 0x007f ||
        (i === 0 && code >= 0x0030 && code <= 0x0039) ||
        (i === 1 && code >= 0x0030 && code <= 0x0039 && str.charCodeAt(0) === 0x002d)
      ) {
        result += "\\" + code.toString(16) + " ";
      } else if (i === 0 && str.length === 1 && code === 0x002d) {
        result += "\\" + ch;
      } else if (
        code >= 0x0080 ||
        code === 0x002d ||
        code === 0x005f ||
        (code >= 0x0030 && code <= 0x0039) ||
        (code >= 0x0041 && code <= 0x005a) ||
        (code >= 0x0061 && code <= 0x007a)
      ) {
        result += ch;
      } else {
        result += "\\" + ch;
      }
    }
    return result;
  }

  function escapeCssAttrValue(value) {
    return String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  }

  function escapeJsString(value) {
    return String(value)
      .replace(/\\/g, "\\\\")
      .replace(/'/g, "\\'")
      .replace(/\n/g, "\\n")
      .replace(/\r/g, "\\r")
      .replace(/\t/g, "\\t");
  }

  function escapeCypressText(value) {
    return String(value)
      .replace(/\\/g, "\\\\")
      .replace(/"/g, '\\"')
      .replace(/\n/g, "\\n")
      .replace(/\r/g, "\\r")
      .replace(/\t/g, "\\t");
  }

  function resolveRole(element) {
    if (!element || element.nodeType !== 1) return null;

    const explicitRole = element.getAttribute("role");
    if (explicitRole && explicitRole.trim()) {
      const firstRole = explicitRole.trim().split(/\s+/)[0].toLowerCase();
      if (firstRole === "presentation" || firstRole === "none") {
        return null;
      }
      return firstRole;
    }

    const tag = element.tagName.toLowerCase();
    switch (tag) {
      case "button":
        return "button";
      case "a":
        return element.hasAttribute("href") ? "link" : null;
      case "input": {
        const type = (element.getAttribute("type") || "text").toLowerCase();
        if (type === "hidden") return null;
        if (type === "button" || type === "submit" || type === "reset") return "button";
        if (type === "checkbox") return "checkbox";
        if (type === "radio") return "radio";
        if (type === "search") return "searchbox";
        if (type === "number") return "spinbutton";
        if (type === "range") return "slider";
        return "textbox";
      }
      case "select":
        return element.hasAttribute("multiple") ? "listbox" : "combobox";
      case "textarea":
        return "textbox";
      case "h1":
      case "h2":
      case "h3":
      case "h4":
      case "h5":
      case "h6":
        return "heading";
      case "img":
        return element.getAttribute("alt") === "" ? null : "img";
      case "ul":
      case "ol":
        return "list";
      case "li":
        return "listitem";
      case "table":
        return "table";
      case "nav":
        return "navigation";
      default:
        return null;
    }
  }

  function resolveLabelText(element) {
    const doc = element.ownerDocument;
    if (!doc) return "";

    if (element.id) {
      const escapedId = escapeCssAttrValue(element.id);
      const labels = doc.querySelectorAll(`label[for="${escapedId}"]`);
      if (labels.length > 0) {
        const text = Array.from(labels)
          .map((lbl) => normalizeText(lbl.textContent))
          .filter(Boolean)
          .join(" ");
        if (text) return text;
      }
    }

    if (typeof element.closest === "function") {
      const wrappingLabel = element.closest("label");
      if (wrappingLabel) {
        const clone = wrappingLabel.cloneNode(true);
        const nestedControls = clone.querySelectorAll("input, select, textarea, button");
        nestedControls.forEach((ctrl) => ctrl.remove());
        const text = normalizeText(clone.textContent);
        if (text) return text;
      }
    }

    return "";
  }

  function resolveAccessibleName(element) {
    if (!element || element.nodeType !== 1) return "";
    const doc = element.ownerDocument;

    const labelledBy = element.getAttribute("aria-labelledby");
    if (labelledBy && doc) {
      const parts = labelledBy
        .trim()
        .split(/\s+/)
        .map((id) => doc.getElementById(id))
        .filter(Boolean)
        .map((el) => normalizeText(el.textContent))
        .filter(Boolean);
      if (parts.length > 0) return parts.join(" ");
    }

    const ariaLabel = normalizeText(element.getAttribute("aria-label"));
    if (ariaLabel) return ariaLabel;

    const labelText = resolveLabelText(element);
    if (labelText) return labelText;

    const tag = element.tagName.toLowerCase();
    if (tag === "input") {
      const type = (element.getAttribute("type") || "text").toLowerCase();
      if (type === "button" || type === "submit" || type === "reset") {
        const val = normalizeText(element.getAttribute("value"));
        if (val) return val;
      }
    }

    const alt = normalizeText(element.getAttribute("alt"));
    if (alt) return alt;

    if (NAME_FROM_CONTENT_TAGS.has(tag) || element.hasAttribute("role")) {
      const contentName = normalizeText(element.textContent);
      if (contentName) return contentName;
    }

    const title = normalizeText(element.getAttribute("title"));
    if (title) return title;

    return "";
  }

  function countCssMatches(doc, cssSelector) {
    try {
      return doc.querySelectorAll(cssSelector).length;
    } catch {
      return 0;
    }
  }

  function buildCypressCandidates(element) {
    const candidates = [];
    const tag = element.tagName.toLowerCase();

    const dataCy = element.getAttribute("data-cy");
    if (dataCy) {
      const sel = `[data-cy="${escapeCssAttrValue(dataCy)}"]`;
      candidates.push({ selector: sel, count: (doc) => countCssMatches(doc, sel) });
    }

    const dataTest = element.getAttribute("data-test");
    if (dataTest) {
      const sel = `[data-test="${escapeCssAttrValue(dataTest)}"]`;
      candidates.push({ selector: sel, count: (doc) => countCssMatches(doc, sel) });
    }

    const dataTestId = element.getAttribute("data-testid");
    if (dataTestId) {
      const sel = `[data-testid="${escapeCssAttrValue(dataTestId)}"]`;
      candidates.push({ selector: sel, count: (doc) => countCssMatches(doc, sel) });
    }

    if (element.id) {
      const sel = `#${escapeCssIdent(element.id)}`;
      candidates.push({ selector: sel, count: (doc) => countCssMatches(doc, sel) });
    }

    const nameAttr = element.getAttribute("name");
    if (nameAttr) {
      const sel = `[name="${escapeCssAttrValue(nameAttr)}"]`;
      candidates.push({ selector: sel, count: (doc) => countCssMatches(doc, sel) });
    }

    const typeAttr = element.getAttribute("type");
    if (tag && typeAttr) {
      const sel = `${tag}[type="${escapeCssAttrValue(typeAttr)}"]`;
      candidates.push({ selector: sel, count: (doc) => countCssMatches(doc, sel) });
    }

    if (typeof element.className === "string" && element.className.trim()) {
      const classes = element.className
        .trim()
        .split(/\s+/)
        .map(escapeCssIdent)
        .join(".");
      if (classes) {
        const sel = `.${classes}`;
        candidates.push({ selector: sel, count: (doc) => countCssMatches(doc, sel) });
      }
    }

    const text = normalizeText(element.textContent);
    if (CYPRESS_TEXT_TAGS.has(tag) && text) {
      const sel = `cy.contains("${escapeCypressText(text)}")`;
      candidates.push({
        selector: sel,
        count: (doc) =>
          Array.from(doc.querySelectorAll(tag)).filter((el) =>
            normalizeText(el.textContent).includes(text)
          ).length,
      });
    }

    candidates.push({ selector: tag, count: (doc) => countCssMatches(doc, tag) });
    return candidates;
  }

  function buildPlaywrightCssFallback(element) {
    const tag = element.tagName.toLowerCase();
    if (element.id) return `#${escapeCssIdent(element.id)}`;
    const nameAttr = element.getAttribute("name");
    if (nameAttr) return `[name="${escapeCssAttrValue(nameAttr)}"]`;
    const typeAttr = element.getAttribute("type");
    if (tag && typeAttr) return `${tag}[type="${escapeCssAttrValue(typeAttr)}"]`;
    if (typeof element.className === "string" && element.className.trim()) {
      const classes = element.className
        .trim()
        .split(/\s+/)
        .map(escapeCssIdent)
        .join(".");
      if (classes) return `.${classes}`;
    }
    return tag;
  }

  function buildPlaywrightCandidates(element, testIdAttribute) {
    const candidates = [];
    const tag = element.tagName.toLowerCase();
    const role = resolveRole(element);
    const name = resolveAccessibleName(element);

    if (role && name) {
      const sel = `page.getByRole('${escapeJsString(role)}', { name: '${escapeJsString(name)}' })`;
      candidates.push({
        selector: sel,
        count: (doc) =>
          Array.from(doc.querySelectorAll("*")).filter(
            (el) => resolveRole(el) === role && resolveAccessibleName(el) === name
          ).length,
      });
    }

    if (LABELABLE_TAGS.has(tag)) {
      const label =
        normalizeText(element.getAttribute("aria-label")) || resolveLabelText(element);
      if (label) {
        const sel = `page.getByLabel('${escapeJsString(label)}')`;
        candidates.push({
          selector: sel,
          count: (doc) =>
            Array.from(doc.querySelectorAll("input, select, textarea, button, meter, output, progress")).filter(
              (el) =>
                (normalizeText(el.getAttribute("aria-label")) || resolveLabelText(el)) === label
            ).length,
        });
      }
    }

    const placeholder = normalizeText(element.getAttribute("placeholder"));
    if (placeholder) {
      const sel = `page.getByPlaceholder('${escapeJsString(placeholder)}')`;
      candidates.push({
        selector: sel,
        count: (doc) =>
          countCssMatches(doc, `[placeholder="${escapeCssAttrValue(placeholder)}"]`),
      });
    }

    if (NON_INTERACTIVE_TEXT_TAGS.has(tag)) {
      const text = normalizeText(element.textContent);
      if (text) {
        const sel = `page.getByText('${escapeJsString(text)}')`;
        candidates.push({
          selector: sel,
          count: (doc) =>
            Array.from(doc.querySelectorAll("*")).filter(
              (el) =>
                NON_INTERACTIVE_TEXT_TAGS.has(el.tagName.toLowerCase()) &&
                normalizeText(el.textContent) === text
            ).length,
        });
      }
    }

    const alt = normalizeText(element.getAttribute("alt"));
    if (alt) {
      const sel = `page.getByAltText('${escapeJsString(alt)}')`;
      candidates.push({
        selector: sel,
        count: (doc) => countCssMatches(doc, `[alt="${escapeCssAttrValue(alt)}"]`),
      });
    }

    const title = normalizeText(element.getAttribute("title"));
    if (title) {
      const sel = `page.getByTitle('${escapeJsString(title)}')`;
      candidates.push({
        selector: sel,
        count: (doc) => countCssMatches(doc, `[title="${escapeCssAttrValue(title)}"]`),
      });
    }

    const attrName = testIdAttribute || "data-testid";
    const testId = element.getAttribute(attrName);
    if (testId) {
      const sel = `page.getByTestId('${escapeJsString(testId)}')`;
      candidates.push({
        selector: sel,
        count: (doc) =>
          countCssMatches(doc, `[${escapeCssIdent(attrName)}="${escapeCssAttrValue(testId)}"]`),
      });
    }

    const cssFallback = buildPlaywrightCssFallback(element);
    const locatorSel = `page.locator('${escapeJsString(cssFallback)}')`;
    candidates.push({
      selector: locatorSel,
      count: (doc) => countCssMatches(doc, cssFallback),
    });

    return candidates;
  }

  function pickCandidate(candidates, element, framework, checkUniqueness) {
    const doc = element.ownerDocument;
    const canCheck = Boolean(checkUniqueness && doc && element.isConnected);

    if (!canCheck) {
      return {
        selector: candidates[0].selector,
        matchCount: null,
        isUnique: null,
        suggestion: null,
      };
    }

    let firstCount = null;
    for (let i = 0; i < candidates.length; i++) {
      const count = candidates[i].count(doc);
      if (i === 0) firstCount = count;
      if (count === 1) {
        return {
          selector: candidates[i].selector,
          matchCount: 1,
          isUnique: true,
          suggestion: null,
        };
      }
    }

    const fallbackCount = firstCount ?? candidates[0].count(doc);
    const suggestion =
      framework === "playwright"
        ? "Consider narrowing or chaining .nth(n) or .first()."
        : "Consider narrowing or chaining .eq(n).";

    return {
      selector: candidates[0].selector,
      matchCount: fallbackCount,
      isUnique: fallbackCount <= 1,
      suggestion: fallbackCount > 1 ? suggestion : null,
    };
  }

  function generateSelector(element, framework = "cypress", options = {}) {
    if (!element || element.nodeType !== 1) {
      throw new Error("generateSelector requires a DOM Element.");
    }
    const fw = framework === "playwright" ? "playwright" : "cypress";
    const checkUniqueness = options.checkUniqueness !== false;
    const testIdAttribute = options.testIdAttribute || "data-testid";

    const candidates =
      fw === "playwright"
        ? buildPlaywrightCandidates(element, testIdAttribute)
        : buildCypressCandidates(element);

    return pickCandidate(candidates, element, fw, checkUniqueness);
  }

  const exported = {
    generateSelector,
    resolveRole,
    resolveAccessibleName,
    escapeCssIdent,
    escapeCssAttrValue,
    escapeJsString,
  };

  root.SelectorEngine = exported;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
