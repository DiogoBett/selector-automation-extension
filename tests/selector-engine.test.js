import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import SelectorEngine from "../extension/selector-engine.js";

function makeDoc(html) {
  const dom = new JSDOM(`<!DOCTYPE html><html><body>${html}</body></html>`);
  return dom.window.document;
}

describe("SelectorEngine - Cypress", () => {
  it("follows priority order: data-cy > data-test > data-testid > id > name > tag[type] > classes > cy.contains > tag", () => {
    const doc = makeDoc(`
      <button id="btn-id" name="btn-name" type="submit" class="btn primary" data-testid="tid" data-test="dt" data-cy="cy">Save</button>
    `);
    const btn = doc.querySelector("button");
    expect(SelectorEngine.generateSelector(btn, "cypress").selector).toBe('[data-cy="cy"]');

    btn.removeAttribute("data-cy");
    expect(SelectorEngine.generateSelector(btn, "cypress").selector).toBe('[data-test="dt"]');

    btn.removeAttribute("data-test");
    expect(SelectorEngine.generateSelector(btn, "cypress").selector).toBe('[data-testid="tid"]');

    btn.removeAttribute("data-testid");
    expect(SelectorEngine.generateSelector(btn, "cypress").selector).toBe("#btn-id");

    btn.removeAttribute("id");
    expect(SelectorEngine.generateSelector(btn, "cypress").selector).toBe('[name="btn-name"]');

    btn.removeAttribute("name");
    expect(SelectorEngine.generateSelector(btn, "cypress").selector).toBe('button[type="submit"]');

    btn.removeAttribute("type");
    expect(SelectorEngine.generateSelector(btn, "cypress").selector).toBe(".btn.primary");

    btn.removeAttribute("class");
    expect(SelectorEngine.generateSelector(btn, "cypress").selector).toBe('cy.contains("Save")');

    btn.textContent = "";
    expect(SelectorEngine.generateSelector(btn, "cypress").selector).toBe("button");
  });

  it("escapes special characters in ids, classes, and attribute values", () => {
    const doc = makeDoc(`
      <div id="user:1.name" data-cy='a"b\\c'></div>
      <span class="123-bad foo:bar"></span>
    `);
    const div = doc.querySelector("div");
    expect(SelectorEngine.generateSelector(div, "cypress").selector).toBe('[data-cy="a\\"b\\\\c"]');

    div.removeAttribute("data-cy");
    const idSel = SelectorEngine.generateSelector(div, "cypress").selector;
    expect(idSel).toBe("#user\\:1\\.name");
    expect(doc.querySelectorAll(idSel).length).toBe(1);

    const span = doc.querySelector("span");
    const classSel = SelectorEngine.generateSelector(span, "cypress").selector;
    expect(doc.querySelectorAll(classSel).length).toBe(1);
  });

  it("skips non-unique strategies and uses cy.contains when classes are shared", () => {
    const doc = makeDoc(`
      <button class="btn">Cancel</button>
      <button class="btn">Submit</button>
    `);
    const submitBtn = doc.querySelectorAll("button")[1];
    const result = SelectorEngine.generateSelector(submitBtn, "cypress");
    expect(result.selector).toBe('cy.contains("Submit")');
    expect(result.isUnique).toBe(true);
    expect(result.matchCount).toBe(1);
  });
});

