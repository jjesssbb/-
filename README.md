# 校园拾光 · 校园二手闲置交易平台

《高级网页设计 I》三级项目（网站设计与实现）成果。PC 端、前后端分离，原创原型设计，一人一题独立完成。

- 作者：雷洛（Lei Luo）
- 学号：24001010212
- 班级：计算机科学与技术 24002 班
- 学校：大连东软信息学院 · 计算机与软件学院
- 完成时间：2026-11-29

## 一、项目概况

校园拾光的场景是"同校同学之间的闲置流转"：毕业清空、换季断舍离、教材换代时，把还能用的东西交给同校的人。相比综合二手平台，它没有快递费、没有中间商，可以约在图书馆当面验货。

项目按"前台 9 页 + 后台 4 页"组织：

| 序号 | 页面文件 | 页面名称 | 层级 | 主要功能 |
| --- | --- | --- | --- | --- |
| 1 | `index.html` | 首页 | 一级 | Canvas 粒子首屏、分类选项卡、推荐轮播、热门列表、站点数字 |
| 2 | `list.html` | 栏目/列表页 | 二级 | 分类筛选、价格/热度排序、分页、收藏 |
| 3 | `detail.html` | 内容/详情页 | 三级 | `?id=` 传参取详情、细节图切换、收藏、AI 估价、同类推荐 |
| 4 | `login.html` | 登录页 | — | 正则校验、Canvas 图形验证码、登录态保持 |
| 5 | `register.html` | 注册页 | — | 五项表单校验、注册即登录 |
| 6 | `profile.html` | 个人中心 | — | 我的收藏、我发布的、账号资料修改 |
| 7 | `search.html` | 搜索结果页 | — | 关键词搜索、标题高亮、搜索历史（localStorage） |
| 8 | `about.html` | 关于/帮助页 | — | 平台介绍、三条公约、FAQ 手风琴 |
| 9 | `publish.html` | 发布闲置页 | — | 表单校验、图片选择、实时预览、写入数据库 |
| 10 | `admin/index.html` | 仪表盘 | 后台 | 4 张统计卡 + 3 张 ECharts 图（接口真实数据） |
| 11 | `admin/goods.html` | 商品管理 | 后台 | 列表、搜索、分页、新增、编辑、删除 |
| 12 | `admin/category.html` | 分类管理 | 后台 | 列表、搜索、分页、新增、编辑、删除 |
| 13 | `admin/user.html` | 用户管理 | 后台 | 列表、搜索、分页、新增、编辑（含禁用/改密）、删除 |
| 14 | `admin/login.html` | 后台登录 | 后台 | 校验管理员角色，非管理员拒绝进入 |

## 二、技术架构

- **前端**：HTML5 + CSS3（Flex/Grid）+ 原生 JavaScript（ES6+），无框架、无 jQuery、无 UI 库。
- **样式**：全站唯一外部样式表 `css/leiluo.css`（文件名按学号本人姓名全拼 `leiluo` 命名），后台独立 `css/admin.css`，图标子集 `css/icons.css`。
- **后端**：Node.js 22 原生 `http` 模块 + 内置 `node:sqlite`，**零第三方依赖**，无需 `npm install` 即可运行。
- **数据库**：SQLite 3，文件 `backend/campus.db`，4 张表（用户、分类、商品、收藏），建表与种子数据见 `24001010212-leiluo.sql`。
- **鉴权**：HMAC-SHA256 签名 token（有效期 24 小时），前端存 localStorage，请求头 `Authorization: Bearer <token>`；管理接口统一校验，未登录返回 401、非管理员返回 403。
- **密码**：PBKDF2 + 随机盐（SHA-256，12 万次迭代），数据库不存明文。
- **图表**：ECharts 5.5.1，`js/echarts.min.js` 本地文件。
- **图标**：Remix Icon 4.5.0 字体，`fonts/remixicon.woff2` 本地文件，按实际使用裁剪为 52 个字形。
- **AI**：`POST /api/ai/chat` 服务端调用大模型（OpenAI 兼容协议，密钥只放环境变量）；未配置密钥时自动降级为本地规则引擎（找货 / 估价 / 流程问答），保证功能可演示。

前后端分离：`backend/` 只负责接口与数据库，前端页面只通过 `fetch` 调 `/api/*`，页面结构不因数据变化而改动。

## 三、目录结构

