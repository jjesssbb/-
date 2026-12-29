/**
 * 校园拾光 · 二手闲置交易平台
 * 文件：backend/server.js  接口服务（Node 内置 http + node:sqlite，零第三方依赖）
 * 作者：雷洛（Lei Luo）  学号：24001010212
 * 时间：2026-11-29
 * 启动：node backend/server.js   （默认 http://localhost:3000）
 */
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { db, luoHashPassword } = require('./db');
const { luoCallLLM, luoRuleAnswer } = require('./ai');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT || 3000);
const SECRET = process.env.LUO_TOKEN_SECRET || 'leiluo-campus-market-24001010212';
const TOKEN_TTL = 24 * 60 * 60 * 1000;

/* ================= 通用工具 ================= */
function luoNow() {
  const d = new Date();
  const p = function (n) { return String(n).padStart(2, '0'); };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' +
    p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}

function luoOk(res, data) {
  luoJson(res, 200, { code: 0, message: 'ok', data: data === undefined ? null : data });
}

function luoFail(res, code, message) {
  const status = code === 401 ? 401 : code === 403 ? 403 : code === 404 ? 404 : 400;
  luoJson(res, status, { code: code, message: message, data: null });
}

function luoJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function luoReadBody(req) {
  return new Promise(function (resolve, reject) {
    let raw = '';
    req.on('data', function (chunk) {
      raw += chunk;
      if (raw.length > 2 * 1024 * 1024) { reject(new Error('body too large')); req.destroy(); }
    });
    req.on('end', function () {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (e) { reject(new Error('invalid json')); }
    });
    req.on('error', reject);
  });
}

/* ================= 令牌（签名 token，支持登录态保持与鉴权拦截） ================= */
function luoSign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return body + '.' + sig;
}

function luoVerify(token) {
  if (!token || token.indexOf('.') < 0) return null;
  const parts = token.split('.');
  const sig = crypto.createHmac('sha256', SECRET).update(parts[0]).digest('base64url');
  const got = parts[1] || '';
  if (got.length !== sig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(got))) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch (e) { return null; }
}

function luoTokenOf(req) {
  const header = req.headers['authorization'] || '';
  if (header.indexOf('Bearer ') === 0) return header.slice(7);
  return '';
}

function luoCurrentUser(req) {
  const payload = luoVerify(luoTokenOf(req));
  if (!payload) return null;
  const user = db.prepare(
    'SELECT id,username,nickname,email,phone,role,status,created_at FROM luo_user WHERE id = ?'
  ).get(payload.uid);
  if (!user || user.status !== 1) return null;
  return user;
}

/* ================= 数据查询 ================= */
const LUO_GOODS_SELECT = `
  SELECT g.id,g.title,g.category_id,g.price,g.origin_price,g.condition_level,g.cover,
         g.description,g.seller_id,g.campus,g.status,g.views,g.created_at,
         c.name AS category_name, c.slug AS category_slug, u.nickname AS seller_name
  FROM luo_goods g
  JOIN luo_category c ON c.id = g.category_id
  JOIN luo_user u ON u.id = g.seller_id
`;

function luoPager(url, defaultSize) {
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
  const size = Math.min(50, Math.max(1, parseInt(url.searchParams.get('size') || String(defaultSize || 8), 10) || 8));
  return { page: page, size: size, offset: (page - 1) * size };
}

function luoGoodsRows(where, params, order, offset, size) {
  const sql = LUO_GOODS_SELECT + (where ? ' WHERE ' + where : '') + ' ORDER BY ' + order + ' LIMIT ? OFFSET ?';
  const stmt = db.prepare(sql);
  return stmt.all.apply(stmt, params.concat([size, offset]));
}

function luoCount(table, where, params) {
  const sql = 'SELECT COUNT(*) AS n FROM ' + table + (where ? ' WHERE ' + where : '');
  const stmt = db.prepare(sql);
  const row = stmt.get.apply(stmt, params || []);
  return row ? row.n : 0;
}

