# 博客后端

Spring Boot + PostgreSQL。数据库为 `blog`，`blog_posts.markdown` 保存原始 Markdown（包含页首元数据），`blog_images.data` 使用 `bytea` 保存图片。应用启动时执行幂等建表脚本 `src/main/resources/db/blog.sql`，不会清空文章。

## 初始化与启动

在项目根目录执行。首次初始化需要账号具有 CREATE DATABASE 权限：

```powershell
python -m pip install pg8000
$env:BLOG_DATABASE_PASSWORD = '数据库密码'
python scripts/initialize-blog.py
python scripts/configure-admin.py
.\mvnw spring-boot:run
```

初始化默认连接 `172.16.1.2:5432`、用户 `zako`、维护库 `zako`，新建 `blog`。可用 `BLOG_DATABASE_HOST`、`BLOG_DATABASE_PORT`、`BLOG_DATABASE_USERNAME`、`BLOG_MAINTENANCE_DATABASE` 覆盖。连接配置和自动生成的管理密钥保存到被 Git 忽略的 `.local/blog.properties`，从项目根目录启动应用会自动读取。

部署时可用 `BLOG_DATABASE_URL`（JDBC URL）、`BLOG_DATABASE_USERNAME`、`BLOG_DATABASE_PASSWORD`、`BLOG_ADMIN_KEY` 配置，环境变量优先于本地配置。不要将数据库密码或管理密钥写入前端。读取接口公开；写接口接受管理页登录会话与 `X-CSRF-Token`，或 API 客户端的 `X-Blog-Admin-Key` 管理请求头。管理密钥位于本地配置中的 `blog.local.admin-key`。

## 博客管理

手动访问 `/blog-admin` 进入管理页，公开导航不提供入口，页面带有 noindex 标记。页面沿用站点主题，支持用户名密码登录、文章搜索分页、新建、编辑、预览、删除、封面上传以及未保存离开提醒。

`python scripts/configure-admin.py` 首次生成账号，默认用户名 `admin`，随机密码写入被 Git 忽略的 `.local/admin-credentials.txt`。密码只以 PBKDF2-HMAC-SHA256 哈希形式写入 `.local/blog.properties`，脚本重复运行保留已有账号。首次运行前可用 `BLOG_SETUP_USERNAME`、`BLOG_SETUP_PASSWORD` 指定账号，密码至少 12 字符。部署配置可用 `BLOG_ADMIN_USERNAME`、`BLOG_ADMIN_PASSWORD_HASH` 覆盖；哈希格式为 `迭代次数:盐的十六进制:哈希的十六进制`。更新配置后重启后端。

会话有效期为 30 分钟空闲时间，使用 HttpOnly / SameSite=Strict Cookie；登录更新会话 ID，写操作校验 CSRF token。连续登录失败 5 次后，同一来源暂停登录 10 分钟。使用反向代理时需正确传递原始 Host、协议和端口的转发头；Vite 开发代理已配置。

