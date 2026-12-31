# 我的博客 · 个人博客与译文库

一个以「写作 + 翻译资料发布」为核心的个人博客模板：

- **瑞士编辑设计（Swiss Editorial）**：借鉴 LAPD Online 官网的配色与动效语言——深海军蓝 `#052942`、橙红 `#E73F15`、浅冰蓝 `#EBF4F7`、细线网格与大量留白；亮 / 暗 / 跟随系统主题
- **编辑级排版**：自托管开源字体 Public Sans + 思源黑体（标题/UI）+ 思源宋体（长文正文）+ IBM Plex Mono（元信息），全部 OFL
- **动效**（原生 CSS + IntersectionObserver，无动画库）：滚动入场 FadeInUp、Hero 精选译文淡入淡出轮播 + Ken Burns + 可暂停、分类 Tab 橙色滑动下划线、快速入口网格 hover、橙红返回顶部按钮；完整支持 `prefers-reduced-motion`
- **笔记**：Markdown 直接写，构建为静态网页，自动阅读时长、标签、归档、上下篇
- **译文**：以 **PDF 定稿**发布，保留原始排版；每篇译文都有网页外壳（摘要、原文标题/作者/出处、授权说明、标签）+ 自托管 **PDF.js 阅读器**（深海军蓝阅读器外壳）
- **PDF 阅读器**：连续滚动、按需渲染、缩略图侧栏、页码跳转、缩放、适应宽度、全屏、**可选中复制的文本层**、记忆阅读页码、`#page=3` 分享链接、下载
- **站内功能**：文章类型筛选、归档、标签、关于、友链、站内搜索（标题/摘要/标签/原作者）、RSS、sitemap、robots、404
- **面向国内访问**：纯静态输出；字体自托管（不请求 Google Fonts），无外部 CDN 脚本或第三方资源（图标为内联 SVG，PDF.js 与 worker 全部本地打包）
- **双语 / 多版本预留**：译文支持 `pair` 字段指向另一语言版本，详情页自动显示入口
- **非官方声明**：可在 `src/config.ts` 的 `disclaimer` 字段自行填写（留空不显示）

> 站点初始为空，不包含任何预设文章、译文或文案；请自行在 `src/config.ts` 与 `src/content/` 中填写内容。

---

## 快速开始

环境要求：**Node.js ≥ 22.23.4**（Astro 7 的要求），npm ≥ 9。

```bash
cd personal-blog
npm install
npm run dev        # 打开 http://localhost:4321
npm run build      # 构建到 dist/
npm run preview    # 本地预览构建结果
npm run check      # TypeScript / Astro 类型检查
```

`predev` / `prebuild` 会自动把 PDF.js 需要的 `cmaps`、`standard_fonts`、`wasm` 复制到 `public/pdfjs-assets/`（已加入 `.gitignore`，无需手动维护）。

---

## 先改成你自己的

所有站点级信息都在 **`src/config.ts`**：

| 字段 | 说明 |
| --- | --- |
| `name` / `nameEn` / `title` / `description` | 站点名称、英文副标、浏览器标题、SEO 描述 |
| `url` | 正式域名（不带结尾斜杠）。canonical、sitemap、RSS、robots 都会用它，**上线前务必改成真实域名** |
| `author` / `email` / `github` | 作者名、邮箱、GitHub 链接（关于页、页脚、联系信息使用） |
| `tagline` / `intro` | 首页大标题（留空则显示站点名）与首页简介（留空则不显示） |
| `license` | 文章底部与译文页的版权声明 |
| `icp` | 备案号，例如 `京ICP备xxxxxxxx号-1`；留空则页脚显示技术说明 |
| `disclaimer` | 非官方声明，显示在页脚与关于页 |

其他可改的地方：

- 导航项：`src/config.ts` 里的 `NAV`
- 友链：`src/data/links.ts`
- 关于页文案：`src/pages/about.astro`（结构固定，直接改中文段落即可）
- 配色与字体：`src/styles/global.css` 顶部 `:root` 与 `html[data-theme="dark"]` 的 CSS 变量；字体在 `src/layouts/BaseLayout.astro` 顶部从 `@fontsource-variable/*` 引入
- 站点 Logo：`public/favicon.svg` 与 `src/components/Header.astro` 里的 `<span class="brand-mark">译</span>`
- 设计规范与动效参数：见 `DESIGN.md`；`ui-ux-pro-max` 生成的设计系统存档在 `design-system/shiyi/MASTER.md`
- 内容目录：`src/content/notes/`、`src/content/translations/`、`public/pdfs/translations/`（初始为空，放入内容后自动生成页面）

---

## 写一篇网页笔记

方式一（交互式脚本）：

```bash
npm run new:note
```

