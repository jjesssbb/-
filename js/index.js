/**
 * 校园拾光 · 二手闲置交易平台
 * 文件：js/index.js  首页脚本：Canvas 粒子、分类选项卡、热门列表、站点数字
 * 作者：雷洛（Lei Luo）  学号：24001010212
 * 时间：2026-11-29
 */
(function () {
  'use strict';
  const L = window.Luo;
  const $ = L.$;

  /* ---------- 1) Canvas 背景粒子（动画 1：canvas + requestAnimationFrame） ---------- */
  function initHeroCanvas() {
    const canvas = $('#luo-hero-canvas');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    let dpr = window.devicePixelRatio || 1;
    let w = 0, h = 0;
    let dots = [];

    function size() {
      const rect = canvas.getBoundingClientRect();
      w = rect.width; h = rect.height;
      dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(90, Math.floor(w / 16));
      dots = [];
      for (let i = 0; i < count; i++) {
        dots.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 1 + Math.random() * 2.2,
          vx: (Math.random() - 0.5) * 0.34,
          vy: (Math.random() - 0.5) * 0.34,
          a: 0.22 + Math.random() * 0.4
        });
      }
    }

    function frame() {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        d.x += d.vx; d.y += d.vy;
        if (d.x < -10) d.x = w + 10;
        if (d.x > w + 10) d.x = -10;
        if (d.y < -10) d.y = h + 10;
        if (d.y > h + 10) d.y = -10;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(217, 97, 58, ' + d.a + ')';
        ctx.fill();
      }
      // 邻近连线，形成流动的网
      for (let i = 0; i < dots.length; i++) {
        for (let j = i + 1; j < dots.length; j++) {
          const dx = dots[i].x - dots[j].x;
          const dy = dots[i].y - dots[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 110) {
            ctx.beginPath();
            ctx.moveTo(dots[i].x, dots[i].y);
            ctx.lineTo(dots[j].x, dots[j].y);
            ctx.strokeStyle = 'rgba(44, 75, 65, ' + (0.18 * (1 - dist / 110)) + ')';
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }
      }
      requestAnimationFrame(frame);
    }

    size();
    window.addEventListener('resize', size);
    requestAnimationFrame(frame);
  }

  /* ---------- 2) 站点数字 ---------- */
  function loadOverview() {
    L.api('/site/overview').then(function (json) {
      if (json.code !== 0) return;
      const d = json.data;
      const map = { '#luo-stat-goods': d.goods, '#luo-stat-users': d.users, '#luo-stat-sold': d.sold };
      Object.keys(map).forEach(function (sel) {
        const el = $(sel);
        if (!el) return;
        let n = 0;
        const target = map[sel];
        const timer = setInterval(function () {
          n += Math.max(1, Math.ceil(target / 28));
          if (n >= target) { n = target; clearInterval(timer); }
          el.textContent = n;
        }, 40);
      });
    });
  }

  /* ---------- 3) 分类选项卡（JS 效果 2：tab） ---------- */
  function loadTabs() {
    const tabs = $('#luo-cat-tabs');
    const grid = $('#luo-cat-grid');
    if (!tabs || !grid) return;

    L.api('/category/list').then(function (json) {
      if (json.code !== 0) return;
      const cats = json.data.list;
      let html = '<button class="cat-tab is-active" type="button" data-cid="0">全部 <span class="count">' +
        cats.reduce(function (s, c) { return s + c.goods_count; }, 0) + '</span></button>';
      cats.forEach(function (c) {
        html += '<button class="cat-tab" type="button" data-cid="' + c.id + '"><i class="' + L.esc(c.icon) + '"></i>' +
          L.esc(c.name) + ' <span class="count">' + c.goods_count + '</span></button>';
      });
      tabs.innerHTML = html;

      tabs.addEventListener('click', function (e) {
        const btn = e.target.closest('.cat-tab');
        if (!btn) return;
        L.$$('.cat-tab', tabs).forEach(function (b) { b.classList.remove('is-active'); });
        btn.classList.add('is-active');
        renderGrid(Number(btn.getAttribute('data-cid')));
      });
    });

    function renderGrid(cid) {
      grid.innerHTML = L.skeletons(8);
      const q = cid > 0 ? '&cid=' + cid : '';
      L.api('/goods/list?size=8&sort=latest' + q).then(function (json) {
        if (json.code !== 0) { grid.innerHTML = '<div class="empty">加载失败，请稍后再试</div>'; return; }
        const list = json.data.list;
        if (!list.length) { grid.innerHTML = '<div class="empty" style="grid-column:1/-1">这个分类还在等第一件闲置</div>'; return; }
        const favs = L.guestFavs();
        grid.innerHTML = list.map(function (g) {
          return L.card(g, L.isLogin() ? false : favs.indexOf(g.id) >= 0);
        }).join('');
      });
    }

    renderGrid(0);
  }

  /* ---------- 4) 热门列表 ---------- */
  function loadHot() {
    const grid = $('#luo-hot-grid');
    if (!grid) return;
    grid.innerHTML = L.skeletons(8);
    L.api('/goods/list?size=8&sort=hot').then(function (json) {
      if (json.code !== 0) { grid.innerHTML = '<div class="empty">加载失败</div>'; return; }
      const favs = L.guestFavs();
      grid.innerHTML = json.data.list.map(function (g) {
        return L.card(g, L.isLogin() ? false : favs.indexOf(g.id) >= 0);
      }).join('');
    });
  }

  /* ---------- 初始化 ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    initHeroCanvas();
    loadOverview();
    loadTabs();
    loadHot();
    L.carousel();
    L.bindFav(document);
    // 登录用户回填收藏状态
    if (L.isLogin()) {
      L.favIds().then(function (ids) {
        L.$$('[data-fav]').forEach(function (btn) {
          if (ids.indexOf(Number(btn.getAttribute('data-fav'))) >= 0) {
            btn.classList.add('is-on');
            btn.innerHTML = '<i class="ri-heart-3-fill"></i>';
          }
        });
      });
    }
  });
})();
