-- 校园拾光 · 二手闲置交易平台 数据库导出
-- 作者：雷洛（Lei Luo）  学号：24001010212  时间：2026-11-29
-- 引擎：SQLite 3（Node.js node:sqlite 内置驱动）
-- 使用：sqlite3 campus.db < 24001010212-leiluo.sql 即可完整重建结构 + 测试数据

PRAGMA foreign_keys = ON;

-- ---------- 表：luo_user ----------
DROP TABLE IF EXISTS luo_user;
CREATE TABLE luo_user (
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

-- ---------- 表：luo_category ----------
DROP TABLE IF EXISTS luo_category;
CREATE TABLE luo_category (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL,
      icon TEXT NOT NULL,
      sort INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

-- ---------- 表：luo_goods ----------
DROP TABLE IF EXISTS luo_goods;
CREATE TABLE luo_goods (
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

-- ---------- 表：luo_favorite ----------
DROP TABLE IF EXISTS luo_favorite;
CREATE TABLE luo_favorite (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      goods_id INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (user_id, goods_id),
      FOREIGN KEY (user_id) REFERENCES luo_user(id),
      FOREIGN KEY (goods_id) REFERENCES luo_goods(id)
    );

-- luo_user 测试数据（5 行）
INSERT INTO luo_user (id,username,password_hash,salt,nickname,email,phone,avatar,role,status,created_at) VALUES (1,'admin','b3cd5e64138c2c006eeddb5fa14e42bdacaa79748415f940625c8d4c97a3dca6','73ec7720ad30eb590f0024f3','运营小洛','admin@campus.com','13900001111','','admin',1,'2026-10-20 02:15:00');
INSERT INTO luo_user (id,username,password_hash,salt,nickname,email,phone,avatar,role,status,created_at) VALUES (2,'luoluo','9c00ce960da05f236a8b15660c066b18af5674cdcbf843dd5ba4ffb4eae43fbf','7622aa27434a69c1a7d9f026','雷洛','leiluo@campus.com','13900002222','','user',1,'2026-10-30 03:15:00');
INSERT INTO luo_user (id,username,password_hash,salt,nickname,email,phone,avatar,role,status,created_at) VALUES (3,'chenxi','ce9f0213bb51adf0eee3524a373221f8c8984dd498ff9f83b159d40faaa0e65d','5cbc473da451cd1d47a584d9','陈曦','chenxi@campus.com','13900003333','','user',1,'2026-11-04 07:15:00');
INSERT INTO luo_user (id,username,password_hash,salt,nickname,email,phone,avatar,role,status,created_at) VALUES (4,'wangyu','94c9e25df65859619783616fc8df94eb1f9fcb8a4d523174cfa57a2416a0a997','1640b88efddf6fc4a0d1e601','王雨','wangyu@campus.com','13900004444','','user',1,'2026-11-17 08:15:00');
INSERT INTO luo_user (id,username,password_hash,salt,nickname,email,phone,avatar,role,status,created_at) VALUES (5,'sunhao','dcf474e2aaf4899156ba420edd143db669c4f984dac5b593e0b1bffcae913c0b','3853d7043b3944b01b5acbe2','孙浩','sunhao@campus.com','13900005555','','user',0,'2026-11-21 01:15:00');

-- luo_category 测试数据（6 行）
INSERT INTO luo_category (id,name,slug,icon,sort,created_at) VALUES (1,'数码电子','digital','ri-smartphone-line',1,'2026-11-29 01:15:00');
INSERT INTO luo_category (id,name,slug,icon,sort,created_at) VALUES (2,'图书教材','books','ri-book-open-line',2,'2026-11-29 01:15:00');
INSERT INTO luo_category (id,name,slug,icon,sort,created_at) VALUES (3,'生活家居','home','ri-home-4-line',3,'2026-11-29 01:15:00');
INSERT INTO luo_category (id,name,slug,icon,sort,created_at) VALUES (4,'运动户外','sports','ri-basketball-line',4,'2026-11-29 01:15:00');
INSERT INTO luo_category (id,name,slug,icon,sort,created_at) VALUES (5,'服饰鞋包','fashion','ri-t-shirt-line',5,'2026-11-29 01:15:00');
INSERT INTO luo_category (id,name,slug,icon,sort,created_at) VALUES (6,'乐器文玩','music','ri-music-2-line',6,'2026-11-29 01:15:00');

-- luo_goods 测试数据（14 行）
INSERT INTO luo_goods (id,title,category_id,price,origin_price,condition_level,cover,description,seller_id,campus,status,views,created_at) VALUES (1,'98键机械键盘 奶白灰配色',1,320,499,'九成新','images/goods/g01-keyboard.jpg','自带三模连接，键帽无打油，手感清脆，附原装数据线与拔键器。宿舍自习、写代码都很舒服。',2,'软件园校区','on_sale',270,'2026-11-27 04:15:00');
INSERT INTO luo_goods (id,title,category_id,price,origin_price,condition_level,cover,description,seller_id,campus,status,views,created_at) VALUES (2,'考研数学教材+习题册 全套',2,68,168,'八成新','images/goods/g02-books.jpg','包含高数、线代、概率论共四册，只有前两章有笔记，其余干净，适合下一届同学接手。',2,'软件园校区','on_sale',194,'2026-11-25 06:15:00');
INSERT INTO luo_goods (id,title,category_id,price,origin_price,condition_level,cover,description,seller_id,campus,status,views,created_at) VALUES (3,'16寸折叠自行车 深绿',4,480,899,'九成新','images/goods/g03-bike.jpg','骑了一学期，链条已上油，折叠顺畅，可放进宿舍，附赠车锁。',3,'博川校区','on_sale',412,'2026-11-23 08:15:00');
INSERT INTO luo_goods (id,title,category_id,price,origin_price,condition_level,cover,description,seller_id,campus,status,views,created_at) VALUES (4,'加厚瑜伽垫 6mm 藕粉',4,45,129,'九成新','images/goods/g04-yogamat.jpg','只在宿舍用过几次，无破损，附收纳绑带，擦干净了再出。',4,'软件园校区','on_sale',156,'2026-11-20 03:15:00');
INSERT INTO luo_goods (id,title,category_id,price,origin_price,condition_level,cover,description,seller_id,campus,status,views,created_at) VALUES (5,'护眼台灯 三档调光',3,79,159,'九成新','images/goods/g05-lamp.jpg','宿舍熄灯后看书的救星，三档色温，无频闪，灯杆可调角度。',3,'软件园校区','sold',302,'2026-11-17 06:15:00');
INSERT INTO luo_goods (id,title,category_id,price,origin_price,condition_level,cover,description,seller_id,campus,status,views,created_at) VALUES (6,'真无线蓝牙耳机 白色',1,159,399,'八成新','images/goods/g06-earbuds.jpg','续航正常，左右耳连接稳定，充电盒有轻微划痕，介意勿拍。',2,'软件园校区','on_sale',388,'2026-11-26 05:15:00');
INSERT INTO luo_goods (id,title,category_id,price,origin_price,condition_level,cover,description,seller_id,campus,status,views,created_at) VALUES (7,'厚帆布托特包 米白',5,39,99,'九成新','images/goods/g07-tote.jpg','能装下14寸电脑和两本教材，内衬干净，无污渍。',4,'软件园校区','on_sale',127,'2026-11-22 09:15:00');
INSERT INTO luo_goods (id,title,category_id,price,origin_price,condition_level,cover,description,seller_id,campus,status,views,created_at) VALUES (8,'室内篮球 七号球',4,55,129,'八成新','images/goods/g08-basketball.jpg','打了一学期，气足，表皮有正常磨损，适合日常约球。',3,'博川校区','on_sale',173,'2026-11-21 02:15:00');
INSERT INTO luo_goods (id,title,category_id,price,origin_price,condition_level,cover,description,seller_id,campus,status,views,created_at) VALUES (9,'民谣吉他 41寸 原木色',6,620,1200,'九成新','images/goods/g09-guitar.jpg','大一买的，会弹几首就吃灰了，音准好，附琴包与变调夹。',2,'软件园校区','reserved',521,'2026-11-19 04:15:00');
INSERT INTO luo_goods (id,title,category_id,price,origin_price,condition_level,cover,description,seller_id,campus,status,views,created_at) VALUES (10,'27寸窄边框显示器',1,690,1299,'九成新','images/goods/g10-monitor.jpg','2K分辨率，无坏点，写代码双屏很爽，附HDMI线，可当场验屏。',3,'软件园校区','on_sale',466,'2026-11-24 07:15:00');
INSERT INTO luo_goods (id,title,category_id,price,origin_price,condition_level,cover,description,seller_id,campus,status,views,created_at) VALUES (11,'保温杯 500ml 奶白',3,49,119,'九成新','images/goods/g11-bottle.jpg','保温效果正常，杯口无茶渍，内胆已清洗消毒。',4,'软件园校区','on_sale',88,'2026-11-18 05:15:00');
INSERT INTO luo_goods (id,title,category_id,price,origin_price,condition_level,cover,description,seller_id,campus,status,views,created_at) VALUES (12,'宿舍迷你小冰箱',3,320,699,'八成新','images/goods/g12-fridge.jpg','放饮料和水果刚好，制冷正常，无噪音，毕业清宿舍出。',3,'博川校区','sold',245,'2026-11-14 09:15:00');
INSERT INTO luo_goods (id,title,category_id,price,origin_price,condition_level,cover,description,seller_id,campus,status,views,created_at) VALUES (13,'低帮运动鞋 40码',5,130,329,'八成新','images/goods/g13-shoes.jpg','穿了一学期，鞋底磨损轻微，已清洗，鞋盒还在。',4,'软件园校区','on_sale',141,'2026-11-16 07:15:00');
INSERT INTO luo_goods (id,title,category_id,price,origin_price,condition_level,cover,description,seller_id,campus,status,views,created_at) VALUES (14,'小电煮锅 1.2L',3,65,149,'九成新','images/goods/g14-pot.jpg','宿舍煮面神器，不粘涂层完好，带玻璃盖，已彻底清洁。',2,'软件园校区','on_sale',203,'2026-11-28 03:15:00');

-- luo_favorite 测试数据（4 行）
INSERT INTO luo_favorite (id,user_id,goods_id,created_at) VALUES (1,2,1,'2026-11-27 12:15:00');
INSERT INTO luo_favorite (id,user_id,goods_id,created_at) VALUES (2,2,9,'2026-11-28 13:15:00');
INSERT INTO luo_favorite (id,user_id,goods_id,created_at) VALUES (3,2,4,'2026-11-26 11:15:00');
INSERT INTO luo_favorite (id,user_id,goods_id,created_at) VALUES (4,3,1,'2026-11-27 14:15:00');

