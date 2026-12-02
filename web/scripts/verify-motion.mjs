import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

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
const origin = process.env.TEST_ORIGIN || "http://127.0.0.1:5173";
const apiOrigin = process.env.TEST_API_ORIGIN || "http://127.0.0.1:5174";
await mkdir("test-results", { recursive: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  reducedMotion: "no-preference",
});
const errors = [];
context.on("page", (page) =>
  page.on("pageerror", (error) => errors.push(error.message)),
);
await context.addInitScript(() => {
  window.__routeTransitions = 0;
  if (document.startViewTransition) {
    const original = document.startViewTransition.bind(document);
    document.startViewTransition = (...args) => {
      window.__routeTransitions++;
      const transition = original(...args);
      window.__routeFinished = transition.finished.catch(() => {});
      return transition;
    };
  }
});

try {
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(origin);
  await page.locator(".index-row").waitFor();
  await page.waitForTimeout(1300);
  const timeOrigin = await page.evaluate(() => {
    window.__originalHeader = document.querySelector(".site-header");
    return performance.timeOrigin;
  });
  const headerBox = await page.locator(".main-nav").boundingBox();
  await page.getByRole("link", { name: "关于", exact: true }).click();
  await page.locator(".about-page h1").waitFor();
  await page.waitForTimeout(380);
  assert.equal(await page.evaluate(() => performance.timeOrigin), timeOrigin);
  assert.equal(
    await page.evaluate(
      () => window.__originalHeader === document.querySelector(".site-header"),
    ),
    true,
  );
  assert.ok(
    (await page.evaluate(() => window.__routeTransitions)) > 0,
    "native route transition should run",
  );
  assert.deepEqual(await page.locator(".main-nav").boundingBox(), headerBox);
  assert.equal(await page.locator(".page-loading").count(), 0);
  await page.screenshot({ path: "test-results/smooth-about.png" });
  await page.getByRole("link", { name: "博客", exact: true }).click();
  await page.waitForURL(`${origin}/blog`);
  await page.locator(".blog-row").first().waitFor();
  await page.evaluate(() => window.scrollTo(0, 900));
  await page.waitForTimeout(200);
  await page.evaluate(() => window.__routeFinished);
  const blogScroll = await page.evaluate(() => scrollY);
  await page.locator(".blog-row").first().click();
  await page.locator(".markdown-body h2").first().waitFor();
  await page.evaluate(() => window.__routeFinished);
  assert.equal(await page.evaluate(() => performance.timeOrigin), timeOrigin);
  assert.equal(await page.locator(".page-loading").count(), 0);
  await page.goBack();
  await page.locator(".blog-row").first().waitFor();
  await page.waitForTimeout(450);
  const restoredScroll = await page.evaluate(() => scrollY);
  assert.ok(
    Math.abs(restoredScroll - blogScroll) < 4,
    `expected ${blogScroll}, received ${restoredScroll}`,
  );
  console.log(
    "PASS transitions: same document, native animation, persistent navigation, ready content, restored scroll",
  );

  // Delay the actual detail request so we can observe pending navigation without replacing application code.
  const slow = await context.newPage();
  slow.setDefaultTimeout(10000);
  const post = {
    id: "slow-post",
    slug: "slow-post",
    title: "慢速接口的文章",
    excerpt: "",
    tags: ["开发"],
    publishedAt: "2026-11-27T08:00:00+08:00",
    readingMinutes: 1,
    content: "## 文章正文\n\n内容已经准备好了。",
  };
  await slow.route("**/api/tags", (route) => route.fulfill({ json: ["开发"] }));
  await slow.route("**/api/posts**", async (route) => {
    if (new URL(route.request().url()).pathname === "/api/posts")
      return route.fulfill({
        json: { items: [post], page: 1, pageSize: 6, total: 1 },
      });
    await new Promise((resolve) => setTimeout(resolve, 850));
    await route.fulfill({ json: post }).catch(() => {});
  });
  await slow.goto(apiOrigin);
  await slow.locator(".index-row").waitFor();
  await slow.getByRole("link", { name: "博客", exact: true }).click();
  await slow.waitForURL(`${apiOrigin}/blog`);
  await slow.locator(".blog-row").first().waitFor();
  await slow.waitForTimeout(400);
  const slowTimeOrigin = await slow.evaluate(() => performance.timeOrigin);
  await slow.locator(".blog-row").first().click();
  await slow.waitForTimeout(200);
  assert.equal(
    await slow.locator(".blog-page").count(),
    1,
    "keep the old page visible while the next route loads",
  );
  assert.equal(await slow.locator(".page-loading").count(), 0);
  assert.equal(await slow.locator("main").getAttribute("aria-busy"), "true");
  await slow.locator(".markdown-body h2").waitFor();
  assert.equal(
    await slow.evaluate(() => performance.timeOrigin),
    slowTimeOrigin,
  );
  await slow.locator(".article-toolbar a").click();
  await slow.locator(".blog-row").first().waitFor();
  await slow.waitForTimeout(400);
  await slow.locator(".blog-row").first().click();
  await slow.waitForTimeout(100);
  await slow.getByRole("link", { name: "关于", exact: true }).click();
  await slow.locator(".about-page h1").waitFor();
  await slow.waitForTimeout(1000);
  assert.ok(new URL(slow.url()).pathname === "/about");
  assert.equal(await slow.locator(".markdown-body").count(), 0);
  console.log(
    "PASS pending navigation: old page remains visible, ready article commits, rapid navigation cancels obsolete loads",
  );

  const fallback = await browser.newContext({
    reducedMotion: "no-preference",
    viewport: { width: 390, height: 844 },
  });
  await fallback.addInitScript(() => {
    document.startViewTransition = undefined;
  });
  const plain = await fallback.newPage();
  await plain.goto(origin);
  await plain.locator(".index-row").waitFor();
  const plainOrigin = await plain.evaluate(() => performance.timeOrigin);
  await plain.getByRole("link", { name: "关于", exact: true }).click();
  await plain.locator(".about-page h1").waitFor();
  assert.equal(await plain.evaluate(() => performance.timeOrigin), plainOrigin);
  await plain.waitForTimeout(380);
  assert.equal(
    await plain.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await fallback.close();
  const reduced = await browser.newContext({ reducedMotion: "reduce" });
  const accessible = await reduced.newPage();
  await accessible.goto(origin);
  await accessible.locator(".index-row").waitFor();
  await accessible.getByRole("link", { name: "浏览博客", exact: true }).click();
  await accessible.waitForURL("**/#journal");
  await accessible.waitForFunction(
    () => {
      const section = document.getElementById("journal");
      const expected = Math.min(
        section.getBoundingClientRect().top +
          scrollY -
          parseFloat(
            getComputedStyle(document.documentElement).scrollPaddingTop,
          ),
        document.documentElement.scrollHeight - innerHeight,
      );
      return Math.abs(scrollY - expected) < 2;
    },
    null,
    { timeout: 500 },
  );
  await accessible.getByRole("link", { name: "回到顶部" }).click();
  await accessible.waitForURL("**/#top");
  await accessible.waitForFunction(() => scrollY === 0, null, { timeout: 500 });
  await accessible.mouse.wheel(0, 240);
  await accessible.waitForFunction(() => scrollY > 0);
  assert.equal(
    await accessible.evaluate(() =>
      document.documentElement.classList.contains("lenis-smooth"),
    ),
    false,
    "reduced motion uses native wheel scrolling",
  );
  await accessible.emulateMedia({ reducedMotion: "no-preference" });
  await accessible.getByRole("link", { name: "回到顶部" }).click();
  await accessible.waitForFunction(() => scrollY < 1);
  await accessible.mouse.wheel(0, 240);
  await accessible.waitForFunction(() =>
    document.documentElement.classList.contains("lenis-smooth"),
  );
  await accessible.emulateMedia({ reducedMotion: "reduce" });
  await accessible.waitForFunction(
    () => !document.documentElement.classList.contains("lenis-smooth"),
  );
  await accessible.locator(".index-row").first().click();
  await accessible.locator(".markdown-body h2").first().waitFor();
  await accessible.evaluate(() =>
    window.scrollTo(0, document.body.scrollHeight),
  );
  await accessible.waitForFunction(
    () =>
      Number(
        getComputedStyle(document.documentElement).getPropertyValue(
          "--reading-progress",
        ),
      ) > 0.99,
  );
  assert.equal(await accessible.locator(".reading-progress").count(), 1);
  await reduced.close();
  console.log(
    "PASS motion preferences: instant anchors, native wheel, live preference changes and reading progress",
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS fallback: no View Transition API, mobile layout and zero runtime errors",
  );
} finally {
  await browser.close();
}
