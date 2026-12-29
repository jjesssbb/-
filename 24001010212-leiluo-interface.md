# 接口文档

- 项目：校园拾光 · 校园二手闲置交易平台
- 作者：雷洛（Lei Luo）　学号：24001010212　时间：2026-11-29
- 服务地址：`http://localhost:3000`　接口前缀：`/api`
- 传输格式：`application/json; charset=utf-8`
- 鉴权方式：请求头 `Authorization: Bearer <token>`，token 由登录接口返回，有效期 24 小时

## 一、通用约定

### 1. 统一响应结构

```json
{ "code": 0, "message": "ok", "data": { } }
```

| code | HTTP 状态 | 含义 |
| --- | --- | --- |
| 0 | 200 | 成功 |
| 400 | 400 | 参数错误 / 业务校验不通过 / 资源冲突 |
| 401 | 401 | 未登录或 token 失效（前端统一拦截并跳转登录页） |
| 403 | 403 | 已登录但无权限（后台接口要求 `role = admin`） |
| 404 | 404 | 资源或接口不存在 |
| 500 | 500 | 服务端异常 |

失败示例：

```json
{ "code": 401, "message": "未登录或登录已失效", "data": null }
```

### 2. 分页参数

| 参数 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| page | int | 1 | 页码，从 1 开始 |
| size | int | 8（后台 10） | 每页条数，上限 50 |

分页响应统一包含 `total / page / size / list`。

### 3. 字段命名

数据表字段为 `snake_case`（如 `origin_price`），接口返回保持 `snake_case` 直出，前端脚本统一读取；新增写接口的请求体使用 `camelCase`（如 `categoryId`），服务端负责转换，文档中逐接口标注。

---

## 二、公共接口（无需登录）

### 2.1 分类列表

`GET /api/category/list`

请求参数：无

响应示例：

```json
{
  "code": 0, "message": "ok",
  "data": { "list": [
    { "id": 1, "name": "数码电子", "slug": "digital", "icon": "ri-smartphone-line", "sort": 1, "goods_count": 3 },
    { "id": 2, "name": "图书教材", "slug": "books", "icon": "ri-book-open-line", "sort": 2, "goods_count": 1 }
  ] }
}
```

说明：`goods_count` 由子查询统计该分类下 `status <> 'sold'` 的商品数，前台选项卡与服务端分类筛选同源。

### 2.2 站点概览

`GET /api/site/overview`

响应示例：

```json
{ "code": 0, "message": "ok",
  "data": { "goods": 12, "sold": 2, "users": 4, "categories": 6, "favorites": 4 } }
```

用于首页数字条与关于页统计（含 `sold` 已成交数）。

### 2.3 商品列表

`GET /api/goods/list?page=1&size=8&cid=1&sort=latest`

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| page / size | 否 | 分页 |
| cid | 否 | 分类 id，0 或不传表示全部 |
| sort | 否 | `latest`（默认，发布时间倒序）/ `hot`（浏览量倒序）/ `price_asc` / `price_desc` |

响应示例：

```json
{
  "code": 0, "message": "ok",
  "data": {
    "total": 12, "page": 1, "size": 2,
    "list": [
      {
        "id": 14, "title": "小电煮锅 1.2L", "category_id": 3, "price": 65, "origin_price": 149,
        "condition_level": "九成新", "cover": "images/goods/g14-pot.jpg",
        "description": "宿舍煮面神器，不粘涂层完好，带玻璃盖，已彻底清洁。",
        "seller_id": 2, "campus": "软件园校区", "status": "on_sale", "views": 203,
        "created_at": "2026-11-29 10:07:00",
        "category_name": "生活家居", "category_slug": "home", "seller_name": "雷洛"
      }
    ]
  }
}
```

说明：前台列表默认过滤 `status = 'sold'`（已成交不再展示）；`status` 取值 `on_sale / reserved / sold`。

### 2.4 商品详情

`GET /api/goods/detail?id=1`

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| id | 是 | 商品 id，正整数 |

响应示例：

