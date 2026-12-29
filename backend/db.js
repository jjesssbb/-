/**
 * 校园拾光 · 二手闲置交易平台
 * 文件：backend/db.js  数据库连接、建表与种子数据
 * 作者：雷洛（Lei Luo）  学号：24001010212
 * 时间：2026-11-29
 * 说明：使用 Node.js 内置 node:sqlite，真实数据库文件 backend/campus.db
 */
'use strict';

const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const DB_FILE = path.join(__dirname, 'campus.db');
const db = new DatabaseSync(DB_FILE);

/* ---------- 密码加密：PBKDF2 + 随机盐（对应评分项“密码加密存储”） ---------- */
function luoHashPassword(plain, salt) {
  const useSalt = salt || crypto.randomBytes(12).toString('hex');
  const hash = crypto.pbkdf2Sync(plain, useSalt, 120000, 32, 'sha256').toString('hex');
  return { hash, salt: useSalt };
}

/* ---------- 建表 ---------- */
function luoCreateTables() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS luo_user (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      nickname TEXT NOT NULL,
      email TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      avatar TEXT DEFAULT '',
      role TEXT NOT NULL DEFAULT 'user',
      status INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS luo_category (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL,
      icon TEXT NOT NULL,
      sort INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS luo_goods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category_id INTEGER NOT NULL,
      price REAL NOT NULL,
      origin_price REAL DEFAULT 0,
      condition_level TEXT DEFAULT '九成新',
      cover TEXT NOT NULL,
      description TEXT DEFAULT '',
      seller_id INTEGER NOT NULL,
      campus TEXT DEFAULT '软件园校区',
      status TEXT NOT NULL DEFAULT 'on_sale',
      views INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (category_id) REFERENCES luo_category(id),
      FOREIGN KEY (seller_id) REFERENCES luo_user(id)
    );
    CREATE TABLE IF NOT EXISTS luo_favorite (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      goods_id INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (user_id, goods_id),
      FOREIGN KEY (user_id) REFERENCES luo_user(id),
      FOREIGN KEY (goods_id) REFERENCES luo_goods(id)
    );
  `);
}

/* ---------- 时间工具 ---------- */
function luoFmtLocal(d) {
  const p = function (n) { return String(n).padStart(2, '0'); };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' +
    p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}

function luoDayOffset(days, hour) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour || 9, 15, 0, 0);
  return luoFmtLocal(d);
}

/* ---------- 种子数据 ---------- */
function luoSeed() {
  const row = db.prepare('SELECT COUNT(*) AS n FROM luo_user').get();
  if (row.n > 0) return;

  const now = luoDayOffset(0, 9);

  const users = [
    ['admin', 'admin123', '运营小洛', 'admin@campus.com', '13900001111', 'admin', 1, luoDayOffset(40, 10)],
    ['luoluo', '123456', '雷洛', 'leiluo@campus.com', '13900002222', 'user', 1, luoDayOffset(30, 11)],
    ['chenxi', '123456', '陈曦', 'chenxi@campus.com', '13900003333', 'user', 1, luoDayOffset(25, 15)],
    ['wangyu', '123456', '王雨', 'wangyu@campus.com', '13900004444', 'user', 1, luoDayOffset(12, 16)],
    ['sunhao', '123456', '孙浩', 'sunhao@campus.com', '13900005555', 'user', 0, luoDayOffset(8, 9)]
  ];
  const insUser = db.prepare(
    'INSERT INTO luo_user (username,password_hash,salt,nickname,email,phone,avatar,role,status,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)'
  );
  users.forEach(function (u) {
    const pwd = luoHashPassword(u[1]);
    insUser.run(u[0], pwd.hash, pwd.salt, u[2], u[3], u[4], '', u[5], u[6], u[7]);
  });

  const cats = [
    ['数码电子', 'digital', 'ri-smartphone-line', 1, now],
    ['图书教材', 'books', 'ri-book-open-line', 2, now],
    ['生活家居', 'home', 'ri-home-4-line', 3, now],
    ['运动户外', 'sports', 'ri-basketball-line', 4, now],
    ['服饰鞋包', 'fashion', 'ri-t-shirt-line', 5, now],
    ['乐器文玩', 'music', 'ri-music-2-line', 6, now]
  ];
  const insCat = db.prepare('INSERT INTO luo_category (name,slug,icon,sort,created_at) VALUES (?,?,?,?,?)');
  cats.forEach(function (c) { insCat.run(c[0], c[1], c[2], c[3], c[4]); });

  const goods = [
    ['98键机械键盘 奶白灰配色', 1, 320, 499, '九成新', 'g01-keyboard.jpg', '自带三模连接，键帽无打油，手感清脆，附原装数据线与拔键器。宿舍自习、写代码都很舒服。', 2, '软件园校区', 'on_sale', 268, 2],
    ['考研数学教材+习题册 全套', 2, 68, 168, '八成新', 'g02-books.jpg', '包含高数、线代、概率论共四册，只有前两章有笔记，其余干净，适合下一届同学接手。', 2, '软件园校区', 'on_sale', 194, 1],
    ['16寸折叠自行车 深绿', 4, 480, 899, '九成新', 'g03-bike.jpg', '骑了一学期，链条已上油，折叠顺畅，可放进宿舍，附赠车锁。', 3, '博川校区', 'on_sale', 412, 6],
    ['加厚瑜伽垫 6mm 藕粉', 4, 45, 129, '九成新', 'g04-yogamat.jpg', '只在宿舍用过几次，无破损，附收纳绑带，擦干净了再出。', 4, '软件园校区', 'on_sale', 156, 0],
    ['护眼台灯 三档调光', 3, 79, 159, '九成新', 'g05-lamp.jpg', '宿舍熄灯后看书的救星，三档色温，无频闪，灯杆可调角度。', 3, '软件园校区', 'sold', 302, 12],
    ['真无线蓝牙耳机 白色', 1, 159, 399, '八成新', 'g06-earbuds.jpg', '续航正常，左右耳连接稳定，充电盒有轻微划痕，介意勿拍。', 2, '软件园校区', 'on_sale', 388, 3],
    ['厚帆布托特包 米白', 5, 39, 99, '九成新', 'g07-tote.jpg', '能装下14寸电脑和两本教材，内衬干净，无污渍。', 4, '软件园校区', 'on_sale', 127, 7],
    ['室内篮球 七号球', 4, 55, 129, '八成新', 'g08-basketball.jpg', '打了一学期，气足，表皮有正常磨损，适合日常约球。', 3, '博川校区', 'on_sale', 173, 8],
    ['民谣吉他 41寸 原木色', 6, 620, 1200, '九成新', 'g09-guitar.jpg', '大一买的，会弹几首就吃灰了，音准好，附琴包与变调夹。', 2, '软件园校区', 'reserved', 521, 6],
    ['27寸窄边框显示器', 1, 690, 1299, '九成新', 'g10-monitor.jpg', '2K分辨率，无坏点，写代码双屏很爽，附HDMI线，可当场验屏。', 3, '软件园校区', 'on_sale', 466, 3],
    ['保温杯 500ml 奶白', 3, 49, 119, '九成新', 'g11-bottle.jpg', '保温效果正常，杯口无茶渍，内胆已清洗消毒。', 4, '软件园校区', 'on_sale', 88, 0],
    ['宿舍迷你小冰箱', 3, 320, 699, '八成新', 'g12-fridge.jpg', '放饮料和水果刚好，制冷正常，无噪音，毕业清宿舍出。', 3, '博川校区', 'sold', 245, 15],
    ['低帮运动鞋 40码', 5, 130, 329, '八成新', 'g13-shoes.jpg', '穿了一学期，鞋底磨损轻微，已清洗，鞋盒还在。', 4, '软件园校区', 'on_sale', 141, 13],
    ['小电煮锅 1.2L', 3, 65, 149, '九成新', 'g14-pot.jpg', '宿舍煮面神器，不粘涂层完好，带玻璃盖，已彻底清洁。', 2, '软件园校区', 'on_sale', 203, 1]
  ];
  const insGoods = db.prepare(
    'INSERT INTO luo_goods (title,category_id,price,origin_price,condition_level,cover,description,seller_id,campus,status,views,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'
  );
  goods.forEach(function (g) {
    insGoods.run(
      g[0], g[1], g[2], g[3], g[4],
      'images/goods/' + g[5], g[6], g[7], g[8], g[9], g[10], luoDayOffset(g[11], 10 + (g[11] % 8))
    );
  });

  const insFav = db.prepare('INSERT OR IGNORE INTO luo_favorite (user_id,goods_id,created_at) VALUES (?,?,?)');
  insFav.run(2, 1, luoDayOffset(2, 20));
  insFav.run(2, 9, luoDayOffset(1, 21));
  insFav.run(2, 4, luoDayOffset(3, 19));
  insFav.run(3, 1, luoDayOffset(2, 22));
}

luoCreateTables();
luoSeed();

module.exports = { db, luoHashPassword, DB_FILE };