describe("SelectorEngine - Playwright", () => {
  it("follows strategy order: getByRole > getByLabel > getByPlaceholder > getByText > getByAltText > getByTitle > getByTestId > locator", () => {
    const doc = makeDoc(`
      <button title="Save title" data-testid="save-btn">Save</button>
      <label for="email-input">Email</label>
      <input id="email-input" type="email" placeholder="you@example.com" data-testid="email-tid" />
      <input id="ph-only" placeholder="Search..." data-testid="ph-tid" />
      <p data-testid="p-tid">Welcome back</p>
      <img alt="Company Logo" title="Logo" data-testid="img-tid" />
      <div title="Info panel" data-testid="div-tid"></div>
      <div data-testid="only-tid"></div>
      <section id="sec-1" class="box"></section>
    `);

    expect(SelectorEngine.generateSelector(doc.querySelector("button"), "playwright").selector).toBe(
      "page.getByRole('button', { name: 'Save' })"
    );
    expect(SelectorEngine.generateSelector(doc.getElementById("email-input"), "playwright").selector).toBe(
      "page.getByRole('textbox', { name: 'Email' })"
    );
    expect(SelectorEngine.generateSelector(doc.getElementById("ph-only"), "playwright").selector).toBe(
      "page.getByPlaceholder('Search...')"
    );
    expect(SelectorEngine.generateSelector(doc.querySelector("p"), "playwright").selector).toBe(
      "page.getByText('Welcome back')"
    );
    expect(SelectorEngine.generateSelector(doc.querySelector("img"), "playwright").selector).toBe(
      "page.getByRole('img', { name: 'Company Logo' })"
    );
    expect(SelectorEngine.generateSelector(doc.querySelector("div[title]"), "playwright").selector).toBe(
      "page.getByTitle('Info panel')"
    );
    expect(SelectorEngine.generateSelector(doc.querySelector('[data-testid="only-tid"]'), "playwright").selector).toBe(
      "page.getByTestId('only-tid')"
    );
    expect(SelectorEngine.generateSelector(doc.getElementById("sec-1"), "playwright").selector).toBe(
      "page.locator('#sec-1')"
    );
  });

  it("supports custom testIdAttribute and escapes single quotes and backslashes", () => {
    const doc = makeDoc(`<div data-qa="it's\\here"></div>`);
    const div = doc.querySelector("div");
    const result = SelectorEngine.generateSelector(div, "playwright", {
      testIdAttribute: "data-qa",
    });
    expect(result.selector).toBe("page.getByTestId('it\\'s\\\\here')");
  });

  it("returns different output for the same element depending on framework", () => {
    const doc = makeDoc(`<button data-cy="submit-cy">Submit</button>`);
    const btn = doc.querySelector("button");
    const cyRes = SelectorEngine.generateSelector(btn, "cypress");
    const pwRes = SelectorEngine.generateSelector(btn, "playwright");
    expect(cyRes.selector).toBe('[data-cy="submit-cy"]');
    expect(pwRes.selector).toBe("page.getByRole('button', { name: 'Submit' })");
    expect(cyRes.selector).not.toBe(pwRes.selector);
  });
});

describe("SelectorEngine - Role, Accessible Name & Uniqueness", () => {
  it("resolves aria-labelledby and wrapping labels in detached DOMParser documents", () => {
    const dom = new JSDOM();
    const parser = new dom.window.DOMParser();
    const detachedDoc = parser.parseFromString(
      `<span id="lbl-1">Billing</span><span id="lbl-2">Address</span><input aria-labelledby="lbl-1 lbl-2" />`,
      "text/html"
    );
    const input = detachedDoc.querySelector("input");
    expect(SelectorEngine.resolveRole(input)).toBe("textbox");
    expect(SelectorEngine.resolveAccessibleName(input)).toBe("Billing Address");

    const res = SelectorEngine.generateSelector(input, "playwright", { checkUniqueness: false });
    expect(res.selector).toBe("page.getByRole('textbox', { name: 'Billing Address' })");
    expect(res.matchCount).toBeNull();
  });

  it("reports uniqueness warning without mutating the selector when multiple matches exist", () => {
    const doc = makeDoc(`
      <button class="dup">Save</button>
      <button class="dup">Save</button>
    `);
    const firstBtn = doc.querySelector("button");

    const cyRes = SelectorEngine.generateSelector(firstBtn, "cypress");
    expect(cyRes.isUnique).toBe(false);
    expect(cyRes.matchCount).toBe(2);
    expect(cyRes.suggestion).toContain(".eq(n)");
    expect(cyRes.selector).not.toContain(".eq(");

    const pwRes = SelectorEngine.generateSelector(firstBtn, "playwright");
    expect(pwRes.isUnique).toBe(false);
    expect(pwRes.matchCount).toBe(2);
    expect(pwRes.suggestion).toContain(".nth(n)");
    expect(pwRes.selector).not.toContain(".nth(");
  });
});