```json
{
  "code": 0, "message": "ok",
  "data": {
    "goods": { "id": 1, "title": "98键机械键盘 奶白灰配色", "price": 320, "origin_price": 499,
      "condition_level": "九成新", "views": 269, "status": "on_sale",
      "created_at": "2026-11-27 11:15:00", "category_name": "数码电子", "seller_name": "雷洛", "...": "..." },
    "seller": { "id": 2, "nickname": "雷洛", "goods_count": 5, "created_at": "2026-10-30 11:15:00" },
    "related": [ { "id": 10, "title": "27寸窄边框显示器", "price": 690 }, { "id": 6, "title": "真无线蓝牙耳机 白色", "price": 159 } ],
    "favoriteCount": 2
  }
}
```

说明：每次调用 `views` 自增 1；`related` 取同分类（排除自身）按浏览量前 4。

错误示例：

```json
{ "code": 404, "message": "商品不存在或已下架", "data": null }
```

### 2.5 关键词搜索

`GET /api/goods/search?kw=键盘&page=1&size=8`

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| kw | 是 | 关键词，匹配标题 / 描述 / 分类名 |
| page / size | 否 | 分页 |

响应示例：

```json
{ "code": 0, "message": "ok",
  "data": { "kw": "键盘", "total": 1, "page": 1, "size": 8, "list": [ { "id": 1, "title": "98键机械键盘 奶白灰配色", "price": 320 } ] } }
```

错误示例：`{ "code": 400, "message": "搜索关键词不能为空", "data": null }`

---

## 三、用户接口

### 3.1 注册

`POST /api/user/register`

请求体：

```json
{ "username": "leiluo2", "nickname": "洛洛", "password": "123456", "email": "x@campus.com", "phone": "13900001234" }
```

| 字段 | 必填 | 规则 |
| --- | --- | --- |
| username | 是 | `^[a-zA-Z][a-zA-Z0-9_]{3,15}$`，不重复 |
| password | 是 | 6–20 位 |
| nickname | 否 | 不填则用用户名 |
| email | 否 | 标准邮箱格式 |
| phone | 否 | `^1[3-9]\d{9}$` |

成功响应（注册即登录）：

```json
{ "code": 0, "message": "ok",
  "data": { "token": "eyJ1aWQiOjYsInJvbGUiOiJ1c2VyIiwiZXhwIjoxNzY0...Ux", "user": { "id": 6, "username": "leiluo2", "nickname": "洛洛", "role": "user" } } }
```

错误示例：`{ "code": 400, "message": "该用户名已被注册", "data": null }`

### 3.2 登录

`POST /api/user/login`

请求体：`{ "username": "admin", "password": "admin123" }`

成功响应：

```json
{ "code": 0, "message": "ok",
  "data": { "token": "eyJ1aWQiOjEsInJvbGUiOiJhZG1pbiIsImV4cCI6MTc2...", 
            "user": { "id": 1, "username": "admin", "nickname": "运营小洛", "role": "admin", "email": "admin@campus.com", "phone": "13900001111" } } }
```

错误示例：

```json
{ "code": 400, "message": "用户名或密码错误", "data": null }
{ "code": 403, "message": "该账号已被禁用，请联系管理员", "data": null }
```

说明：密码用 PBKDF2（SHA-256 / 12 万次 / 随机盐）校验，恒定时间比较；后台复用该接口，由前端校验 `role === 'admin'`，服务端再对所有 `/api/admin/*` 二次校验。

### 3.3 当前用户资料

`GET /api/user/profile`　（需登录）

响应示例：

```json
{ "code": 0, "message": "ok",
  "data": { "user": { "id": 2, "username": "luoluo", "nickname": "雷洛", "email": "leiluo@campus.com", "phone": "13900002222", "role": "user", "status": 1, "created_at": "2026-10-30 11:15:00" }, "published": 5, "favorites": 3 } }
```

### 3.4 修改资料

`PUT /api/user/profile`　（需登录）

请求体：`{ "nickname": "雷洛", "email": "leiluo@campus.com", "phone": "13900002222" }`

响应：`{ "code": 0, "message": "ok", "data": { "id": 2, "nickname": "雷洛", "email": "leiluo@campus.com", "phone": "13900002222" } }`

### 3.5 发布闲置

`POST /api/goods`　（需登录）

请求体：

