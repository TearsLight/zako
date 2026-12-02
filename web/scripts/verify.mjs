import { chromium } from "playwright";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";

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
const page = await context.newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
await mkdir("test-results", { recursive: true });
const ready = async (p) =>
  p.waitForFunction(
    () =>
      document.querySelector(".journal-results")?.getAttribute("aria-busy") ===
      "false",
  );
const noOverflow = async (p) =>
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
try {
  await page.goto(origin);
  await ready(page);
  assert.deepEqual(await page.locator(".main-nav a").allTextContents(), [
    "首页",
    "博客",
    "关于",
  ]);
  assert.equal(await page.locator(".wordmark").count(), 0);
  assert.equal(
    await page
      .locator(".main-nav")
      .evaluate((el) => getComputedStyle(el).borderTopWidth),
    "0px",
  );
  const firstPost = {
    title: await page.locator(".index-row").first().getAttribute("aria-label"),
    path: await page.locator(".index-row").first().getAttribute("href"),
  };
  assert.equal(
    await page
      .locator(
        ".about-page, dialog, small, .post-meta, .visual-coordinate, .section-counter",
      )
      .count(),
    0,
  );
  assert.equal(await page.locator(".index-row").count(), 1);
  assert.equal(await page.locator(".index-section").count(), 1);
  assert.equal(
    await page
      .locator(".index-section")
      .evaluate((el) => Math.round(el.getBoundingClientRect().width)),
    1440,
    "the home journal index must span the full viewport width",
  );
  const tinyText = await page.locator("main").evaluate((main) =>
    [...main.querySelectorAll("*")]
      .filter((el) => {
        if (el.closest(".sr-only") || !el.getClientRects().length) return false;
        return (
          [...el.childNodes].some(
            (n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim(),
          ) && parseFloat(getComputedStyle(el).fontSize) < 15
        );
      })
      .map((el) => el.textContent),
  );
  assert.deepEqual(tinyText, []);
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await noOverflow(page);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("link", { name: "博客", exact: true }).click();
  await page.waitForURL(`${origin}/blog`);
  await page.locator(".blog-row").first().waitFor();
  const localTags = await page
    .locator(".blog-toolbar .category-tabs button")
    .allTextContents();
  assert.equal(localTags[0], "全部");
  assert.equal(await page.locator(".blog-row").count(), 1);
  assert.equal(await page.locator(".page-number").textContent(), "1");
  assert.equal(await page.locator(".page-counter").textContent(), "1/1");
  await page
    .getByRole("button", { name: localTags[1] || "全部", exact: true })
    .click();
  await page.locator(".blog-row").first().waitFor();
  assert.equal(await page.locator(".blog-row").count(), 1);
  await page.getByRole("button", { name: "全部", exact: true }).click();
  await page.locator(".blog-row").first().waitFor();
  await page.getByRole("textbox", { name: "搜索博客" }).fill("no such thought");
  await page.getByRole("heading", { name: "没有找到相关博客" }).waitFor();
  await page.getByRole("textbox", { name: "搜索博客" }).press("Escape");
  await page.locator(".blog-row").waitFor();
  const timeOrigin = await page.evaluate(() => performance.timeOrigin);
  await page.locator(".blog-row").click();
  await page.waitForURL(`${origin}${firstPost.path}`);
  await page.locator(".markdown-body h2").first().waitFor();
  assert.equal(
    await page.evaluate(() => performance.timeOrigin),
    timeOrigin,
    "article navigation must preserve the current document",
  );
  assert.equal(await page.locator("dialog").count(), 0);
  assert.equal(await page.title(), `${firstPost.title} — Zako`);
  await page.locator(".article-toc a").first().click();
  await page.waitForFunction(() => location.hash.startsWith("#section-"));
  await page.reload();
  await page.waitForFunction(() => {
    const heading = document.getElementById(
      decodeURIComponent(location.hash.slice(1)),
    );
    return (
      heading &&
      heading.getBoundingClientRect().top >= 100 &&
      heading.getBoundingClientRect().top <= 160
    );
  });
  await page.getByRole("button", { name: "复制文章链接" }).click();
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    page.url(),
  );
  await page.locator(".article-toolbar a").click();
  await page.waitForURL(`${origin}/blog`);
  await page.locator(".blog-row").first().waitFor();
  await page.getByRole("link", { name: "关于", exact: true }).click();
  await page.waitForURL("**/about");
  await page.locator(".about-page h1").waitFor();
  assert.equal(await page.locator(".hero, .journal").count(), 0);
  await page.reload();
  await page.locator(".about-page h1").waitFor();
  await page.goBack();
  await page.waitForURL(`${origin}/blog`);
  await page.locator(".blog-row").first().waitFor();
  await page.goForward();
  await page.waitForURL("**/about");
  await page.locator(".about-page h1").waitFor();
  await page.goto(`${origin}/blog/does-not-exist`);
  await page.getByRole("heading", { name: "暂时没能打开这篇文章" }).waitFor();
  await page.goto(`${origin}/#post/${firstPost.path.slice("/blog/".length)}`);
  await page.waitForURL(`${origin}${firstPost.path}`);
  await page.locator(".markdown-body h2").first().waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await noOverflow(page);
  await page.locator(".heading-anchor").first().click();
  await page.reload();
  await page.waitForFunction(() => {
    const h = document.getElementById(
      decodeURIComponent(location.hash.slice(1)),
    );
    return (
      h &&
      h.getBoundingClientRect().top >= 80 &&
      h.getBoundingClientRect().top <= 140
    );
  });
  await page.goto(`${origin}/about`);
  await page.locator(".about-page h1").waitFor();
  await noOverflow(page);
  console.log(
    "PASS pages: reduced density, real navigation, about isolation, Markdown anchors/reload/share, history, mobile",
  );

  const live = await context.newPage();
  live.setDefaultTimeout(10000);
  live.on("pageerror", (error) => errors.push(error.message));
  const longParagraph =
    "这里记录一些开发中的思考，也记录那些值得留下的日常。".repeat(15);
  const post = {
    id: "api-1",
    slug: "from-api",
    title: "来自接口的博客",
    excerpt: "API test",
    tags: ["编程", "开发"],
    publishedAt: "2026-11-27T08:00:00+08:00",
    readingMinutes: 2,
    content: `## 中文 **标题**\n\n${longParagraph}\n\n- 列表一\n- 列表二\n\n## 中文 **标题**\n\n${longParagraph}\n\n| 特性 | 状态 |\n| --- | --- |\n| Markdown | 支持 |\n\n- [x] 完成\n\n\`\`\`js\nconst value = 1\n\`\`\`\n\n<script>window.xss=true</script>\n\n[危险链接](javascript:alert(1))`,
  };
  let mode = "error";
  const writes = [];
  let requestedTags = 0;
  const allTags = [
    "编程",
    "开发",
    "设计",
    "Rust",
    "生活",
    "摄影",
    "仅在后续页",
    "新标签",
  ];
  await live.route("**/api/tags", async (route) => {
    requestedTags++;
    return route.fulfill({ json: allTags });
  });
  await live.route("**/api/posts**", async (route) => {
    const request = route.request(),
      url = new URL(request.url());
    if (request.method() !== "GET") {
      writes.push({
        method: request.method(),
        path: url.pathname,
        body: request.postDataJSON(),
      });
      return route.fulfill({
        json: post,
        status: request.method() === "POST" ? 201 : 200,
      });
    }
    if (mode === "error") return route.fulfill({ status: 503, json: {} });
    if (mode === "malformed")
      return route.fulfill({
        json: { items: [{}], total: 1, page: 1, pageSize: 6 },
      });
    if (url.pathname !== "/api/posts") return route.fulfill({ json: post });
    const number = Number(url.searchParams.get("page"));
    const tag = url.searchParams.get("tag");
    if (tag === "仅在后续页")
      return route.fulfill({
        json: {
          items: [
            { ...post, id: "later-post", title: "后续页的文章", tags: [tag] },
          ],
          total: 1,
          page: 1,
          pageSize: 6,
        },
      });
    return route.fulfill({
      json: {
        items: mode === "empty" ? [] : [{ ...post, id: `api-${number}` }],
        total: mode === "empty" ? 0 : 2,
        page: number,
        pageSize: 6,
      },
    });
  });
  await live.goto(apiOrigin);
  await live.locator('.empty-state[role="alert"]').waitFor();
  mode = "ready";
  await live.getByRole("button", { name: "重新加载" }).click();
  await live.locator(".index-row").waitFor();
  await live.getByRole("link", { name: "博客", exact: true }).click();
  await live.waitForURL(`${apiOrigin}/blog`);
  await live.locator(".blog-row").waitFor();
  assert.deepEqual(
    await live.locator(".blog-toolbar .category-tabs button").allTextContents(),
    ["全部", ...allTags],
  );
  const tagsBeforeFiltering = requestedTags;
  await live.getByRole("button", { name: "仅在后续页", exact: true }).click();
  await live.getByRole("heading", { name: "后续页的文章" }).waitFor();
  assert.equal(await live.locator(".blog-row").count(), 1);
  await live.getByRole("button", { name: "全部", exact: true }).click();
  await live.getByRole("heading", { name: post.title }).waitFor();
  assert.equal(
    requestedTags,
    tagsBeforeFiltering,
    "filtering must not discard or refetch the full tag index",
  );
  await live.setViewportSize({ width: 390, height: 844 });
  await noOverflow(live);
  await live.setViewportSize({ width: 1440, height: 1000 });
  assert.equal(await live.locator(".blog-row").count(), 1);
  await live.locator(".blog-row").first().click();
  await live.locator(".markdown-body h2").first().waitFor();
  assert.equal(await live.locator(".markdown-body table").count(), 1);
  assert.equal(
    await live.locator(".markdown-body input[type=checkbox]").count(),
    1,
  );
  assert.equal(
    await live.locator(".markdown-body pre code").textContent(),
    "const value = 1\n",
  );
  assert.equal(await live.evaluate(() => window.xss), undefined);
  assert.equal(
    await live
      .locator('.markdown-body script, .markdown-body a[href^="javascript:"]')
      .count(),
    0,
  );
  assert.deepEqual(
    await live
      .locator(".markdown-body h2")
      .evaluateAll((nodes) => nodes.map((n) => n.id)),
    ["section-中文-标题", "section-中文-标题-1"],
  );
  await live.locator(".article-toc a").nth(1).click();
  await live.reload();
  await live.waitForFunction(() => {
    const h = document.getElementById("section-中文-标题-1");
    return (
      h &&
      h.getBoundingClientRect().top < 160 &&
      h.getBoundingClientRect().top >= 100
    );
  });
  await live.locator(".article-toolbar a").click();
  await live.locator(".blog-row").first().waitFor();
  mode = "malformed";
  await live.getByRole("button", { name: "设计", exact: true }).click();
  await live.locator('.empty-state[role="alert"]').waitFor();
  mode = "empty";
  await live.getByRole("button", { name: "重新加载" }).click();
  await live.getByRole("heading", { name: "新的故事，正在酝酿。" }).waitFor();
  mode = "ready";
  await live.evaluate(async (input) => {
    const api = await import("/src/lib/blog.ts");
    await api.createPost(input);
    await api.updatePost("has/slash ?", { content: "## Updated" });
    await api.updatePost("frontmatter-update", {
      content: '---\ntag: "新标签","标签二"\n---\n## Updated',
    });
  }, post);
  assert.equal(writes[0].method, "POST");
  assert.equal(writes[0].body.content, post.content);
  assert.deepEqual(writes[0].body.tags, ["编程", "开发"]);
  assert.equal(writes[1].method, "PATCH");
  assert.equal(writes[1].path, "/api/posts/has%2Fslash%20%3F");
  assert.equal(writes[1].body.content, "## Updated");
  assert.equal(
    "tags" in writes[1].body,
    false,
    "plain body updates must preserve existing backend tags",
  );
  assert.deepEqual(writes[2].body.tags, ["新标签", "标签二"]);
  console.log(
    "PASS API/Markdown: retry, pagination, malformed responses, GFM, duplicate anchors, escaped HTML/URLs, writes",
  );

  const surface = await context.newPage();
  await surface.goto(origin);
  await surface.locator(".hero-content.glass-panel").waitFor();
  assert.equal(await surface.locator("canvas, .liquid-glass").count(), 0);
  assert.ok((await surface.locator(".glass-panel").count()) >= 1);
  assert.deepEqual(errors, []);
  console.log(
    "PASS frosted panels, no WebGL canvas and no uncaught runtime errors",
  );
} catch (error) {
  await page.screenshot({ path: "test-results/verification-failure.png" });
  throw error;
} finally {
  await browser.close();
}
