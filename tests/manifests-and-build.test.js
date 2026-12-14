import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

describe("Manifests and build output", () => {
  it("builds dist/chrome and dist/firefox with matching version, permissions, action, and referenced files", () => {
    execFileSync(process.execPath, [path.join(rootDir, "scripts", "build.mjs")], {
      cwd: rootDir,
    });

    const chromeDir = path.join(rootDir, "dist", "chrome");
    const firefoxDir = path.join(rootDir, "dist", "firefox");

    const chromeManifest = JSON.parse(
      fs.readFileSync(path.join(chromeDir, "manifest.json"), "utf8")
    );
    const firefoxManifest = JSON.parse(
      fs.readFileSync(path.join(firefoxDir, "manifest.json"), "utf8")
    );

    expect(chromeManifest.version).toBe("2.0.0");
    expect(firefoxManifest.version).toBe(chromeManifest.version);
    expect(firefoxManifest.permissions).toEqual(chromeManifest.permissions);
    expect(firefoxManifest.action).toEqual(chromeManifest.action);

    expect(chromeManifest.browser_specific_settings).toBeUndefined();
    expect(firefoxManifest.browser_specific_settings?.gecko?.id).toBe(
      "selector-automation-extension@diogobett.github.io"
    );
    expect(firefoxManifest.host_permissions).toBeUndefined();
    expect(chromeManifest.host_permissions).toBeUndefined();

    for (const [dir, manifest] of [
      [chromeDir, chromeManifest],
      [firefoxDir, firefoxManifest],
    ]) {
      expect(fs.existsSync(path.join(dir, manifest.action.default_popup))).toBe(true);
      for (const iconPath of Object.values(manifest.action.default_icon)) {
        expect(fs.existsSync(path.join(dir, iconPath))).toBe(true);
      }
      for (const script of [
        "browser-api.js",
        "themes.js",
        "selector-engine.js",
        "popup.js",
        "content.js",
        "style.css",
      ]) {
        expect(fs.existsSync(path.join(dir, script))).toBe(true);
      }
    }
  });
});