方式二：在 `src/content/notes/` 下新建 `my-slug.md`，文件名即 URL（`/notes/my-slug/`）：

```markdown
---
title: 写在开始之前
date: 2026-12-28
summary: 一句话摘要，显示在列表、搜索结果和 SEO 描述里。
tags: ['随笔', '站点']
featured: false
draft: false
---

正文用 Markdown 写，支持标题、列表、引用、代码块、表格、图片等。
```

- `updated` 可选，填了会在标题下显示「更新于 YYYY-MM-DD」
- `draft: true` 时只在 `npm run dev` 可见，正式构建会被隐藏
- 图片放 `public/images/`，正文里写 `![说明](/images/foo.png)`
- 代码块使用 Shiki 高亮（默认 `github-dark` 主题，可在 `astro.config.mjs` 修改）

---

## 发布一篇 PDF 译文

### 1. 准备 PDF

- 用 Word 排版完成后，选择「导出 / 另存为 PDF」，纸张建议 A4，**导出时嵌入字体**（Word 默认会嵌入字体子集），确保其他设备打开不跑版
- 把最终 PDF 放到 `public/pdfs/translations/`，例如 `public/pdfs/translations/my-translation.pdf`，页面上对应的路径是 `/pdfs/translations/my-translation.pdf`
- 如果也想提供 Word 原稿下载，把 `.docx` 放到 `public/docs/translations/`，例如 `/docs/translations/my-translation.docx`
- 文件大小：国内对象存储 / CDN 对单个文件基本没有小文件限制；如果之后打算顺便部署到 Cloudflare Pages，注意免费版单文件上限 25 MiB

### 2. 新建译文条目

```bash
npm run new:translation
```

按提示输入即可，脚本会在 `src/content/translations/<slug>.md` 生成条目，并检查 PDF 是否已经放到位。

也可以手动创建 `src/content/translations/my-translation.md`：

```markdown
---
title: 慢下来的界面
date: 2026-12-24
summary: 一句话摘要。
tags: ['设计', '阅读', '译文']
featured: false
draft: false
pdf: /pdfs/translations/slow-interface.pdf
pdfPages: 6
originalTitle: The Slow Interface — On Reading, Restraint and Attention
originalAuthor: Elena Marsh
sourceName: The Quiet Review
sourceUrl: https://example.com/original-article
license: 已获作者授权翻译。原文版权归原作者与 The Quiet Review 所有。
licenseUrl: https://creativecommons.org/licenses/by-nc-sa/4.0/
language: 中文
docx: /docs/translations/slow-interface.docx
pair: slow-interface-en
---

这里写译者按或内容简介（Markdown），显示在译文详情页的「译者按 · 内容简介」区域。
```

字段说明：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `title` | 是 | 译文标题 |
| `date` | 是 | 发布日期 `YYYY-MM-DD`，用于排序、归档 |
| `summary` | 建议 | 摘要，用于列表、搜索、RSS、SEO |
| `tags` | 否 | 标签数组 |
| `featured` | 否 | 设为 `true` 会优先作为首页「最新译文」卡片（否则取最新一篇） |
| `draft` | 否 | `true` 时正式构建隐藏 |
| `pdf` | 是 | PDF 路径，以 `/` 开头、`.pdf` 结尾 |
| `pdfPages` | 否 | 页数，仅用于卡片与元信息展示；阅读器会读取真实页数 |
| `originalTitle` / `originalAuthor` | 是 | 原文标题、原作者 |
| `sourceName` / `sourceUrl` | 否 / 是 | 出处名称、原文链接 |
| `license` / `licenseUrl` | 建议 | 授权说明与链接，显示在「原文与授权」卡片与页脚 |
| `language` | 否 | 译文语言，默认 `中文` |
| `docx` | 否 | 可选的 Word 文档下载路径 |
| `pair` | 否 | 另一语言版本的译文 slug（同一个 collection 里），填了会显示「阅读其他语言版本」入口 |
| `updated` | 否 | 更新日期 |

### 3. 预览与发布

```bash
npm run dev     # 预览
npm run build   # 生成 dist/
```

译文会自动出现在：首页最近更新、`/articles/`、`/translations/`、归档、标签页、搜索结果、RSS。

> 关于 `pair` 双语对照：同一篇译文有两个语言版本时，分别建两个条目并互相在 `pair` 填入对方的 slug。网页外壳会自动互链，两个 PDF 需分别放置。
>
> 关于 `license`：授权说明是自由文本，请如实填写（例如「已获作者授权翻译」「CC BY-NC-SA 4.0」「仅作学习交流，禁止商用」）。

---

## 发布资料（转载 / 参考 / 原文）

用于分享原文资料、转载文章或外部参考链接，不要求是译文，也不要求有 PDF。

