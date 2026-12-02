# 环球旅人手册（公益旅行指南）

一个面向普通人的免费旅行指南网站：签证准备、预算规划、行程分配、目的地搜索、汇率换算与不同人群出行指南。

## 本地预览

```bash
python3 -m http.server 8000
```

然后打开 http://localhost:8000

## 目录结构

- `index.html` — 页面结构
- `assets/css/style.css` — 蓝白蜡质视觉样式（响应式）
- `assets/js/data.js` — 目的地、签证、人群指南、汇率等数据
- `assets/js/app.js` — 行程规划、搜索、筛选、换算等交互逻辑

## GitHub Pages

本仓库根目录下包含 `.nojekyll`，推送后可在仓库 Settings → Pages 中把 Source 设置为 `main` / `root`，即可通过 `https://<用户名>.github.io/<仓库名>/` 访问。

## 信息时效说明

签证政策、汇率与消费价格会变化，本站内容仅供行前参考，办理前请以各国使领馆、官方签证中心与实时汇率渠道为准。
