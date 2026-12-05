# 沪宅图鉴

上海房价速览的一种做法：不必绑在看房软件里，用本地地图 + 小区档案自己筛；档案整理借助了 AI（DeepSeek）按基本面口径清洗与评级。

这是一份可本地打开的图鉴（Next.js 静态站 + 可选 Go 桌面壳），覆盖约 380 个「800–1500 万、2010 年及以后」取向的二手可买小区样本。用于相对比较，不是投资建议。

## 能做什么

- 全市 / 板块 / 小区层层点选，地图上看位置与轨交示意
- 侧栏筛选评级、行政区、生活圈、关键词
- 打开档案看评级理由、优缺点、通勤入学等定性字段（缺数据标「无」）
- 可脱离链家/贝壳等看房 App 做第一轮速览；细节仍建议回原平台核对

## 目录

```
website/       Next.js + TypeScript 网站源码与 data/
desktop-app/   把静态导出页打成可双击程序的 Go 壳（需自行放入 site/）
说明.txt       简短构建提示
```

## 本地运行

```bash
cd website
cp .env.example .env.local   # 仅当你要重跑 AI 清洗脚本时才需要填 Key
npm install
npm run dev
```

打开 http://127.0.0.1:3847

静态导出：

```bash
npm run build
npx --yes serve out -l 4178
```

不要直接双击 `out/index.html`。

桌面壳：先得到 `website/out/`，拷到 `desktop-app/site/`，再在 `desktop-app/` 里 `go build`。

## 数据与 AI

- `website/data/communities.json` 等为建档结果
- `website/data/deepseek_clean_communities.py` 等为可选的 DeepSeek 清洗脚本（需自备 API Key，勿提交 `.env.local`）
- 边界 / 轨交来源见 `website/README.md`

数据截止以仓库内说明为准。位置待核项不会画上地图。

## 安全

- 不要提交 API Key
- 若 Key 曾出现在本机 `.env.local`，请在服务商控制台轮换