```json
{ "title": "九成新机械键盘", "categoryId": 1, "price": 300, "originPrice": 499,
  "conditionLevel": "九成新", "cover": "images/goods/g01-keyboard.jpg",
  "description": "用了两个月，键帽无打油，附数据线", "campus": "软件园校区" }
```

| 字段 | 规则 |
| --- | --- |
| title | 4–40 字 |
| categoryId | 必须存在 |
| price | 0.01–100000 |
| cover | 必须以 `images/goods/` 开头（禁止外链图片） |
| description | 至少 10 字 |

响应：`{ "code": 0, "message": "ok", "data": { "id": 15 } }`

### 3.6 我发布的商品

`GET /api/goods/mine`　（需登录）

响应示例：

```json
{ "code": 0, "message": "ok",
  "data": { "list": [ { "id": 14, "title": "小电煮锅 1.2L", "price": 65, "status": "on_sale", "views": 203, "category_name": "生活家居", "created_at": "2026-11-29 10:07:00" } ] } }
```

### 3.7 修改自己的商品状态

`POST /api/goods/status`　（需登录）

请求体：`{ "id": 14, "status": "sold" }`（`on_sale / reserved / sold`）

响应：`{ "code": 0, "message": "ok", "data": { "id": 14, "status": "sold" } }`

错误：`{ "code": 403, "message": "只能操作自己发布的商品", "data": null }`

### 3.8 收藏切换

`POST /api/favorite/toggle`　（需登录）

请求体：`{ "goodsId": 1 }`

响应（已收藏则取消，未收藏则新增）：

```json
{ "code": 0, "message": "ok", "data": { "favorited": true, "goodsId": 1 } }
```

### 3.9 收藏列表

`GET /api/favorite/list`　（需登录）

响应示例：`{ "code": 0, "message": "ok", "data": { "list": [ { "id": 9, "title": "民谣吉他 41寸 原木色", "price": 620, "status": "reserved" } ] } }`

### 3.10 收藏 id 集合

`GET /api/favorite/ids`　（可选登录）

响应示例：`{ "code": 0, "message": "ok", "data": { "list": [1, 4, 9] } }`

未登录时返回空数组，前端改用 localStorage 中的访客收藏。

---

## 四、AI 接口

### 4.1 AI 导购问答

`POST /api/ai/chat`

请求体：

```json
{ "question": "帮我估一下 27寸显示器值多少" }
```

响应示例（有密钥时走大模型）：

```json
{ "code": 0, "message": "ok",
  "data": { "answer": "按九成新、新品价 ¥1299 估算，合理区间 ¥700–¥850，平台挂 ¥690 偏低，可以放心收；验货重点看坏点和支架。", "source": "llm" } }
```

响应示例（未配置密钥，走规则引擎）：

```json
{ "code": 0, "message": "ok",
  "data": { "answer": "按九成新、新品价 ¥1299 估算，《27寸窄边框显示器》合理区间是 ¥601–¥844，平台当前挂 ¥690。带原包装、能当场演示可以往上谈一点。", "source": "rules" } }
```

说明：
- 服务端读取环境变量 `LLM_API_KEY / LLM_BASE_URL / LLM_MODEL`，以 OpenAI 兼容协议调用；密钥不进入前端，也不出现在响应里。
- 未配置密钥或调用失败时，`luoRuleAnswer()` 接管，按关键词分流"找货 / 估价 / 流程 / 发布"四类问题，找货直接查数据库。

---

## 五、后台接口（需管理员）

以下接口均要求 `Authorization: Bearer <管理员 token>`，未登录 401、非管理员 403。

### 5.1 仪表盘统计

`GET /api/admin/stat/overview`

响应示例：

```json
{
  "code": 0, "message": "ok",
  "data": {
    "goods": 14, "users": 5, "categories": 6, "favorites": 4,
    "byCategory": [ { "name": "数码电子", "value": 3 }, { "name": "生活家居", "value": 4 } ],
    "byStatus":   [ { "name": "on_sale", "value": 10 }, { "name": "reserved", "value": 1 }, { "name": "sold", "value": 3 } ],
    "last7":      [ { "date": "11-24", "value": 1 }, { "date": "11-25", "value": 2 } ],
    "priceTop":   [ { "name": "27寸窄边框显示器", "value": 690 } ]
  }
}
```

