# Selector Automation Extension

A cross-browser (Chrome & Firefox, Manifest V3) extension that generates test selectors and locators for **Cypress** and **Playwright**.

## Features

- **Framework Toggle**: Switch between **Cypress** and **Playwright** in the popup. Your choice persists in `storage.local`.
- **Framework-Branded Theming**: The popup, plain-text wordmark, on-page toast, toolbar icon, and toolbar tooltip adapt to the active framework's branding.
- **Click-to-Pick Mode**: Click **Select an Element**, then click any element on the active page to copy its selector/locator and see uniqueness feedback.
- **Pasted-HTML Mode**: Paste an element's HTML from DevTools (`F12`) and click **Generate Selector**. Switching frameworks regenerates the output immediately.
- **Configurable Playwright Test ID Attribute**: Customize the `testIdAttribute` (defaults to `data-testid`) when Playwright is selected.

## Strategy Priority

### Cypress

| Priority | Strategy | Example |
| --- | --- | --- |
| 1 | `data-cy` attribute | `[data-cy="submit"]` |
| 2 | `data-test` attribute | `[data-test="submit"]` |
| 3 | `data-testid` attribute | `[data-testid="submit"]` |
| 4 | `id` attribute | `#submit-btn` |
| 5 | `name` attribute | `[name="email"]` |
| 6 | `tag[type]` | `input[type="email"]` |
| 7 | Class list | `.btn.primary` |
| 8 | Text content | `cy.contains("Submit")` |
| 9 | Tag name | `button` |

In click-to-pick mode, the first **unique** match on the page is chosen. If none is unique, the first applicable strategy is returned with a `.eq(n)` suggestion.

### Playwright

| Priority | Strategy | Example |
| --- | --- | --- |
| 1 | `getByRole` (with accessible name) | `page.getByRole('button', { name: 'Submit' })` |
| 2 | `getByLabel` | `page.getByLabel('Email')` |
| 3 | `getByPlaceholder` | `page.getByPlaceholder('you@example.com')` |
| 4 | `getByText` (non-interactive elements) | `page.getByText('Welcome back')` |
| 5 | `getByAltText` | `page.getByAltText('Company Logo')` |
| 6 | `getByTitle` | `page.getByTitle('Close dialog')` |
| 7 | `getByTestId` (configurable attribute) | `page.getByTestId('submit-btn')` |
| 8 | `page.locator()` (CSS/id fallback) | `page.locator('#submit-btn')` |

If multiple matches exist on the page, a warning suggests `.nth(n)` or `.first()`.

## Installation

### Chrome

1. Run `npm install` and `npm run build:chrome`.
2. Open `chrome://extensions/` and enable **Developer mode**.
3. Click **Load unpacked** and select `dist/chrome`.

### Firefox

1. Run `npm install` and `npm run build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on** and select `dist/firefox/manifest.json`.

> **Note:** Temporary add-ons in Firefox are removed when Firefox restarts.

## Screenshots

| Browser | Cypress Theme | Playwright Theme |
| --- | --- | --- |
| Chrome | _Placeholder: Chrome Cypress popup screenshot_ | _Placeholder: Chrome Playwright popup screenshot_ |
| Firefox | _Placeholder: Firefox Cypress popup screenshot_ | _Placeholder: Firefox Playwright popup screenshot_ |

## Known Limitations

- **Accessible Name & Role Approximation**: Role and accessible name resolution is a lightweight, dependency-free approximation of the WAI-ARIA `accname` specification rather than a full implementation.
- **Toolbar Icon Reset**: The dynamic toolbar icon state set via `action.setIcon` may reset to the static default icon after a browser restart until the popup is opened once (in both Chrome and Firefox).
- **Pasted-HTML Uniqueness**: Pasted-HTML mode operates on an isolated snippet and cannot check uniqueness against the full page.

## Disclaimer

Selector Automation Extension is an independent project and is not affiliated with or endorsed by Cypress.io, Microsoft, Google, or Mozilla.

## References

- [Cypress: get](https://docs.cypress.io/api/commands/get)
- [Cypress: Best Practices](https://docs.cypress.io/app/core-concepts/best-practices)
- [Cypress: Understanding Selectors](https://www.cypress.io/blog/understanding-selectors-in-testing)
- [Playwright: Locators](https://playwright.dev/docs/locators)
- [Playwright: Best Practices](https://playwright.dev/docs/best-practices)