```bash
npm run new:material
```

或在 `src/content/materials/` 下新建 `<slug>.md`：

```markdown
---
title: 标题
date: 2026-01-01
summary: 摘要（可留空）
tags: ['资料']
draft: false
materialType: reference   # repost=转载 / reference=资料 / original=原文
source: 来源站点或刊物（可留空）
author: 原作者（可留空）
externalUrl: https://example.com/original
license: 版权/授权说明（可留空）
pdf: /pdfs/materials/example.pdf   # 可留空；有则嵌入 PDF 阅读器
pdfPages: 2                        # 可留空
---

正文说明（可留空，支持 Markdown）。
```

资料会出现在首页最近更新、`/articles/`（可按“资料”筛选）、`/materials/`、归档、标签、搜索和 RSS；详情页提供「访问原文」按钮，填了 `pdf` 时还会显示 PDF 阅读器与下载按钮。

---

## 部署（读者主要在国内）

构建产物是纯静态的 `dist/` 目录，可以放到任何静态托管或对象存储上。推荐方案按优先级：

### 方案 A：国内对象存储静态网站 + CDN（推荐，国内访问最稳）

以腾讯云 COS 或阿里云 OSS 为例，流程基本一致：

1. `npm run build` 生成 `dist/`；
2. 开通对象存储并创建 Bucket，开启「静态网站」托管：默认首页 `index.html`，默认 404 页 `404.html`，错误文档也返回 404；
3. 把 `dist/` **里的全部内容**上传到 Bucket 根目录（保持目录结构，例如 `translations/slow-interface/index.html`、`pdfs/translations/*.pdf`、`_astro/*`）；
4. 绑定自定义域名并开启 CDN 加速（国内 CDN 自定义域名需要已完成 **ICP 备案**），配置 HTTPS 证书；
5. 推荐缓存策略：`/_astro/*` 长缓存（文件名带哈希，可设 30 天以上并开启浏览器强缓存）；HTML 设短缓存或协商缓存（如 1–10 分钟）；`/pdfs/*` 可设 7 天左右；其余按默认；
6. 开启 gzip / brotli 压缩（CDN 侧开关即可，对 JS/CSS/HTML 生效）。

后续更新就是：改内容 → `npm run build` → 同步上传 `dist/`（或用 COS/OSS 的命令行工具 / CI 自动同步，只覆盖变化的文件）。

### 方案 B：Cloudflare Pages（零成本、快速上线预览）

- 连接 Git 仓库：Build command 填 `npm run build`，Output directory 填 `dist`，Node 版本选 22 或以上
- 或本地 `npm run build` 后执行 `npx wrangler pages deploy dist --project-name=你的项目名`
- 优点：免费、自动 HTTPS、全球节点、部署简单，且不需要备案；缺点：**中国大陆访问速度和稳定性不如国内 CDN**。适合先上线预览，或读者以海外为主时使用
- 注意单文件 25 MiB 上限（小 PDF 没问题）

无论哪种方案：上线后记得把 `src/config.ts` 的 `url` 改成正式域名并重新构建；国内上线后可以把 `/sitemap-index.xml` 提交到百度搜索资源平台 / 必应站长工具。`/robots.txt`、`/rss.xml` 均已自动生成。

---

## 项目结构

```
personal-blog/
├─ astro.config.mjs          # Astro 配置（site、sitemap、Shiki）
├─ public/
│  ├─ favicon.svg
│  ├─ pdfs/translations/     # 译文 PDF（自己放）
│  ├─ docs/translations/     # 可选 Word 原稿（自己建）
│  ├─ pdfjs-assets/          # 构建时自动生成，已 gitignore
│  └─ images/                # 文章图片（自己建）
├─ scripts/
│  ├─ copy-pdfjs-assets.mjs  # predev / prebuild 自动执行
│  ├─ new-note.mjs           # npm run new:note
│  ├─ new-translation.mjs    # npm run new:translation
├─ src/
│  ├─ config.ts              # 站点信息、导航
│  ├─ content.config.ts      # 内容集合与字段校验（Zod）
│  ├─ data/links.ts          # 友链
│  ├─ content/
│  │  ├─ notes/              # Markdown 笔记
│  │  └─ translations/       # 译文条目（Markdown 外壳 + frontmatter）
│  ├─ styles/global.css      # 全局设计系统与响应式
│  ├─ scripts/
│  │  ├─ ui.ts               # 主题、移动导航、筛选、进度条
│  │  └─ pdf-reader.ts       # PDF.js 阅读器
│  ├─ components/            # Header / Footer / Icon / PdfReader / PostList / TranslationCard
│  ├─ layouts/BaseLayout.astro
│  └─ pages/
│     ├─ index.astro                 # 首页
│     ├─ articles/index.astro        # 全部文章（可按类型筛选）
│     ├─ translations/index.astro    # 译文库
│     ├─ translations/[id].astro     # 译文详情 + PDF 阅读器
│     ├─ notes/[id].astro            # 笔记详情
│     ├─ archive.astro / tags/ / about.astro / links.astro
│     ├─ search.astro + search-index.json.ts
│     ├─ rss.xml.ts / robots.txt.ts / 404.astro
└─ README.md
```