```
campus-market/
├── index.html               # 首页
├── list.html                # 列表页
├── detail.html              # 详情页
├── login.html / register.html
├── profile.html             # 个人中心
├── search.html              # 搜索结果
├── about.html               # 关于 / FAQ
├── publish.html             # 发布闲置
├── admin/                   # 后台（4 个管理页面 + 登录页）
├── css/
│   ├── leiluo.css           # 前台唯一外部样式（按姓名全拼命名）
│   ├── admin.css            # 后台样式
│   └── icons.css            # 图标字体子集
├── js/
│   ├── common.js            # 请求封装、登录态、页头、卡片模板、收藏、轮播、滚动监听、AI 抽屉
│   ├── index.js / list.js / detail.js / search.js / auth.js / profile.js / publish.js / about.js
│   ├── admin.js             # 后台公共逻辑 + 三个实体 CRUD
│   └── echarts.min.js       # 图表库（本地）
├── images/goods/            # 14 张商品实拍图（本地，900×900）
├── fonts/                   # iconfont 字体文件
├── backend/
│   ├── server.js            # 接口服务（约 20 个接口）
│   ├── db.js                # 建表 + 种子数据 + 密码哈希
│   ├── ai.js                # LLM 调用 + 规则兜底
│   └── campus.db            # SQLite 数据库文件
├── docs/
│   ├── shots/               # 18 张截图：15 个页面运行图 + AI 对话 + 提示词记录 + 提交记录
│   └── prototype/           # 原创原型稿（HTML + 总览图 + 首页/详情/仪表盘线框）
├── agents.md                # 项目规则（命名 / 目录 / 代码风格）
├── 24001010212-leiluo-prompt.md      # 提示词记录（12 条）
├── 24001010212-leiluo-interface.md   # 接口文档
├── 24001010212-leiluo-database.md    # 数据库文档
└── 24001010212-leiluo.sql            # 可重建数据库的 SQL（含测试数据）
```

> 命名说明：附录 B 要求 `学号-姓名-xxx`，但评分项 2 又要求"不得出现汉字文件名"。两者冲突时本项目统一采用 `学号-姓名拼音`（`24001010212-leiluo-*`），既保留归属信息，也不违反英文命名要求，具体说明写入项目报告。

## 四、本地运行

前置条件：Node.js ≥ 22.5（本项目在 v22.23.2 验证，`node:sqlite` 为内置模块），无需安装任何依赖。

```bash
# 1. 进入项目根目录
cd campus-market

# 2. 启动服务（首次运行会自动建表并写入 14 条示范数据）
node backend/server.js

# 3. 浏览器访问
# 前台：http://localhost:3000/index.html
# 后台：http://localhost:3000/admin/login.html
```

可选：接入真实大模型（不配置也能跑，会走规则引擎）

```bash
# Windows PowerShell
$env:LLM_API_KEY="你的密钥"
$env:LLM_BASE_URL="https://ark.cn-beijing.volces.com/api/v3"
$env:LLM_MODEL="doubao-seed-1-6-250615"
node backend/server.js
```

重建数据库：删除 `backend/campus.db` 后重启，或执行

```bash
sqlite3 backend/campus.db < 24001010212-leiluo.sql
```

演示账号：

| 角色 | 用户名 | 密码 | 说明 |
| --- | --- | --- | --- |
| 普通用户 | `luoluo` | `123456` | 雷洛本人账号，有 5 件在售、3 条收藏 |
| 普通用户 | `chenxi` | `123456` | 另一位卖家 |
| 管理员 | `admin` | `admin123` | 可进入 `/admin/` |

## 五、接口清单（详见 `24001010212-leiluo-interface.md`）

统一响应格式：

```json
{ "code": 0, "message": "ok", "data": { } }
{ "code": 401, "message": "未登录", "data": null }
```

