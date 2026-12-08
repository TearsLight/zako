# 关于

- 此分支 定位为“非经营性技术文章与学习记录”
- 首页、归档、文章、说明页及错误页统一使用“文章、笔记、记录、归档”等表述。
- 公开路径迁移至 /articles，旧 /blog 地址自动重定向，避免链接失效。
- 增加无需 JavaScript 即可读取的静态首页内容、description、canonical 和结构化数据，方便 ICP 爬虫识别。
- 新增完整站点说明，明确不提供商业交易、用户注册或信息发布服务。
- 增加 robots.txt、sitemap，并禁止抓取管理入口。
- 集中管理站点名称、描述、canonical 与备案号配置
- 新增`npm run test:icp` 自动检查公开文案、路由、旧地址跳转和移动端溢出

取得备案号后，在生产构建前执行：

```
cd web
$env:VITE_ICP_NUMBER = "粤ICP备XXXXXXXX号-X"
npm.cmd run build
```