---

## 在线编辑（Sveltia CMS）

- 后台地址：`https://你的域名/admin/`（本地 `http://localhost:4321/admin/`）
- 登录方式：配置为**仅访问令牌登录**（未部署 OAuth 代理时，Sveltia 默认的「使用 GitHub 登录」会走 Netlify OAuth 并 404）。在登录页点击「使用访问令牌登录」，用 GitHub 账号生成 Personal Access Token（classic 勾选 `repo`；fine-grained 给本仓库 Contents 读写权限）粘贴登录。Token 只保存在浏览器本地。
- 如需真正的 GitHub OAuth 一键登录：按 Sveltia 文档注册 GitHub App 并部署 Sveltia CMS Authenticator 到 Cloudflare Workers，然后在 `backend` 填 `base_url` 并去掉 `auth_methods: [token]`。
- 登录后可表单化编辑 `笔记`、`译文`、`资料` 三类内容，图片上传到 `public/images/`；保存会直接提交到仓库 `main` 分支。
- 译文/资料的 PDF 请放到 `public/pdfs/translations/`（或 `public/pdfs/materials/`），在表单里填 `/pdfs/...` 路径；也可以把 PDF 上传到媒体库后在 `pdf` 字段填 `/images/文件名.pdf`。
- 配置文件：`public/admin/config.yml`；新增字段时需同步更新 `src/content.config.ts` 与 `public/admin/config.yml`。
- 配合 Cloudflare Pages 的 Git 集成，保存后约 1–2 分钟自动上线。

## 评论（Giscus · GitHub 登录）

- 已接入 `src/components/Giscus.astro`，显示在笔记、译文、资料详情页底部，并随站点浅色/深色主题切换。
- 仓库：`p4tr1ck2/patrick-community-station`（public，已开启 Discussions，使用 `General` 分类）。
- **首次使用需在 GitHub 上安装 Giscus App**：打开 https://github.com/apps/giscus/installations/new ，选择该仓库并保存即可；评论会写入该仓库的 GitHub Discussions。
- 配置位置：`src/config.ts` 里的 `giscus` 字段。

## 部署到 Cloudflare Pages（GitHub 自动构建）

1. 打开 Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git，授权并选择仓库 `p4tr1ck2/patrick-community-station`；
2. Framework preset 选 Astro；Build command 填 `npm run build`；Build output directory 填 `dist`；Node 版本选 `22`（或通过环境变量 `NODE_VERSION=22.23.4`）；
3. 保存后每次 `git push` 或 CMS 保存都会自动构建并发布；
4. 绑定自定义域名后，把 `src/config.ts` 的 `url` 改成正式域名再提交。

## 日常维护建议

- **备份**：整个 `personal-blog/` 文件夹用 Git 管理（`node_modules/`、`dist/`、`public/pdfjs-assets/` 已忽略）。PDF 与 Word 原稿也可以放在 `public/` 下一起备份，或单独存网盘。
- **更新文章**：改 `src/content/` 下的 Markdown / 新增 PDF → `npm run dev` 本地检查 → `npm run build` → 上传 `dist/`。
- **改样式**：`src/styles/global.css` 里颜色、字体、间距变量集中在顶部 `:root` / `html[data-theme="dark"]`；动效集中在 `src/scripts/ui.ts`（滚动入场、Hero 轮播、Tab 指示条、返回顶部），全部尊重 `prefers-reduced-motion`。字体自托管使构建产物约 25–30 MB（主要是思源黑体/宋体的按需 unicode-range 分片），浏览器只会加载当前页面用到的字形分片；如追求更小体积可再做字表子集化。
- **依赖升级**：偶尔执行 `npm outdated`、`npm update`；大版本升级后跑 `npm run check` 和 `npm run build` 验证。
- **搜索范围**：当前站内搜索覆盖标题、摘要、标签、原作者与原文标题，不索引 PDF 正文（纯静态方案，PDF 正文已通过文本层支持浏览器页内查找与复制）。如果以后需要 PDF 全文检索，可以再引入 Pagefind 或构建时抽取 PDF 文本生成索引。
- **安全**：站点纯静态，没有后端、没有登录、没有评论系统，攻击面很小；WordPress 那类防入侵、插件更新的负担都没有。

---

## 许可

模板代码可自由修改使用。