/** 按关键词给 AI 规则引擎找货（每次最多 3 条） */
function luoSearchGoodsForAI(text, limit) {
  const kw = String(text).replace(/找|推荐|有没有|想买|想要|的|了|吗|呢|帮我|请问/g, ' ').trim();
  const terms = kw.split(/\s+/).filter(function (t) { return t.length >= 2; });
  const where = "g.status <> 'sold'";
  let rows = [];
  if (terms.length) {
    const conds = terms.map(function () { return '(g.title LIKE ? OR g.description LIKE ?)'; }).join(' OR ');
    const params = [];
    terms.forEach(function (t) { params.push('%' + t + '%', '%' + t + '%'); });
    rows = luoGoodsRows(where + ' AND (' + conds + ')', params, 'g.views DESC', 0, limit || 3);
  }
  if (!rows.length) rows = luoGoodsRows(where, [], 'g.views DESC', 0, limit || 3);
  return rows;
}

/** 估价时挑一件最可能指代的商品 */
function luoPickGoodsForAI(text) {
  const tokens = String(text).replace(/帮我|估价|估|值多少|多少钱|价格|这台|这个|这把|这部|值/g, ' ')
    .split(/\s+/).filter(function (t) { return t.length >= 2; });
  for (let i = 0; i < tokens.length; i++) {
    const rows = db.prepare(LUO_GOODS_SELECT + ' WHERE g.title LIKE ? LIMIT 1').all('%' + tokens[i] + '%');
    if (rows.length) return rows[0];
  }
  return null;
}

/* ================= 业务处理 ================= */
const luoRoutes = [];
function luoRoute(method, pattern, handler, opts) {
  luoRoutes.push({ method: method, pattern: pattern, handler: handler, opts: opts || {} });
}

/* --- 公共：分类 --- */
luoRoute('GET', '/api/category/list', function (ctx) {
  const rows = db.prepare(
    'SELECT c.id,c.name,c.slug,c.icon,c.sort,(SELECT COUNT(*) FROM luo_goods g WHERE g.category_id=c.id AND g.status<>\'sold\') AS goods_count FROM luo_category c ORDER BY c.sort ASC, c.id ASC'
  ).all();
  luoOk(ctx.res, { list: rows });
});

/* --- 公共：站点概览（首页数字条） --- */
luoRoute('GET', '/api/site/overview', function (ctx) {
  luoOk(ctx.res, {
    goods: luoCount('luo_goods', "status <> 'sold'", []),
    sold: luoCount('luo_goods', "status = 'sold'", []),
    users: luoCount('luo_user', 'status = 1', []),
    categories: luoCount('luo_category', '', []),
    favorites: luoCount('luo_favorite', '', [])
  });
});

/* --- 公共：商品列表（分页 + 分类筛选 + 排序） --- */
luoRoute('GET', '/api/goods/list', function (ctx) {
  const p = luoPager(ctx.url, 8);
  const cid = parseInt(ctx.url.searchParams.get('cid') || '0', 10);
  const sort = ctx.url.searchParams.get('sort') || 'latest';
  const where = ["g.status <> 'sold'"];
  const params = [];
  if (cid > 0) { where.push('g.category_id = ?'); params.push(cid); }
  const order = sort === 'price_asc' ? 'g.price ASC'
    : sort === 'price_desc' ? 'g.price DESC'
    : sort === 'hot' ? 'g.views DESC' : 'g.created_at DESC';
  const total = luoCount('luo_goods g', where.join(' AND '), params);
  const list = luoGoodsRows(where.join(' AND '), params, order, p.offset, p.size);
  luoOk(ctx.res, { total: total, page: p.page, size: p.size, list: list });
});

/* --- 公共：商品详情（URL 传参 id） --- */
luoRoute('GET', '/api/goods/detail', function (ctx) {
  const id = parseInt(ctx.url.searchParams.get('id') || '0', 10);
  if (!(id > 0)) return luoFail(ctx.res, 400, '缺少有效的商品 id');
  const row = db.prepare(LUO_GOODS_SELECT + ' WHERE g.id = ?').get(id);
  if (!row) return luoFail(ctx.res, 404, '商品不存在或已下架');
  db.prepare('UPDATE luo_goods SET views = views + 1 WHERE id = ?').run(id);

  const seller = db.prepare(
    'SELECT u.id,u.nickname,u.created_at,(SELECT COUNT(*) FROM luo_goods x WHERE x.seller_id=u.id AND x.status<>\'sold\') AS goods_count FROM luo_user u WHERE u.id = ?'
  ).get(row.seller_id);
  const related = luoGoodsRows('g.category_id = ? AND g.id <> ? AND g.status <> \'sold\'', [row.category_id, id], 'g.views DESC', 0, 4);
  const favoriteCount = luoCount('luo_favorite', 'goods_id = ?', [id]);

  luoOk(ctx.res, { goods: row, seller: seller, related: related, favoriteCount: favoriteCount });
});