说明：三张图表分别消费 `byCategory`、`byStatus`、`last7`，无任何前端写死数据；`last7` 按本地日期聚合。

### 5.2 商品管理

| 接口 | 方法 | 说明 |
| --- | --- | --- |
| `/api/admin/goods/list?page&size&kw&cid&status` | GET | 列表 + 搜索（标题/描述）+ 分类与状态筛选 + 分页 |
| `/api/admin/goods` | POST | 新增，字段同 3.5，另可传 `status`、`sellerId` |
| `/api/admin/goods/:id` | PUT | 修改，字段同新增 |
| `/api/admin/goods/:id` | DELETE | 删除（同时清理该商品的收藏记录） |

新增请求体示例：

```json
{ "title": "九成新机械键盘", "categoryId": 1, "price": 300, "originPrice": 499, "conditionLevel": "九成新",
  "cover": "images/goods/g01-keyboard.jpg", "description": "描述文字", "campus": "软件园校区", "status": "on_sale" }
```

列表响应示例：

```json
{ "code": 0, "message": "ok",
  "data": { "total": 14, "page": 1, "size": 10, "list": [ { "id": 14, "title": "小电煮锅 1.2L", "category_name": "生活家居", "price": 65, "condition_level": "九成新", "status": "on_sale", "views": 203, "created_at": "2026-11-29 10:07:00" } ] } }
```

删除错误示例：`{ "code": 404, "message": "商品不存在", "data": null }`

### 5.3 分类管理

| 接口 | 方法 | 说明 |
| --- | --- | --- |
| `/api/admin/category/list?page&size&kw` | GET | 列表 + 搜索（名称/slug）+ 分页，含 `goods_count` |
| `/api/admin/category` | POST | 新增，`{ name, slug, icon, sort }` |
| `/api/admin/category/:id` | PUT | 修改 |
| `/api/admin/category/:id` | DELETE | 删除；分类下仍有商品时返回 400 |

错误示例：`{ "code": 400, "message": "该分类下还有商品，先移走再删除", "data": null }`

### 5.4 用户管理

| 接口 | 方法 | 说明 |
| --- | --- | --- |
| `/api/admin/user/list?page&size&kw` | GET | 列表 + 搜索（用户名/昵称）+ 分页，含 `goods_count` |
| `/api/admin/user` | POST | 新增，`{ username, nickname, email, phone, role, status, password }` |
| `/api/admin/user/:id` | PUT | 修改昵称/邮箱/手机/角色/状态；`password` 非空时重置密码 |
| `/api/admin/user/:id` | DELETE | 删除；本人账号或有在售商品时拒绝 |

错误示例：

```json
{ "code": 400, "message": "不能删除当前登录的管理员账号", "data": null }
{ "code": 400, "message": "该用户还有在售商品，先处理商品", "data": null }
```

### 5.5 会话校验

`GET /api/admin/session`　（需管理员）

响应：`{ "code": 0, "message": "ok", "data": { "user": { "id": 1, "username": "admin", "nickname": "运营小洛", "role": "admin" } } }`

---

## 六、接口测试记录

测试工具：浏览器 F12 Network 面板 + PowerShell `Invoke-RestMethod`。测试覆盖：

| 场景 | 请求 | 期望 | 结果 |
| --- | --- | --- | --- |
| 公共列表 | `GET /api/goods/list?size=3` | 200，返回 total 与 3 条数据 | 通过 |
| 详情传参 | `GET /api/goods/detail?id=1` | 200，views 自增 | 通过 |
| 搜索 | `GET /api/goods/search?kw=键盘` | 200，total=1 | 通过 |
| 未登录访问后台 | `GET /api/admin/goods/list` | 401 | 通过 |
| 普通用户访问后台 | 用 luoluo 的 token 调 `/api/admin/stat/overview` | 403 | 通过 |
| 管理员统计 | admin token 调 `/api/admin/stat/overview` | 200，三组图表数据 | 通过 |
| 收藏切换 | `POST /api/favorite/toggle` 两次 | 第一次 true，第二次 false | 通过 |
| AI 降级 | `POST /api/ai/chat` 未配密钥 | 200，source=rules | 通过 |

截图见 `docs/shots/`，报告第三章逐页附图。
