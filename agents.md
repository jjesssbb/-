# agents.md · 项目规则

本文件是"校园拾光"项目的开发规则，供人（本人）与 AI 编程助手共同遵守。任何新增代码、命名、目录变更都以此为准。

作者：雷洛（Lei Luo） · 学号 24001010212 · 时间 2026-11-29

## 一、命名约定

1. **统一前缀**：类名、变量名、函数名、表名、接口路径均以本人姓名拼音 `luo`（或 `leiluo`）开头，避免与他人代码混淆。
   - 表名：`luo_user`、`luo_category`、`luo_goods`、`luo_favorite`
   - 函数：`luoApi()`、`luoGoodsCard()`、`luoHashPassword()`、`luoVerify()`
   - 全局对象：`window.Luo`（公共脚本对外暴露的唯一入口）
   - 数据表字段统一用 `snake_case`，接口 JSON 字段统一用 `camelCase`（在服务端做转换，前端只认 camelCase）
2. **CSS 类名**：BEM 风格简化版，语义化 + 短横线连接，如 `.goods-card`、`.goods-cover`、`.fav-btn`、`.detail-attrs`；状态类用 `is-` 前缀，如 `is-active`、`is-open`、`is-stuck`、`is-error`。禁止 `.a1`、`.div2` 之类无意义类名。
3. **文件命名**：全部小写英文 + 短横线，禁止汉字、禁止空格、禁止拼音缩写歧义。页面用名词（`detail.html`、`profile.html`），脚本用页面名（`detail.js`），样式表以姓名全拼命名（`leiluo.css`）。
4. **ID 命名**：`luo-` 前缀 + 语义，如 `luo-search-form`、`luo-cat-grid`、`luo-main-img`，便于在控制台快速定位。
5. **接口路径**：小写、资源复数、动词交给 HTTP 方法；后台接口统一 `/api/admin/*`。

## 二、目录约定

```
根目录        只放页面、agents.md、README.md、三份交付文档与 SQL
css/          样式表；前台 leiluo.css、后台 admin.css、图标 icons.css
js/           公共脚本 common.js / admin.js，其余按页面一对一命名
images/goods/ 商品实拍图，命名 g01-xxx.jpg（两位序号 + 英文短名）
fonts/        iconfont 字体文件（woff2 / ttf）
data/         预留：如需导出 JSON 快照放这里
backend/      接口、数据库、AI 模块；数据库文件 campus.db
admin/        后台页面，与前台完全分离
docs/         截图（shots/）与原型稿（prototype/），不参与页面引用
```

规则：
- 前台页面不引用 `backend/` 下的任何文件；后台页面不引用前台 `js/*.js`（除 echarts）。
- 新增图片必须放 `images/`，禁止外链、禁止 CDN、禁止 base64 内嵌大图。
- 禁止提交 `node_modules/`、`.env`、编辑器缓存。

## 三、代码风格

1. **JavaScript**
   - 使用 ES6+：`const/let`（不用 `var`）、箭头函数用于回调、`async/await` 只在必须串行时使用，其余用 Promise 链。
   - 每个 JS 文件用 IIFE 包裹：`(function(){ 'use strict'; ... })();`，避免全局污染。
   - 公共能力一律挂在 `window.Luo`，页面脚本从 `Luo` 取用，不重复实现请求、toast、卡片模板。
   - DOM 查询统一走 `Luo.$` / `Luo.$` 全选 `Luo.$$`；事件统一 `addEventListener`，不用 `onclick=` 内联。
   - 所有用户输入渲染到页面前必须经 `Luo.esc()` 转义，禁止直接 `innerHTML` 拼接未转义数据。
   - 每个函数上方用一行 `/** 说明 */` 注释写清职责；复杂逻辑（签名、PBKDF2、分页偏移）必须写"为什么"。
   - 缩进 2 空格，语句结尾带分号，字符串默认单引号。
2. **CSS**
   - 变量集中在 `:root`（颜色、阴影、圆角、缓动），组件里只用变量，不写魔法值。
   - 布局优先 Flex/Grid，禁止 `float`、禁止绝对定位做常规排版。
   - 过渡统一 `transition: ... 0.25s cubic-bezier(0.22,0.61,0.36,1)`，避免各组件各写一套。
   - 颜色对比度满足正文可读（正文色 `#1c1a17`，次要文字 `#837d73`，不用于长段落）。
3. **HTML**
   - `<!DOCTYPE html>` + `lang="zh-CN"` + `viewport` 必写；每页结构固定为 `header / main / footer`。
   - 语义标签优先：`header`、`nav`、`main`、`section`、`article`、`footer`、`dl`。
   - 每个文件头部注释写明文件名、作用、作者、学号、时间。
   - 表单控件必须有 `label` 与 `name`；按钮必须有 `type`。
4. **后端**
   - 接口一律返回 `{code, message, data}`；成功 `code=0`，未登录 401，无权限 403，参数错 400。
   - 所有 SQL 使用参数化绑定（`?`），禁止字符串拼接用户输入。
   - 写操作先校验、再执行；删除前检查外键依赖（例如分类下有商品时不允许删除）。
   - 密码、token、密钥不写日志、不回传前端。

## 四、Git 约定

- 提交信息采用 Conventional Commits 前缀：`feat:`、`fix:`、`docs:`、`style:`、`refactor:`、`chore:`。
- 一个功能一次提交，禁止一次性 `push` 全部代码；提交粒度与页面/接口对应，例如：
  - `feat: 首页分类选项卡与轮播`
  - `feat: 商品详情页 URL 传参渲染`
  - `feat: 登录注册接口与 token 鉴权`
  - `feat: 后台三个实体 CRUD 与仪表盘图表`
  - `docs: 补充接口文档与数据库文档`
- 提交前自查：无 `node_modules`、无 CDN 链接、无明文密钥、无调试 `console.log` 遗留（`server.js` 启动日志除外）。

## 五、AI 使用规则

1. 每次让 AI 生成代码，先把需求写成"输入 / 输出 / 约束"三段式提示词，并在 `24001010212-leiluo-prompt.md` 追加记录（时间、模型、提示词全文、产出、修改点）。
2. AI 产出的代码必须本人跑通、按本项目命名规则改名、补注释后才允许提交，禁止整段粘贴。
3. AI 不得代替本人完成：选题、原型设计、答辩准备；报告中必须说明 AI 参与的部分与本人修改的部分。
4. 涉及密钥、账号、个人信息的提示词不得发给外部模型；LLM 密钥只存服务端环境变量。

## 六、质量红线（提交前逐条核对）

- [ ] 无任何 CDN / 外链资源（图片、字体、图表库全部本地）
- [ ] 详情页必须通过 `detail.html?id=` 取数据，不能写死
- [ ] 后台接口未登录必须 401，非管理员必须 403
- [ ] 仪表盘三张图表全部来自 `/api/admin/stat/overview`
- [ ] 所有页面 `viewport` 正确、页头页脚完整
- [ ] 文件名、目录名无汉字；类名、变量、表名带 `luo` 前缀
- [ ] 每个源码文件头注释含姓名、学号、时间