/* --- 公共：搜索（关键词 + 分页） --- */
luoRoute('GET', '/api/goods/search', function (ctx) {
  const kw = (ctx.url.searchParams.get('kw') || '').trim();
  if (!kw) return luoFail(ctx.res, 400, '搜索关键词不能为空');
  const p = luoPager(ctx.url, 8);
  const where = "g.status <> 'sold' AND (g.title LIKE ? OR g.description LIKE ? OR c.name LIKE ?)";
  const params = ['%' + kw + '%', '%' + kw + '%', '%' + kw + '%'];
  const total = luoCount('luo_goods g JOIN luo_category c ON c.id=g.category_id', where, params);
  const list = luoGoodsRows(where, params, 'g.created_at DESC', p.offset, p.size);
  luoOk(ctx.res, { kw: kw, total: total, page: p.page, size: p.size, list: list });
});

/* --- 注册 --- */
luoRoute('POST', '/api/user/register', async function (ctx) {
  const body = await luoReadBody(ctx.req);
  const username = String(body.username || '').trim();
  const password = String(body.password || '');
  const nickname = String(body.nickname || '').trim() || username;
  const email = String(body.email || '').trim();
  const phone = String(body.phone || '').trim();

  if (!/^[a-zA-Z][a-zA-Z0-9_]{3,15}$/.test(username)) return luoFail(ctx.res, 400, '用户名需 4–16 位，字母开头，可含数字与下划线');
  if (!/^.{6,20}$/.test(password)) return luoFail(ctx.res, 400, '密码长度需 6–20 位');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return luoFail(ctx.res, 400, '邮箱格式不正确');
  if (phone && !/^1[3-9]\d{9}$/.test(phone)) return luoFail(ctx.res, 400, '手机号格式不正确');
  if (luoCount('luo_user', 'username = ?', [username])) return luoFail(ctx.res, 400, '该用户名已被注册');

  const pwd = luoHashPassword(password);
  const info = db.prepare(
    'INSERT INTO luo_user (username,password_hash,salt,nickname,email,phone,avatar,role,status,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)'
  ).run(username, pwd.hash, pwd.salt, nickname, email, phone, '', 'user', 1, luoNow());

  const uid = Number(info.lastInsertRowid);
  const token = luoSign({ uid: uid, role: 'user', exp: Date.now() + TOKEN_TTL });
  luoOk(ctx.res, { token: token, user: { id: uid, username: username, nickname: nickname, role: 'user' } });
});

/* --- 登录（前台与后台共用，后台校验 role） --- */
luoRoute('POST', '/api/user/login', async function (ctx) {
  const body = await luoReadBody(ctx.req);
  const username = String(body.username || '').trim();
  const password = String(body.password || '');
  if (!username || !password) return luoFail(ctx.res, 400, '请输入用户名与密码');

  const row = db.prepare('SELECT * FROM luo_user WHERE username = ?').get(username);
  if (!row) return luoFail(ctx.res, 400, '用户名或密码错误');
  const calc = luoHashPassword(password, row.salt).hash;
  if (!crypto.timingSafeEqual(Buffer.from(calc), Buffer.from(row.password_hash))) {
    return luoFail(ctx.res, 400, '用户名或密码错误');
  }
  if (row.status !== 1) return luoFail(ctx.res, 403, '该账号已被禁用，请联系管理员');

  const token = luoSign({ uid: row.id, role: row.role, exp: Date.now() + TOKEN_TTL });
  luoOk(ctx.res, {
    token: token,
    user: { id: row.id, username: row.username, nickname: row.nickname, role: row.role, email: row.email, phone: row.phone }
  });
});

/* --- 个人中心 --- */
luoRoute('GET', '/api/user/profile', function (ctx) {
  if (!ctx.user) return luoFail(ctx.res, 401, '未登录');
  const published = luoCount('luo_goods', 'seller_id = ?', [ctx.user.id]);
  const favorites = luoCount('luo_favorite', 'user_id = ?', [ctx.user.id]);
  luoOk(ctx.res, { user: ctx.user, published: published, favorites: favorites });
});

