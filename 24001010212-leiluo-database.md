# 数据库设计文档

- 项目：校园拾光 · 校园二手闲置交易平台
- 作者：雷洛（Lei Luo）　学号：24001010212　时间：2026-11-29
- 数据库：SQLite（文件 `backend/campus.db`，由 Node 22 内置 `node:sqlite` 驱动，零第三方依赖）
- 导出脚本：`backend/db.js` 建表 + 播种；SQL 快照 `24001010212-leiluo.sql`（10,259 字节，可直接导入重建）

## 一、设计目标与约束

1. **实体最小够用**：围绕"发布—浏览—收藏—管理"一条主线，只保留用户、分类、商品、收藏四张表，避免为了凑表而造无意义实体。
2. **真实外键**：商品必须挂在分类与卖家上，删除分类前必须处理其商品，删除用户前必须无在售商品。
3. **校园场景字段**：商品表保留 `campus`（校区），因为同一城市多校区，买家需要判断距离。
4. **时间可读**：所有时间字段存 `TEXT`，格式固定 `YYYY-MM-DD HH:mm:ss`（本地时间），不用 UTC 时间戳，前端可直接展示，避免时区换算错误。
5. **价格双字段**：`price`（出售价）与 `origin_price`（购入新价）并存，前台据此计算折扣，详情页用来支撑"是否划算"的判断。

## 二、表结构总览

| 表名 | 中文名 | 记录数（测试数据） | 作用 |
| --- | --- | --- | --- |
| luo_user | 用户表 | 5 | 买家 / 卖家 / 管理员，登录鉴权来源 |
| luo_category | 分类表 | 6 | 商品分类，前台选项卡与后台筛选项 |
| luo_goods | 商品表 | 14 | 核心业务表，列表、详情、搜索、统计均基于它 |
| luo_favorite | 收藏表 | 4 | 用户与商品的多对多关系 |

**建表顺序**：`luo_user` → `luo_category` → `luo_goods` → `luo_favorite`。顺序不可颠倒：商品表外键依赖前两张表，收藏表同时依赖用户与商品。导出 SQL 时同理，`24001010212-leiluo.sql` 中的 INSERT 也按此顺序，否则导入时外键检查失败。

## 三、表结构明细

### 3.1 luo_user 用户表

