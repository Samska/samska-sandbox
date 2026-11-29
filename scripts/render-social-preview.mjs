// Renders docs/images/social-preview.html to docs/images/social-preview.png (1280x640).
// Usage: node scripts/render-social-preview.mjs   (needs Playwright, e.g. from web/node_modules)
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(root, "web", "package.json"));
const { chromium } = require("@playwright/test");

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(path.join(root, "docs", "images", "social-preview.html")).href);
await page.screenshot({ path: path.join(root, "docs", "images", "social-preview.png") });
await browser.close();
console.log("wrote docs/images/social-preview.png");