luoRoute('PUT', '/api/user/profile', async function (ctx) {
  if (!ctx.user) return luoFail(ctx.res, 401, '未登录');
  const body = await luoReadBody(ctx.req);
  const nickname = String(body.nickname || '').trim();
  const email = String(body.email || '').trim();
  const phone = String(body.phone || '').trim();
  if (!nickname) return luoFail(ctx.res, 400, '昵称不能为空');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return luoFail(ctx.res, 400, '邮箱格式不正确');
  if (phone && !/^1[3-9]\d{9}$/.test(phone)) return luoFail(ctx.res, 400, '手机号格式不正确');
  db.prepare('UPDATE luo_user SET nickname = ?, email = ?, phone = ? WHERE id = ?').run(nickname, email, phone, ctx.user.id);
  luoOk(ctx.res, { id: ctx.user.id, nickname: nickname, email: email, phone: phone });
});

/* --- 发布闲置 --- */
luoRoute('POST', '/api/goods', async function (ctx) {
  if (!ctx.user) return luoFail(ctx.res, 401, '请先登录再发布');
  const body = await luoReadBody(ctx.req);
  const title = String(body.title || '').trim();
  const cid = parseInt(body.categoryId || '0', 10);
  const price = Number(body.price);
  const originPrice = Number(body.originPrice || 0);
  const condition = String(body.conditionLevel || '九成新').trim();
  const cover = String(body.cover || '').trim();
  const desc = String(body.description || '').trim();
  const campus = String(body.campus || '软件园校区').trim();

  if (title.length < 4 || title.length > 40) return luoFail(ctx.res, 400, '标题需 4–40 个字');
  if (!(cid > 0) || !luoCount('luo_category', 'id = ?', [cid])) return luoFail(ctx.res, 400, '请选择有效分类');
  if (!(price > 0) || price > 100000) return luoFail(ctx.res, 400, '价格需为 0.01–100000 元');
  if (!cover.startsWith('images/goods/')) return luoFail(ctx.res, 400, '请选择一张本地实拍图');
  if (desc.length < 10) return luoFail(ctx.res, 400, '描述至少 10 个字，写清瑕疵与配件');

  const info = db.prepare(
    'INSERT INTO luo_goods (title,category_id,price,origin_price,condition_level,cover,description,seller_id,campus,status,views,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'
  ).run(title, cid, price, originPrice, condition, cover, desc, ctx.user.id, campus, 'on_sale', 0, luoNow());

  luoOk(ctx.res, { id: Number(info.lastInsertRowid) });
});

luoRoute('GET', '/api/goods/mine', function (ctx) {
  if (!ctx.user) return luoFail(ctx.res, 401, '未登录');
  const list = db.prepare(LUO_GOODS_SELECT + ' WHERE g.seller_id = ? ORDER BY g.created_at DESC').all(ctx.user.id);
  luoOk(ctx.res, { list: list });
});

luoRoute('POST', '/api/goods/status', async function (ctx) {
  if (!ctx.user) return luoFail(ctx.res, 401, '未登录');
  const body = await luoReadBody(ctx.req);
  const id = parseInt(body.id || '0', 10);
  const status = String(body.status || '');
  if (!['on_sale', 'reserved', 'sold'].includes(status)) return luoFail(ctx.res, 400, '状态不合法');
  const row = db.prepare('SELECT id,seller_id FROM luo_goods WHERE id = ?').get(id);
  if (!row) return luoFail(ctx.res, 404, '商品不存在');
  if (row.seller_id !== ctx.user.id && ctx.user.role !== 'admin') return luoFail(ctx.res, 403, '只能操作自己发布的商品');
  db.prepare('UPDATE luo_goods SET status = ? WHERE id = ?').run(status, id);
  luoOk(ctx.res, { id: id, status: status });
});

/* --- 收藏（本地存储 + 数据库双写） --- */
luoRoute('POST', '/api/favorite/toggle', async function (ctx) {
  if (!ctx.user) return luoFail(ctx.res, 401, '登录后才能收藏');
  const body = await luoReadBody(ctx.req);
  const gid = parseInt(body.goodsId || '0', 10);
  if (!(gid > 0)) return luoFail(ctx.res, 400, '缺少商品 id');
  if (!luoCount('luo_goods', 'id = ?', [gid])) return luoFail(ctx.res, 404, '商品不存在');

  const exist = db.prepare('SELECT id FROM luo_favorite WHERE user_id = ? AND goods_id = ?').get(ctx.user.id, gid);
  if (exist) {
    db.prepare('DELETE FROM luo_favorite WHERE id = ?').run(exist.id);
    return luoOk(ctx.res, { favorited: false, goodsId: gid });
  }
  db.prepare('INSERT INTO luo_favorite (user_id,goods_id,created_at) VALUES (?,?,?)').run(ctx.user.id, gid, luoNow());
  luoOk(ctx.res, { favorited: true, goodsId: gid });
});

