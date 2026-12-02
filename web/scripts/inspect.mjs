import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
await mkdir("test-results", { recursive: true });
const executablePath =
  process.env.BROWSER_EXECUTABLE ||
  [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ].find(existsSync);
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: [
    "--enable-webgl",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 1,
});
const origin = process.env.TEST_ORIGIN || "http://127.0.0.1:5173";
try {
  for (const viewport of [
    { name: "desktop", width: 1440, height: 1000 },
    { name: "mobile", width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto(origin, { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `test-results/${viewport.name}.png` });
    await page.getByRole("link", { name: "博客", exact: true }).click();
    await page.waitForTimeout(1400);
    await page.screenshot({
      path: `test-results/${viewport.name}-journal.png`,
    });
    await page.locator(".post-card").click();
    await page.locator(".markdown-body h2").first().waitFor();
    await page.screenshot({
      path: `test-results/${viewport.name}-article.png`,
    });
    await page.goto(`${origin}/about`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `test-results/${viewport.name}-about.png` });
    console.log(
      `${viewport.name}: ${await page.evaluate(() => (document.documentElement.scrollWidth > innerWidth ? "OVERFLOW" : "no overflow"))}`,
    );
  }
} finally {
  await browser.close();
}
