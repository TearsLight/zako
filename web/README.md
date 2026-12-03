# 前端

React 19 + TypeScript + Vite，Lenis 平滑滚动，CSS 毛玻璃内容面板。字体随项目提供，页面无需外部字体服务。

## 本地开发

```powershell
cd web
npm.cmd install
npm.cmd run dev
```

打开 `http://127.0.0.1:5173`。默认连接 Spring Boot 博客 API；后端初始化与图片上传说明见项目根目录的 [README](../README.md)。设置 `VITE_BLOG_DEMO=true` 可使用本地 Markdown 示例。

- `/`：首页，向下滚动进入铺满整个横屏的“最新十篇”索引。
- `/blog`：完整博客归档，每页二十篇；底部页码支持 `1, 2, …, n-1, n`，并显示 `当前页/总页数`。标签、搜索和页码都写入地址栏。
- `/about`：独立的关于页面。
- `/blog/{slug}`：独立文章地址，站内通过前端路由切换，仍支持新标签页打开和直接刷新。
- `/blog/{slug}#section-标题`：Markdown 段落定位，可刷新、复制和分享。

## 编写 Markdown 与自动标签

显式启用的本地模式自动读取 `src/content/*.md`。新增 Markdown 文件后，文章及其标签会自动出现在本地模式的博客列表；生产环境需执行一次 `npm.cmd run build`。API 模式的文章和图片保存在 PostgreSQL 中，通过后端接口写入。

例如新增 `src/content/my-first-post.md`：

```markdown
---
title: 我的第一篇文章
date: 2026-11-27T08:00:00+08:00
tag: "编程","开发"
---

## 开始

在这里写 Markdown 正文。
```

也支持标准 YAML 数组 `tags: ["编程", "开发"]`、`tag: 编程,开发` 和多行列表。标签名称没有固定枚举，一篇文章可以同时归入多个标签；空标签被忽略，重复标签会去重。未标记的文章仍出现在“全部”中。页首元数据会从正文中移除，不进入文章目录。

`title` 可省略，默认使用文件名；`slug` 可省略，默认使用不带扩展名的文件名。`date`／`publishedAt` 可省略，无日期文章排在有日期文章之后；填写时应使用有效日期。`excerpt`、`picture` 为可选字段，旧的 `coverUrl` 继续兼容。当前示例为 `src/content/Hello-World.md`。

### 封面与代码块

在 Markdown 页首设置 `picture: ./{blog}/pic.png`，该图片用作博客列表封面。`{blog}` 替换为 Markdown 文件名（不含扩展名）：`Hello-World.md` 对应 `src/content/Hello-World/pic.png`。也支持直接写 `./Hello-World/pic.png`、站内绝对路径和 HTTPS 地址。`src/content` 下的 PNG、JPG、JPEG、WebP、AVIF、GIF、SVG 会随构建输出，也可将文件放入 `public/Hello-World/`。未设置或图片加载失败时使用默认图形。当前示例使用 `picture: ./{blog}/pic.svg`，可替换为自己的 PNG。


## 构建与 Spring Boot

```powershell
cd web
npm run build
```

产物直接写入 **`src/main/resources/static`**：`index.html`、`zako-assets/`、`fonts/` 和 `mark.svg`。这里是 Spring Boot 默认的静态页面目录。Vite 保留此目录中其他已有文件，不清空整个 resources。

在项目根目录启动 Spring Boot 后访问 `http://localhost:8080/`：

```powershell
.\mvnw spring-boot:run
```

`PageController.java` 将 `/about` 与 `/blog/{slug}` 转发到前端入口，保证直接访问和刷新可用。API 与静态资源请求不会被该转发接管。若单独使用 Nginx 托管，应为这些页面路径配置 `try_files $uri /index.html`。

## 文章 API

复制 `.env.example` 为 `.env.local`，然后设置：

```dotenv
VITE_BLOG_DEMO=false
VITE_API_BASE_URL=/api
API_PROXY_TARGET=http://127.0.0.1:8080
```

修改后重新启动开发服务，或重新构建生产产物。`VITE_*` 是构建时配置。开发环境的 `/api` 通过 Vite 转发到 Spring Boot；生产环境默认与 Spring Boot 同源。也可以设置完整的 `VITE_API_BASE_URL`，跨域时由后端配置 CORS。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/api/posts?page=1&pageSize=6&tag=编程&q=关键词` | 文章列表，`tag` 和 `q` 可选 |
| GET | `/api/tags` | 所有文章的完整标签索引，例如 `["编程", "开发", "旅行"]` |
| GET | `/api/posts/{slug}` | 文章详情 |
| POST | `/api/posts` | 新增文章，写入需携带 `X-Blog-Admin-Key` 管理请求头 |
| PATCH | `/api/posts/{slug}` | 部分更新文章，写入需携带管理请求头 |
| POST | `/api/posts/{slug}/images` | 上传图片，multipart 的 `file` 字段，需携带管理请求头 |
| GET | `/api/images/{id}` | 读取数据库中的图片 |

列表响应示例：

```json
{
  "items": [
    {
      "id": "1",
      "slug": "a-small-beginning",
      "title": "标题",
      "excerpt": "文本",
      "tags": ["开发"],
      "publishedAt": "2026-11-27T08:00:00+08:00",
      "readingMinutes": 3,
      "coverUrl": "/uploads/cover.webp"
    }
  ],
  "total": 1,
  "page": 1,
  "pageSize": 6
}
```

`tags` 为任意非空字符串组成的数组，没有固定分类限制。兼容旧接口的 `tag` 字符串／数组，以及旧的 `category` 字符串（无标签时作为单个标签）。`coverUrl` 可省略，省略时显示内置图形。日期应为包含时区的 ISO 8601 时间。

后端创建和更新 Markdown 时解析其页首标签，保存到文章记录，`/api/tags` 汇总全部文章，不受分页和筛选影响。筛选 `tag=编程` 匹配 `tags` 包含“编程”的文章。前端写方法会提取 Markdown 页首标签并以规范化的 `tags` 数组提交；公开页面尚无管理入口，发布和上传应使用携带管理请求头的 API 客户端，管理密钥不得写入前端构建产物。

详情在列表项的字段上增加正文：

```json
{
  "id": "1",
  "slug": "a-small-beginning",
  "title": "标题",
  "excerpt": "文本",
  "tags": ["开发"],
  "publishedAt": "2026-11-27T08:00:00+08:00",
  "readingMinutes": 3,
  "content": "这是第一篇文章"
}
```
## 动效和降级

- 滚轮使用 Lenis 平滑插值，触屏维持原生滚动；分区内容在进入视口时显示。
- 首页 3D 图形及 WebGL 画布已移除，首页标题改为居中的毛玻璃面板。
- 首页、博客列表、文章和关于的内容区域使用半透明深色底、20px 背景模糊、细边框与柔和阴影，让背景图片透出并保持文字清楚。顶部仍保留纯文字导航。
- 尊重系统的 `prefers-reduced-motion`，关闭持续动画和位移。
- 不支持背景模糊的浏览器使用更实的深色面板作为回退。
- 文章作为完整页面阅读，Markdown 解析代码仅在进入文章页时加载。