luoRoute('GET', '/api/favorite/list', function (ctx) {
  if (!ctx.user) return luoFail(ctx.res, 401, '未登录');
  const list = db.prepare(LUO_GOODS_SELECT.replace('FROM luo_goods g', 'FROM luo_favorite f JOIN luo_goods g ON g.id = f.goods_id')
    + ' WHERE f.user_id = ? ORDER BY f.created_at DESC').all(ctx.user.id);
  luoOk(ctx.res, { list: list });
});

luoRoute('GET', '/api/favorite/ids', function (ctx) {
  if (!ctx.user) return luoOk(ctx.res, { list: [] });
  const rows = db.prepare('SELECT goods_id FROM luo_favorite WHERE user_id = ?').all(ctx.user.id);
  luoOk(ctx.res, { list: rows.map(function (r) { return r.goods_id; }) });
});

/* --- AI 导购助手 --- */
luoRoute('POST', '/api/ai/chat', async function (ctx) {
  const body = await luoReadBody(ctx.req);
  const question = String(body.question || '').trim();
  if (!question) return luoFail(ctx.res, 400, '问题不能为空');

  const helper = { searchGoods: luoSearchGoodsForAI, pickGoods: luoPickGoodsForAI };
  const contextGoods = luoSearchGoodsForAI(question, 3);
  const contextText = contextGoods.length
    ? contextGoods.map(function (g) { return g.title + ' ¥' + g.price + ' ' + g.condition_level + '（' + g.description.slice(0, 40) + '）'; }).join('；')
    : '';

  const llmAnswer = await luoCallLLM(question, contextText);
  if (llmAnswer) return luoOk(ctx.res, { answer: llmAnswer, source: 'llm' });
  luoOk(ctx.res, { answer: luoRuleAnswer(question, helper), source: 'rules' });
});

/* ================= 后台管理（统一鉴权：未登录 401，非管理员 403） ================= */
function luoAdmin(ctx) {
  if (!ctx.user) { luoFail(ctx.res, 401, '未登录或登录已失效'); return false; }
  if (ctx.user.role !== 'admin') { luoFail(ctx.res, 403, '无管理员权限'); return false; }
  return true;
}

luoRoute('GET', '/api/admin/stat/overview', function (ctx) {
  if (!luoAdmin(ctx)) return;
  const byCategory = db.prepare(
    'SELECT c.name AS name, COUNT(g.id) AS value FROM luo_category c LEFT JOIN luo_goods g ON g.category_id = c.id GROUP BY c.id ORDER BY c.sort'
  ).all();
  const byStatus = db.prepare('SELECT status AS name, COUNT(*) AS value FROM luo_goods GROUP BY status').all();
  const last7 = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const p2 = function (n) { return String(n).padStart(2, '0'); };
    const key = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
    last7.push({ date: key.slice(5), value: luoCount('luo_goods', 'substr(created_at,1,10) = ?', [key]) });
  }
  const priceTop = db.prepare('SELECT title AS name, price AS value FROM luo_goods ORDER BY views DESC LIMIT 5').all();
  luoOk(ctx.res, {
    goods: luoCount('luo_goods', '', []),
    users: luoCount('luo_user', '', []),
    categories: luoCount('luo_category', '', []),
    favorites: luoCount('luo_favorite', '', []),
    byCategory: byCategory,
    byStatus: byStatus,
    last7: last7,
    priceTop: priceTop
  });
});

/* 商品管理：列表（搜索 + 分页） */
luoRoute('GET', '/api/admin/goods/list', function (ctx) {
  if (!luoAdmin(ctx)) return;
  const p = luoPager(ctx.url, 10);
  const kw = (ctx.url.searchParams.get('kw') || '').trim();
  const cid = parseInt(ctx.url.searchParams.get('cid') || '0', 10);
  const status = ctx.url.searchParams.get('status') || '';
  const where = [];
  const params = [];
  if (kw) { where.push('(g.title LIKE ? OR g.description LIKE ?)'); params.push('%' + kw + '%', '%' + kw + '%'); }
  if (cid > 0) { where.push('g.category_id = ?'); params.push(cid); }
  if (status) { where.push('g.status = ?'); params.push(status); }
  const w = where.length ? where.join(' AND ') : '';
  const total = luoCount('luo_goods g', w, params);
  const list = luoGoodsRows(w, params, 'g.id DESC', p.offset, p.size);
  luoOk(ctx.res, { total: total, page: p.page, size: p.size, list: list });
});

