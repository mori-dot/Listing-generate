# Listing-generate

ListingEngine AI 是面向 Amazon UK 的跨境电商 Listing 生成 MVP。前端使用原生 HTML、CSS、JavaScript；后端使用 Vercel 风格的 Node API 代理调用 Dify Workflow，避免把 Dify API Key 暴露到浏览器。

## 本地运行

```bash
npm run dev
```

打开：

```text
http://localhost:3000
```

当前开发服务不依赖第三方包，会自动读取 `.env.local` 或 `.env`。

## Dify 环境变量

复制 `.env.example` 为 `.env.local`，填写真实值：

```env
DIFY_API_BASE_URL=https://api.dify.ai/v1
DIFY_API_KEY=你的 Dify Workflow API Key
DIFY_USER_ID=listing-codex-user
```

不要把 `.env.local` 提交或发给不需要的人。`.gitignore` 已经忽略 `.env*`，只保留 `.env.example`。

## 工作流行为

- 前端提交到 `/api/listing`。
- 后端调用 Dify `/workflows/run`。
- 前端保持非流式体验：页面等待后一次性展示最终 JSON。
- 后端到 Dify 使用 `streaming` 传输保活，避免 Dify Cloud blocking 请求约 60 秒被网关截断。
- 平均等待时间按 3-5 分钟处理，前端会禁用提交按钮并显示等待状态；本地等待上限为 7 分钟。
- 如果部署到 Vercel 且 workflow 经常超过 300 秒，需要使用支持更长 Function 时长的计划或改造为异步任务。
- 生成失败时弹出“请重试”。
- `overall_status` 为“需人工复核”时弹出“请人工复核”。

## 字段说明

前端会优先读取 `/api/parameters` 获取 Dify 当前工作流的输入字段；如果未配置 Dify 环境变量，则使用本地静态字段配置。

输出字段映射：

- `text` -> 标题
- `bullet_1` 到 `bullet_5` -> 五点描述
- `search_terms` -> ST 后台搜索词
- `overall_status`、`risk_level`、`status`、`issues`、`suggestions`、`high_risk_terms`、`final_suggestion` -> 合规检查

## 测试

```bash
npm test
```