```sql
CREATE TABLE luo_user (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,      -- 登录名，唯一
  nickname TEXT NOT NULL,             -- 展示昵称
  password TEXT NOT NULL,             -- PBKDF2 派生值，格式 salt:hash（十六进制）
  email TEXT,                         -- 可为空
  phone TEXT,                         -- 11 位手机号
  role TEXT NOT NULL DEFAULT 'user',  -- user / admin
  status INTEGER NOT NULL DEFAULT 1,  -- 1 正常，0 禁用
  created_at TEXT NOT NULL
);
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | INTEGER | 主键，自增 |
| username | TEXT | 4–16 位，字母开头，唯一索引 |
| nickname | TEXT | 中文昵称，前台头像取首字 |
| password | TEXT | 不存明文；`salt:hash` 由 `luoHashPassword()` 生成 |
| role | TEXT | `admin` 才能访问 `/api/admin/*` |
| status | INTEGER | 被禁用账号登录返回 403 |

测试数据：`admin`（管理员，role=admin）、`luoluo`（雷洛，5 件在售）、`chenxi`、`wangyu`、`sunhao`（status=0，用于验证禁用逻辑）。

### 3.2 luo_category 分类表

```sql
CREATE TABLE luo_category (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,   -- 分类名
  slug TEXT NOT NULL UNIQUE,   -- 英文标识，用于图标与筛选
  icon TEXT NOT NULL,          -- remixicon 类名
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
```

测试数据 6 条：数码电子、图书教材、代步出行、运动健身、生活家居、服饰箱包。`sort` 决定前台选项卡顺序；`icon` 与本地图标字体子集对应（`css/icons.css` 只保留实际用到的 52 个字形）。

### 3.3 luo_goods 商品表

```sql
CREATE TABLE luo_goods (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  category_id INTEGER NOT NULL REFERENCES luo_category(id),
  seller_id INTEGER NOT NULL REFERENCES luo_user(id),
  price REAL NOT NULL,              -- 出售价
  origin_price REAL,                -- 购入价（新品价），用于折扣与估价
  condition_level TEXT NOT NULL,    -- 全新/九成新/八成新/七成新
  cover TEXT NOT NULL,              -- 封面图相对路径
  description TEXT NOT NULL,
  campus TEXT,                      -- 校区
  status TEXT NOT NULL DEFAULT 'on_sale',  -- on_sale / reserved / sold
  views INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
```

| 字段 | 约束与说明 |
| --- | --- |
| price | 必须 > 0，且发布时校验不高于 `origin_price` |
| condition_level | 四档枚举，与 AI 估价系数表一致 |
| cover | 只允许 `images/goods/` 开头，禁止外链 |
| status | `sold` 的商品前台列表不再出现，但后台仍可见、可改回 |
| views | 详情接口每次访问 +1，"最热"排序依据 |

测试数据 14 条，覆盖 6 个分类；价格区间 45–690 元，其中 3 条 `sold`、1 条 `reserved`、10 条 `on_sale`；`created_at` 分布在近 7 天内（含当天 2 条），用于让仪表盘趋势图产生起伏而不是一条水平线。

### 3.4 luo_favorite 收藏表

```sql
CREATE TABLE luo_favorite (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES luo_user(id),
  goods_id INTEGER NOT NULL REFERENCES luo_goods(id),
  created_at TEXT NOT NULL,
  UNIQUE (user_id, goods_id)
);
```

`UNIQUE(user_id, goods_id)` 保证同一用户对同一商品只有一条记录，收藏接口用"存在则删、不存在则插"实现切换，无需额外状态字段。

## 四、表间关系

```
luo_user 1 ──< N luo_goods >── 1 luo_category
luo_user 1 ──< N luo_favorite >── N luo_goods
```

- 一个用户可发布多件商品，一个分类下有多件商品：`luo_goods` 是两端的一对多汇聚点。
- 收藏是用户与商品的多对多，用中间表 `luo_favorite` 表达，并带 `created_at` 便于后台看"最近收藏"。

## 五、关键查询说明

| 场景 | SQL 思路 |
| --- | --- |
| 列表分页 | `WHERE status <> 'sold' [AND category_id = ?] ORDER BY created_at DESC LIMIT ? OFFSET ?`，同时 `SELECT COUNT(*)` 得总数 |
| 分类带商品数 | 分类主查询 + 子查询 `(SELECT COUNT(*) FROM luo_goods g WHERE g.category_id = c.id AND g.status <> 'sold')` |
| 关键词搜索 | `WHERE title LIKE '%kw%' OR description LIKE '%kw%' OR category_name LIKE '%kw%'`，三字段联合 |
| 详情关联 | 商品主表 + 卖家子查询（昵称、在售数）+ 同分类推荐（排除自身，`ORDER BY views DESC LIMIT 4`） |
| 仪表盘统计 | `GROUP BY category_id` / `GROUP BY status` / 近 7 天按日期分组，三组结果一次返回 |
| 删除保护 | 删除分类前 `SELECT COUNT(*) FROM luo_goods WHERE category_id = ?`，>0 直接返回 400 |

所有查询均使用参数绑定（`?`），不拼接用户输入。

## 六、索引与性能

数据量很小（十几条），未额外建索引，仅依赖主键与唯一约束。若数据增长，建议补：

```sql
CREATE INDEX idx_goods_cat_status ON luo_goods(category_id, status);
CREATE INDEX idx_goods_created ON luo_goods(created_at DESC);
CREATE INDEX idx_fav_user ON luo_favorite(user_id);
```

## 七、初始化与重建

```powershell
# 方式一：删库后重启，自动建表并播种
Remove-Item backend\campus.db
node backend\server.js

# 方式二：用导出的 SQL 快照重建（需 sqlite3 CLI）
sqlite3 backend\campus.db < 24001010212-leiluo.sql
```

`24001010212-leiluo.sql` 内容：`PRAGMA foreign_keys=OFF;` 开头 → 四张表 DDL → 按 `luo_user`、`luo_category`、`luo_goods`、`luo_favorite` 顺序的 INSERT → 结尾 `PRAGMA foreign_keys=ON;`。导入后行数为 5 / 6 / 14 / 4。

## 八、测试数据一览

| 表 | 条数 | 说明 |
| --- | --- | --- |
| 用户 | 5 | 1 管理员、3 普通买家/卖家、1 禁用账号 |
| 分类 | 6 | 与前台 6 个选项卡一一对应 |
| 商品 | 14 | 每类 2–3 件，含 3 件已成交用于验证状态过滤 |
| 收藏 | 4 | 集中在 `luoluo` 与 `chenxi`，用于个人中心"我的收藏"演示 |

演示账号：`luoluo / 123456`（雷洛）、`chenxi / 123456`、`admin / admin123`（管理员）、`wangyu`、`sunhao`（禁用）。