luoRoute('POST', '/api/admin/goods', async function (ctx) {
  if (!luoAdmin(ctx)) return;
  const body = await luoReadBody(ctx.req);
  const title = String(body.title || '').trim();
  const cid = parseInt(body.categoryId || '0', 10);
  const price = Number(body.price);
  if (title.length < 4) return luoFail(ctx.res, 400, '标题至少 4 个字');
  if (!(cid > 0)) return luoFail(ctx.res, 400, '请选择分类');
  if (!(price > 0)) return luoFail(ctx.res, 400, '价格必须大于 0');
  const info = db.prepare(
    'INSERT INTO luo_goods (title,category_id,price,origin_price,condition_level,cover,description,seller_id,campus,status,views,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'
  ).run(
    title, cid, price, Number(body.originPrice || 0), String(body.conditionLevel || '九成新'),
    String(body.cover || 'images/goods/g01-keyboard.jpg'), String(body.description || ''),
    Number(body.sellerId || ctx.user.id), String(body.campus || '软件园校区'),
    String(body.status || 'on_sale'), 0, luoNow()
  );
  luoOk(ctx.res, { id: Number(info.lastInsertRowid) });
});

luoRoute('PUT', '/api/admin/goods/:id', async function (ctx) {
  if (!luoAdmin(ctx)) return;
  const id = parseInt(ctx.params.id, 10);
  const row = db.prepare('SELECT id FROM luo_goods WHERE id = ?').get(id);
  if (!row) return luoFail(ctx.res, 404, '商品不存在');
  const body = await luoReadBody(ctx.req);
  const title = String(body.title || '').trim();
  const cid = parseInt(body.categoryId || '0', 10);
  const price = Number(body.price);
  if (title.length < 4) return luoFail(ctx.res, 400, '标题至少 4 个字');
  if (!(cid > 0)) return luoFail(ctx.res, 400, '请选择分类');
  if (!(price > 0)) return luoFail(ctx.res, 400, '价格必须大于 0');
  db.prepare(
    'UPDATE luo_goods SET title=?,category_id=?,price=?,origin_price=?,condition_level=?,cover=?,description=?,campus=?,status=? WHERE id=?'
  ).run(
    title, cid, price, Number(body.originPrice || 0), String(body.conditionLevel || '九成新'),
    String(body.cover || ''), String(body.description || ''), String(body.campus || '软件园校区'),
    String(body.status || 'on_sale'), id
  );
  luoOk(ctx.res, { id: id });
});

luoRoute('DELETE', '/api/admin/goods/:id', function (ctx) {
  if (!luoAdmin(ctx)) return;
  const id = parseInt(ctx.params.id, 10);
  if (!luoCount('luo_goods', 'id = ?', [id])) return luoFail(ctx.res, 404, '商品不存在');
  db.prepare('DELETE FROM luo_favorite WHERE goods_id = ?').run(id);
  db.prepare('DELETE FROM luo_goods WHERE id = ?').run(id);
  luoOk(ctx.res, { id: id });
});

/* 分类管理 */
luoRoute('GET', '/api/admin/category/list', function (ctx) {
  if (!luoAdmin(ctx)) return;
  const p = luoPager(ctx.url, 10);
  const kw = (ctx.url.searchParams.get('kw') || '').trim();
  const where = kw ? 'c.name LIKE ? OR c.slug LIKE ?' : '';
  const params = kw ? ['%' + kw + '%', '%' + kw + '%'] : [];
  const total = luoCount('luo_category c', where, params);
  const stmt = db.prepare(
    'SELECT c.id,c.name,c.slug,c.icon,c.sort,c.created_at,(SELECT COUNT(*) FROM luo_goods g WHERE g.category_id=c.id) AS goods_count FROM luo_category c'
    + (where ? ' WHERE ' + where : '') + ' ORDER BY c.sort ASC LIMIT ? OFFSET ?'
  );
  const list = stmt.all.apply(stmt, params.concat([p.size, p.offset]));
  luoOk(ctx.res, { total: total, page: p.page, size: p.size, list: list });
});