Markdown 编辑区使用本地托管的 [Editor.md](https://github.com/pandao/editor.md/)，编辑 / 对照 / 预览可切换。预览沿用站点 Markdown 渲染，原始 HTML 不执行，Ctrl / Cmd + S 保存。

粘贴、拖入或工具栏选择图片时先上传到 `/api/admin/images/temp`，临时地址为 `/temp/{时间与随机数据生成的64位十六进制哈希}.{扩展名}`，图片存入 `blog_temp_images`。临时图片仅所属登录会话可读，24 小时过期并定时清理。上传期间禁用保存；未保存的图片不会进入正式文章。

点击保存时，后端解析 Markdown 中实际的图片节点（忽略代码中的示例），将临时图片转存到文章图片表，按替代文字命名并替换正文引用。比如两张 `![示意图](...)` PNG 图片会命名为 `示意图.png`、`示意图-2.png`；扩展名按文件实际类型确定，重名范围为同一文章，空替代文字使用 `image`，不适合路径的字符替换为下划线。正式地址为 `/api/images/{图片ID}/{编码后的文件名}`，保留旧的 `/api/images/{图片ID}` 兼容地址。单独上传的封面以「封面」命名。保存文章、转存图片和改写地址在同一数据库事务内完成，失败时一起回滚；重新修改替代文字并保存也会更新正式图片名。

## 接口

成功响应返回 JSON 对象或数组

| 方法 | 地址 | 行为 |
| --- | --- | --- |
| GET | `/api/posts?page=1&pageSize=20&tag=编程&q=Spring` | 标签和关键词同时筛选，关键词搜索标题、摘要；按发布时间倒序，slug 升序；返回 items、total、page、pageSize |
| GET | `/api/tags` | 全部文章标签去重数组，不受分页和搜索影响 |
| GET | `/api/posts/{slug}` | 摘要字段加 content（Markdown 正文） |
| POST | `/api/posts` | 新增文章，返回 201 和完整摘要 |
| PATCH | `/api/posts/{slug}` | 仅修改提交字段，返回完整摘要；tags: [] 清空标签，picture: null 清空封面 |
| DELETE | `/api/posts/{slug}` | 删除文章及所属正式图片，需要管理权限 |
| POST | `/api/posts/{slug}/images` | multipart/form-data 的 file 字段上传图片，返回 201 和 id、url、filename、contentType、size |
| GET | `/api/images/{id}` | 读取数据库中的图片二进制，支持浏览器缓存 |
| GET | `/api/images/{id}/{filename}` | 正式图片的具名地址 |
| GET | `/api/admin/session` | 获取登录状态与当前会话的 CSRF token，不缓存 |
| POST | `/api/admin/login` | JSON username、password 登录 |
| POST | `/api/admin/logout` | 退出登录，需要 CSRF token |
| POST | `/api/admin/images/temp` | 上传临时图片，multipart file，需要登录和 CSRF token |
| GET | `/temp/{token}` | 读取当前会话的临时图片，不缓存 |

列表页码从 1 开始，pageSize 为 1～100（默认 6），空列表、越界页返回 200 和空 items，total 保留筛选后的真实总数。slug 冲突返回 409，文章或图片不存在返回 404，非法参数返回 400，图片过大返回 413。

创建示例（需要管理请求头）：

```json
{
  "slug": "hello-world",
  "title": "第一篇文章",
  "excerpt": "文章摘要",
  "tags": ["编程"],
  "publishedAt": "2026-12-03T10:00:00+08:00",
  "content": "## 开始\n\nMarkdown 正文"
}
```

content 必填；slug、title 可从 Markdown 页首读取，缺少时返回 400。支持 title、slug、excerpt、date/publishedAt、tags/tag、picture/coverUrl；tags 优先使用显式 JSON 字段，可使用 YAML 数组、逗号分隔字符串和 `tag: "编程","开发"` 简写。未提交发布时间时使用当前时间。readingMinutes 按正文每 400 字符一分钟自动计算，最少一分钟。PATCH 提交新 content 时会读取新页首，显式字段优先；只更新其他字段时不会重新应用旧页首。原始 Markdown 存入数据库，详情响应去除页首，避免前端重新混入过期元数据。

先创建文章，再上传图片，将上传响应中的 url 写入 Markdown，例如 `![图片](/api/images/图片ID)`；也可 PATCH 设置 picture 为该 URL。支持 PNG、JPEG、GIF、WebP、AVIF，单张上限 10MB，根据文件头识别类型；图片属于具体文章，关联使用文章 ID，修改 slug 不影响图片地址。

前端默认使用 API；本地 Markdown 演示可显式设置 `VITE_BLOG_DEMO=true`。开发环境 `/api` 由 Vite 代理到 8080。生产构建在 web 目录执行 `npm.cmd run build`，产物进入 Spring Boot 静态资源目录。

按项目要求不新增或运行测试，Maven 默认跳过测试编译和执行。仅编译后端可执行 `.\mvnw.cmd compile`。