| 分组 | 接口 | 方法 |
| --- | --- | --- |
| 公共 | `/api/category/list` | GET |
| 公共 | `/api/goods/list?page&size&cid&sort` | GET |
| 公共 | `/api/goods/detail?id` | GET |
| 公共 | `/api/goods/search?kw&page&size` | GET |
| 公共 | `/api/site/overview` | GET |
| 用户 | `/api/user/register` | POST |
| 用户 | `/api/user/login` | POST |
| 用户 | `/api/user/profile` | GET / PUT |
| 用户 | `/api/goods`（发布） / `/api/goods/mine` / `/api/goods/status` | POST / GET / POST |
| 用户 | `/api/favorite/toggle` / `/api/favorite/list` / `/api/favorite/ids` | POST / GET / GET |
| AI | `/api/ai/chat` | POST |
| 后台 | `/api/admin/stat/overview` | GET |
| 后台 | `/api/admin/goods/list` / `POST /api/admin/goods` / `PUT|DELETE /api/admin/goods/:id` | GET/POST/PUT/DELETE |
| 后台 | `/api/admin/category/list` / `POST` / `PUT|DELETE /:id` | GET/POST/PUT/DELETE |
| 后台 | `/api/admin/user/list` / `POST` / `PUT|DELETE /:id` | GET/POST/PUT/DELETE |

## 六、JavaScript 效果与动画

| 编号 | 类型 | 效果 | 位置 | 触发方式 |
| --- | --- | --- | --- | --- |
| 1 | JS | 轮播图（自动播放 + 左右按钮 + 指示点 + 悬停暂停） | 首页 | 定时器 4.2s / click / mouseenter |
| 2 | JS | tab 选项卡（分类切换商品流） | 首页 | click |
| 3 | JS | 搜索过滤 + 标题关键词高亮 | 搜索页 | URL 参数 + DOM 替换 |
| 4 | JS | 滚动监听（页头吸顶、回到顶部、进场动画） | 全站 | scroll / IntersectionObserver |
| 5 | JS | 本地存储（搜索历史、未登录收藏草稿） | 搜索页 / 全站 | localStorage 读写 |
| 6 | JS | 表单校验（登录、注册、发布、资料修改） | 4 个页面 | submit / blur / input |
| 7 | JS | 分页（列表、搜索、后台三个实体） | 8 处 | click |
| 8 | 动画 | Canvas 粒子 + 邻近连线背景 | 首页首屏 | requestAnimationFrame |
| 9 | 动画 | transition 卡片悬停（位移 + 阴影 + 图片缩放） | 全站卡片 | hover 0.35s cubic-bezier |
| 10 | 动画 | animation 轮播指示点呼吸 + 价格牌浮动 | 首页 | 自动 1.6s / 4.4s infinite |

## 七、设计路线（原创原型）

本项目走"原创原型"路线：先用手绘线框稿确定首页、列表页、详情页与后台的信息层级，再落到代码，未照搬任何现成网站模板。原型稿见 `docs/prototype/`，报告中附图说明"原型与实现一致"。

设计语言：暖米色纸感底色（`#fbf8f3`）+ 陶土橙主色（`#d9613a`）+ 松绿辅色（`#2c4b41`），标题用宋体类衬线、正文用无衬线，靠留白和细边框区分层级，不依赖阴影堆叠。

## 八、提交物

| 序号 | 内容 | 文件 | 状态 |
| --- | --- | --- | --- |
| 1 | 源码包 | `24001010212-雷洛.zip`（不含 node_modules、不含 .env） | 已打包 |
| 2 | 项目说明 | `README.md`、`agents.md` | 已完成 |
| 3 | 提示词记录（12 条） | `24001010212-leiluo-prompt.md` | 已完成 |
| 4 | 接口文档 | `24001010212-leiluo-interface.md` | 已完成 |
| 5 | 数据库文档 | `24001010212-leiluo-database.md` | 已完成 |
| 6 | 数据库导出 | `24001010212-leiluo.sql` | 已完成 |
| 7 | 项目报告 | `24001010212-雷洛-项目报告.docx` / `.pdf`（36 页，含原型稿、19 张截图、评分自查） | 已完成 |
| 8 | 演示视频 | `24001010212-雷洛.mp4`（1–3 分钟，分镜脚本见报告附录 B） | 本人录制 |
| 9 | 发布链接 | 【待填写：Gitee 仓库地址】 | 本人推送 |

## 九、版本与发布

- 本地 Git 仓库共 9 次提交，按功能拆分（`chore` / `feat` / `docs` 前缀），工作区干净，提交记录截图见 `docs/shots/17-git-log.png`。
- 公开托管需登录本人 Gitee 账号后推送，推送后把仓库地址补到本节与项目报告 10.5 节；仓库需设为公开、可直接 clone。
- 演示视频需本人出镜或语音，项目内只提供分镜脚本（报告附录 B），视频文件不随源码包提交。