luoRoute('POST', '/api/admin/category', async function (ctx) {
  if (!luoAdmin(ctx)) return;
  const body = await luoReadBody(ctx.req);
  const name = String(body.name || '').trim();
  const slug = String(body.slug || '').trim() || 'cat';
  const icon = String(body.icon || 'ri-price-tag-3-line').trim();
  const sort = parseInt(body.sort || '99', 10);
  if (!name) return luoFail(ctx.res, 400, '分类名称不能为空');
  if (luoCount('luo_category', 'name = ?', [name])) return luoFail(ctx.res, 400, '分类名称已存在');
  const info = db.prepare('INSERT INTO luo_category (name,slug,icon,sort,created_at) VALUES (?,?,?,?,?)')
    .run(name, slug, icon, sort, luoNow());
  luoOk(ctx.res, { id: Number(info.lastInsertRowid) });
});

luoRoute('PUT', '/api/admin/category/:id', async function (ctx) {
  if (!luoAdmin(ctx)) return;
  const id = parseInt(ctx.params.id, 10);
  if (!luoCount('luo_category', 'id = ?', [id])) return luoFail(ctx.res, 404, '分类不存在');
  const body = await luoReadBody(ctx.req);
  const name = String(body.name || '').trim();
  if (!name) return luoFail(ctx.res, 400, '分类名称不能为空');
  db.prepare('UPDATE luo_category SET name=?,slug=?,icon=?,sort=? WHERE id=?').run(
    name, String(body.slug || 'cat'), String(body.icon || 'ri-price-tag-3-line'), parseInt(body.sort || '99', 10), id
  );
  luoOk(ctx.res, { id: id });
});

luoRoute('DELETE', '/api/admin/category/:id', function (ctx) {
  if (!luoAdmin(ctx)) return;
  const id = parseInt(ctx.params.id, 10);
  if (luoCount('luo_goods', 'category_id = ?', [id])) return luoFail(ctx.res, 400, '该分类下还有商品，先移走再删除');
  db.prepare('DELETE FROM luo_category WHERE id = ?').run(id);
  luoOk(ctx.res, { id: id });
});

/* 用户管理 */
luoRoute('GET', '/api/admin/user/list', function (ctx) {
  if (!luoAdmin(ctx)) return;
  const p = luoPager(ctx.url, 10);
  const kw = (ctx.url.searchParams.get('kw') || '').trim();
  const where = kw ? 'u.username LIKE ? OR u.nickname LIKE ?' : '';
  const params = kw ? ['%' + kw + '%', '%' + kw + '%'] : [];
  const total = luoCount('luo_user u', where, params);
  const stmtU = db.prepare(
    'SELECT u.id,u.username,u.nickname,u.email,u.phone,u.role,u.status,u.created_at,(SELECT COUNT(*) FROM luo_goods g WHERE g.seller_id=u.id) AS goods_count FROM luo_user u'
    + (where ? ' WHERE ' + where : '') + ' ORDER BY u.id ASC LIMIT ? OFFSET ?'
  );
  const list = stmtU.all.apply(stmtU, params.concat([p.size, p.offset]));
  luoOk(ctx.res, { total: total, page: p.page, size: p.size, list: list });
});

luoRoute('POST', '/api/admin/user', async function (ctx) {
  if (!luoAdmin(ctx)) return;
  const body = await luoReadBody(ctx.req);
  const username = String(body.username || '').trim();
  const password = String(body.password || '123456');
  if (!/^[a-zA-Z][a-zA-Z0-9_]{3,15}$/.test(username)) return luoFail(ctx.res, 400, '用户名格式不正确');
  if (luoCount('luo_user', 'username = ?', [username])) return luoFail(ctx.res, 400, '用户名已存在');
  const pwd = luoHashPassword(password);
  const info = db.prepare(
    'INSERT INTO luo_user (username,password_hash,salt,nickname,email,phone,avatar,role,status,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)'
  ).run(username, pwd.hash, pwd.salt, String(body.nickname || username), String(body.email || ''),
    String(body.phone || ''), '', String(body.role || 'user'), Number(body.status === 0 ? 0 : 1), luoNow());
  luoOk(ctx.res, { id: Number(info.lastInsertRowid) });
});

