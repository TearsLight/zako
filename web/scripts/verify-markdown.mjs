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
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  reducedMotion: "reduce",
  permissions: ["clipboard-read", "clipboard-write"],
});
const errors = [];
context.on("page", (page) =>
  page.on("pageerror", (error) => errors.push(error.message)),
);
await mkdir("test-results", { recursive: true });
try {
  const page = await context.newPage();
  await page.goto(origin);
  await page.locator(".post-card").first().waitFor();
  await page.getByRole("link", { name: "博客", exact: true }).click();
  await page.waitForTimeout(150);
  const box = await page.locator(".post-card").first().boundingBox();
  assert.ok(box.width <= 962 && box.height <= 300);
  assert.ok(
    Math.abs(box.x + box.width / 2 - 720) < 2,
    "card should be centered",
  );
  await page.waitForFunction(() => {
    const img = document.querySelector(".post-image img");
    return img?.complete && img.naturalWidth > 0;
  });
  await page.screenshot({ path: "test-results/compact-blog.png" });
  await page.locator(".post-card").first().click();
  const block = page.locator('.code-block[data-language="java"]').first();
  await block.waitFor();
  const originalCode = await block.locator("pre code").textContent();
  assert.ok(originalCode.includes("package com.imzako.zako;"));
  assert.ok(originalCode.includes("@RestController"));
  assert.ok(originalCode.includes('        return "Hello, SpringBoot!";'));
  assert.ok((await block.locator(".hljs-keyword").count()) > 0);
  assert.ok((await block.locator(".hljs-meta").count()) > 0);
  assert.ok((await block.locator(".hljs-string").count()) > 0);
  const colors = await block
    .locator("code span[class]")
    .evaluateAll((nodes) => [
      ...new Set(nodes.map((node) => getComputedStyle(node).color)),
    ]);
  assert.ok(colors.length >= 3, "Java tokens must render in different colors");
  await block.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  const copy = block.getByRole("button", { name: "复制代码", exact: true });
  assert.equal(
    await copy.evaluate((button) => getComputedStyle(button).opacity),
    "0",
  );
  await block.hover();
  assert.equal(
    await copy.evaluate((button) => getComputedStyle(button).opacity),
    "1",
  );
  await copy.click();
  assert.equal(
    (await page.evaluate(() => navigator.clipboard.readText())).replace(
      /\r\n/g,
      "\n",
    ),
    originalCode,
  );
  await block.getByRole("button", { name: "代码已复制" }).waitFor();
  await page.screenshot({ path: "test-results/java-highlight-copy.png" });
  console.log(
    "PASS local Markdown: bundled picture, centered compact card, Java token colors, hover copy and exact whitespace",
  );

  // Test PNGs and frontmatter-only picture values at the API boundary.
  const live = await context.newPage();
  const post = {
    id: "cover-blog",
    slug: "cover-blog",
    title: "图片与代码测试",
    tags: ["开发"],
    excerpt: "",
    publishedAt: "2026-11-27T08:00:00+08:00",
    readingMinutes: 1,
    content:
      '---\npicture: ./{blog}/pic.png\n---\n\n## 内容\n\n内联 `value`。\n\n```java\npublic class Hello {\n    String text = "<script>alert(1)</script>";\n}\n```\n\n```unknown\n<unsafe>\n```',
  };
  let broken = false;
  await live.route("**/api/tags", (route) => route.fulfill({ json: ["开发"] }));
  await live.route("**/api/posts**", (route) =>
    route.fulfill({
      json:
        new URL(route.request().url()).pathname === "/api/posts"
          ? { items: [post], total: 1, page: 1, pageSize: 6 }
          : post,
    }),
  );
  await live.route("**/cover-blog/pic.png", (route) =>
    broken
      ? route.fulfill({ status: 404, body: "" })
      : route.fulfill({
          contentType: "image/png",
          body: Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
            "base64",
          ),
        }),
  );
  await live.goto(apiOrigin);
  await live.waitForFunction(() => {
    const img = document.querySelector(".post-image img");
    return img?.complete && img.naturalWidth > 0;
  });
  assert.equal(
    await live.locator(".post-image img").getAttribute("src"),
    "/cover-blog/pic.png",
  );
  await live.locator(".post-card").click();
  await live.locator(".code-block").first().waitFor();
  assert.equal(await live.locator(".code-block").count(), 2);
  assert.equal(await live.locator(".markdown-body script").count(), 0);
  assert.equal(await live.locator(".markdown-body > p code").count(), 1);
  assert.equal(
    await live
      .locator('.code-block[data-language="unknown"] pre code')
      .textContent(),
    "<unsafe>\n",
  );
  assert.equal(
    await live
      .locator('.code-block[data-language="unknown"] pre code span')
      .count(),
    0,
  );
  await live.locator('.code-block[data-language="unknown"] button').focus();
  assert.equal(
    await live
      .locator('.code-block[data-language="unknown"] button')
      .evaluate((button) => getComputedStyle(button).opacity),
    "1",
  );
  broken = true;
  await live.goto(apiOrigin);
  await live.locator(".post-image .journal-art").waitFor();
  console.log(
    "PASS covers/safety: relative PNG, frontmatter picture, broken-image fallback, unknown languages and keyboard access",
  );

  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const phone = await mobile.newPage();
  await phone.goto(origin);
  await phone.locator(".post-card").first().waitFor();
  const mobileCard = await phone.locator(".post-card").first().boundingBox();
  assert.ok(mobileCard.height < 260);
  await phone.locator(".post-card").first().click();
  const mobileBlock = phone
    .locator('.code-block[data-language="java"]')
    .first();
  await mobileBlock.waitFor();
  await mobileBlock.scrollIntoViewIfNeeded();
  assert.equal(
    await mobileBlock
      .locator("button")
      .evaluate((button) => getComputedStyle(button).opacity),
    "1",
  );
  await mobileBlock.getByRole("button", { name: "复制代码" }).tap();
  assert.equal(
    (await phone.evaluate(() => navigator.clipboard.readText())).replace(
      /\r\n/g,
      "\n",
    ),
    await mobileBlock.locator("code").textContent(),
  );
  assert.equal(
    await phone.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  assert.ok(
    await mobileBlock
      .locator("pre")
      .evaluate((pre) => pre.scrollWidth > pre.clientWidth),
  );
  await phone.screenshot({ path: "test-results/mobile-java-highlight.png" });
  await mobile.close();
  assert.deepEqual(errors, []);
  console.log(
    "PASS mobile: compact row, visible copy control, copy by touch and horizontal code scrolling",
  );
} finally {
  await browser.close();
}