luoRoute('PUT', '/api/admin/user/:id', async function (ctx) {
  if (!luoAdmin(ctx)) return;
  const id = parseInt(ctx.params.id, 10);
  if (!luoCount('luo_user', 'id = ?', [id])) return luoFail(ctx.res, 404, '用户不存在');
  const body = await luoReadBody(ctx.req);
  const nickname = String(body.nickname || '').trim();
  if (!nickname) return luoFail(ctx.res, 400, '昵称不能为空');
  db.prepare('UPDATE luo_user SET nickname=?,email=?,phone=?,role=?,status=? WHERE id=?').run(
    nickname, String(body.email || ''), String(body.phone || ''), String(body.role || 'user'),
    Number(body.status === 0 ? 0 : 1), id
  );
  if (body.password) {
    const pwd = luoHashPassword(String(body.password));
    db.prepare('UPDATE luo_user SET password_hash=?,salt=? WHERE id=?').run(pwd.hash, pwd.salt, id);
  }
  luoOk(ctx.res, { id: id });
});

luoRoute('DELETE', '/api/admin/user/:id', function (ctx) {
  if (!luoAdmin(ctx)) return;
  const id = parseInt(ctx.params.id, 10);
  if (id === ctx.user.id) return luoFail(ctx.res, 400, '不能删除当前登录的管理员账号');
  if (!luoCount('luo_user', 'id = ?', [id])) return luoFail(ctx.res, 404, '用户不存在');
  if (luoCount('luo_goods', 'seller_id = ?', [id])) return luoFail(ctx.res, 400, '该用户还有在售商品，先处理商品');
  db.prepare('DELETE FROM luo_favorite WHERE user_id = ?').run(id);
  db.prepare('DELETE FROM luo_user WHERE id = ?').run(id);
  luoOk(ctx.res, { id: id });
});

luoRoute('GET', '/api/admin/session', function (ctx) {
  if (!luoAdmin(ctx)) return;
  luoOk(ctx.res, { user: ctx.user });
});

/* ================= 路由匹配 ================= */
function luoMatch(method, pathname) {
  for (let i = 0; i < luoRoutes.length; i++) {
    const r = luoRoutes[i];
    if (r.method !== method) continue;
    const segs = r.pattern.split('/');
    const parts = pathname.split('/');
    if (segs.length !== parts.length) continue;
    const params = {};
    let hit = true;
    for (let j = 0; j < segs.length; j++) {
      if (segs[j].charAt(0) === ':') { params[segs[j].slice(1)] = decodeURIComponent(parts[j]); }
      else if (segs[j] !== parts[j]) { hit = false; break; }
    }
    if (hit) return { route: r, params: params };
  }
  return null;
}

/* ================= 静态资源 ================= */
const LUO_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.md': 'text/markdown; charset=utf-8',
  '.mp4': 'video/mp4'
};

function luoServeStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const abs = path.normalize(path.join(ROOT, rel));
  if (!abs.startsWith(ROOT)) { res.writeHead(403); return res.end('403'); }
  fs.stat(abs, function (err, st) {
    if (err || !st.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end('<h1>404</h1><p>页面走丢了，<a href="/index.html">回首页</a></p>');
    }
    const ext = path.extname(abs).toLowerCase();
    res.writeHead(200, {
      'Content-Type': LUO_MIME[ext] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=3600'
    });
    fs.createReadStream(abs).pipe(res);
  });
}

/* ================= 服务器 ================= */
const server = http.createServer(async function (req, res) {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const pathname = url.pathname;

  if (pathname.indexOf('/api/') === 0) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

    const hit = luoMatch(req.method, pathname);
    if (!hit) return luoFail(res, 404, '接口不存在：' + pathname);

    const ctx = { req: req, res: res, url: url, params: hit.params, user: luoCurrentUser(req) };
    try {
      await hit.route.handler(ctx, req);
    } catch (e) {
      if (!res.headersSent) luoFail(res, 500, '服务器异常：' + e.message);
      else res.end();
    }
    return;
  }

  if (req.method !== 'GET') { res.writeHead(405); return res.end('405'); }
  luoServeStatic(req, res, pathname);
});

server.listen(PORT, function () {
  console.log('[campus-market] 服务已启动 → http://localhost:' + PORT);
  console.log('[campus-market] 管理员 admin/admin123，普通用户 luoluo/123456');
});


