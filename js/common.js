/**
 * 校园拾光 · 二手闲置交易平台
 * 文件：js/common.js  公共脚本：请求封装、登录态、页头渲染、卡片模板、收藏、轮播、滚动监听、AI 助手
 * 作者：雷洛（Lei Luo）  学号：24001010212
 * 时间：2026-11-29
 */
(function () {
  'use strict';

  const TOKEN_KEY = 'luo_token';
  const USER_KEY = 'luo_user';
  const FAV_KEY = 'luo_fav_guest';
  const HIST_KEY = 'luo_search_history';

  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------- 登录态 ---------- */
  function luoGetToken() { return localStorage.getItem(TOKEN_KEY) || ''; }
  function luoGetUser() {
    try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch (e) { return null; }
  }
  function luoSetLogin(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }
  function luoLogout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    luoToast('已退出登录');
    setTimeout(function () { location.href = 'index.html'; }, 700);
  }
  function luoIsLogin() { return !!luoGetToken(); }

  /* ---------- 请求封装（统一处理 401 鉴权拦截） ---------- */
  function luoApi(path, options) {
    const opt = options || {};
    const headers = { 'Content-Type': 'application/json' };
    if (luoGetToken()) headers.Authorization = 'Bearer ' + luoGetToken();
    return fetch('/api' + path, {
      method: opt.method || 'GET',
      headers: headers,
      body: opt.body ? JSON.stringify(opt.body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return { code: res.status, message: '响应解析失败' }; });
    }).then(function (json) {
      if (json.code === 401) {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        if (opt.needLogin) {
          luoToast('登录已失效，正在跳转登录页');
          setTimeout(function () { location.href = 'login.html?from=' + encodeURIComponent(location.pathname + location.search); }, 900);
        }
      }
      return json;
    });
  }

  /* ---------- 小工具 ---------- */
  function luoEsc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function luoPrice(n) { return '¥' + Number(n).toLocaleString('zh-CN'); }
  function luoTimeAgo(t) {
    const d = new Date(String(t).replace(/-/g, '/'));
    const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return '刚刚';
    if (diff < 3600) return Math.floor(diff / 60) + ' 分钟前';
    if (diff < 86400) return Math.floor(diff / 3600) + ' 小时前';
    if (diff < 86400 * 30) return Math.floor(diff / 86400) + ' 天前';
    return String(t).slice(0, 10);
  }
  const LUO_STATUS = { on_sale: '在售', reserved: '已预订', sold: '已成交' };
  function luoStatusText(s) { return LUO_STATUS[s] || '在售'; }

  let toastTimer = null;
  function luoToast(msg) {
    let el = $('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-show'); }, 2200);
  }

  /* ---------- 页头用户区 ---------- */
  function luoRenderUserArea() {
    const box = $('#luo-user-area');
    if (!box) return;
    const user = luoGetUser();
    if (user) {
      box.innerHTML =
        '<a class="user-chip" href="profile.html"><span class="avatar">' + luoEsc((user.nickname || user.username).slice(0, 1)) + '</span>' +
        '<span>' + luoEsc(user.nickname || user.username) + '</span></a>' +
        (user.role === 'admin' ? '<a class="btn btn-sm btn-ghost" href="admin/index.html">后台</a>' : '') +
        '<button class="btn btn-sm btn-ghost" id="luo-logout" type="button">退出</button>';
      const btn = $('#luo-logout');
      if (btn) btn.addEventListener('click', luoLogout);
    } else {
      box.innerHTML = '<a class="btn btn-sm btn-ghost" href="login.html">登录</a>' +
        '<a class="btn btn-sm btn-primary" href="register.html">注册</a>';
    }
  }

  /* ---------- 商品卡片模板 ---------- */
  function luoGoodsCard(g, isFav) {
    const statusBadge = g.status && g.status !== 'on_sale'
      ? '<span class="badge status-' + g.status + '">' + luoStatusText(g.status) + '</span>' : '';
    const origin = g.origin_price ? '<span class="goods-origin">' + luoPrice(g.origin_price) + '</span>' : '';
    return '<article class="goods-card" data-id="' + g.id + '">' +
      '<div class="goods-cover">' +
        '<a href="detail.html?id=' + g.id + '"><img src="' + luoEsc(g.cover) + '" alt="' + luoEsc(g.title) + '"></a>' +
        '<div class="goods-badges"><span class="badge">' + luoEsc(g.condition_level) + '</span>' + statusBadge + '</div>' +
        '<button class="fav-btn' + (isFav ? ' is-on' : '') + '" type="button" data-fav="' + g.id + '" aria-label="收藏">' +
          '<i class="' + (isFav ? 'ri-heart-3-fill' : 'ri-heart-3-line') + '"></i></button>' +
      '</div>' +
      '<div class="goods-body">' +
        '<h3 class="goods-title"><a href="detail.html?id=' + g.id + '">' + luoEsc(g.title) + '</a></h3>' +
        '<div class="goods-meta"><span>' + luoEsc(g.category_name) + '</span><span class="dot"></span><span>' + luoTimeAgo(g.created_at) + '</span></div>' +
        '<div class="goods-foot">' +
          '<div><span class="goods-price"><small>¥</small>' + Number(g.price) + '</span> ' + origin + '</div>' +
          '<div class="goods-seller"><span class="avatar">' + luoEsc((g.seller_name || '同').slice(0, 1)) + '</span><span>' + luoEsc(g.seller_name) + '</span></div>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function luoSkeletonCards(n) {
    let html = '';
    for (let i = 0; i < n; i++) {
      html += '<div class="goods-card"><div class="skeleton" style="aspect-ratio:1/1"></div>' +
        '<div class="goods-body"><div class="skeleton" style="height:16px;width:80%"></div>' +
        '<div class="skeleton" style="height:12px;width:50%;margin-top:10px"></div>' +
        '<div class="skeleton" style="height:22px;width:36%;margin-top:16px"></div></div></div>';
    }
    return html;
  }

  /* ---------- 收藏（登录走接口，未登录走本地存储） ---------- */
  function luoGuestFavs() {
    try { return JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); } catch (e) { return []; }
  }
  function luoGuestFavSave(list) { localStorage.setItem(FAV_KEY, JSON.stringify(list)); }

  function luoFavIds() {
    return luoApi('/favorite/ids').then(function (json) {
      if (json.code === 0) return json.data.list;
      return luoGuestFavs();
    });
  }

  function luoBindFav(root) {
    const box = root || document;
    box.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-fav]');
      if (!btn) return;
      e.preventDefault();
      const id = Number(btn.getAttribute('data-fav'));
      if (!luoIsLogin()) {
        const list = luoGuestFavs();
        const idx = list.indexOf(id);
        if (idx >= 0) list.splice(idx, 1); else list.push(id);
        luoGuestFavSave(list);
        const on = list.indexOf(id) >= 0;
        btn.classList.toggle('is-on', on);
        btn.innerHTML = '<i class="' + (on ? 'ri-heart-3-fill' : 'ri-heart-3-line') + '"></i>';
        luoToast(on ? '已收藏到本机（登录后可同步）' : '已取消收藏');
        return;
      }
      luoApi('/favorite/toggle', { method: 'POST', body: { goodsId: id } }).then(function (json) {
        if (json.code !== 0) return luoToast(json.message);
        const on = json.data.favorited;
        btn.classList.toggle('is-on', on);
        btn.innerHTML = '<i class="' + (on ? 'ri-heart-3-fill' : 'ri-heart-3-line') + '"></i>';
        luoToast(on ? '已加入收藏' : '已取消收藏');
        document.dispatchEvent(new CustomEvent('luo:fav-change', { detail: { id: id, on: on } }));
      });
    });
  }

  /* ---------- 分页 ---------- */
  function luoRenderPager(el, total, page, size, onChange) {
    if (!el) return;
    const pages = Math.max(1, Math.ceil(total / size));
    let html = '<button type="button" data-page="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + '>上一页</button>';
    for (let i = 1; i <= pages; i++) {
      if (pages > 7 && Math.abs(i - page) > 2 && i !== 1 && i !== pages) {
        if (i === 2 || i === pages - 1) html += '<span class="total">…</span>';
        continue;
      }
      html += '<button type="button" data-page="' + i + '"' + (i === page ? ' class="is-active"' : '') + '>' + i + '</button>';
    }
    html += '<button type="button" data-page="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + '>下一页</button>';
    html += '<span class="total">共 ' + total + ' 件 · ' + pages + ' 页</span>';
    el.innerHTML = html;
    $$('button[data-page]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        const p = Number(b.getAttribute('data-page'));
        if (p < 1 || p > pages || p === page) return;
        if (onChange) onChange(p);
      });
    });
  }

  /* ---------- 轮播图 ---------- */
  function luoInitCarousel(root) {
    const box = root || $('#luo-carousel');
    if (!box) return;
    const track = $('.carousel-track', box);
    const slides = $$('.carousel-slide', box);
    const dots = $$('.carousel-dot', box);
    if (!track || slides.length < 2) return;
    let idx = 0, timer = null;

    function go(n) {
      idx = (n + slides.length) % slides.length;
      track.style.transform = 'translateX(' + (-100 * idx) + '%)';
      dots.forEach(function (d, i) { d.classList.toggle('is-active', i === idx); });
    }
    function play() { stop(); timer = setInterval(function () { go(idx + 1); }, 4200); }
    function stop() { if (timer) clearInterval(timer); timer = null; }

    const prev = $('.carousel-nav.prev', box);
    const next = $('.carousel-nav.next', box);
    if (prev) prev.addEventListener('click', function () { go(idx - 1); play(); });
    if (next) next.addEventListener('click', function () { go(idx + 1); play(); });
    dots.forEach(function (d, i) { d.addEventListener('click', function () { go(i); play(); }); });
    box.addEventListener('mouseenter', stop);
    box.addEventListener('mouseleave', play);
    go(0); play();
  }

  /* ---------- 滚动监听：吸顶 + 回到顶部 + 进场动画 ---------- */
  function luoInitScroll() {
    const header = $('.site-header');
    const top = $('.to-top');
    function onScroll() {
      const y = window.scrollY || document.documentElement.scrollTop;
      if (header) header.classList.toggle('is-stuck', y > 8);
      if (top) top.classList.toggle('is-show', y > 420);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    if (top) top.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
        });
      }, { threshold: 0.12 });
      $$('.reveal').forEach(function (el) { io.observe(el); });
    } else {
      $$('.reveal').forEach(function (el) { el.classList.add('is-in'); });
    }
  }

  /* ---------- 搜索历史（本地存储） ---------- */
  function luoHistoryGet() {
    try { return JSON.parse(localStorage.getItem(HIST_KEY) || '[]'); } catch (e) { return []; }
  }
  function luoHistoryPush(kw) {
    if (!kw) return;
    let list = luoHistoryGet().filter(function (x) { return x !== kw; });
    list.unshift(kw);
    list = list.slice(0, 8);
    localStorage.setItem(HIST_KEY, JSON.stringify(list));
  }

  /* ---------- 搜索框 ---------- */
  function luoInitSearchBox() {
    const form = $('#luo-search-form');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const kw = ($('input', form).value || '').trim();
      if (!kw) return luoToast('请输入搜索关键词');
      luoHistoryPush(kw);
      location.href = 'search.html?kw=' + encodeURIComponent(kw);
    });
  }

  /* ---------- AI 助手抽屉 ---------- */
  function luoInitAI() {
    if ($('#luo-ai-fab')) return;
    const fab = document.createElement('button');
    fab.id = 'luo-ai-fab';
    fab.className = 'ai-fab';
    fab.type = 'button';
    fab.innerHTML = '<i class="ri-sparkling-2-line"></i> AI 导购';
    document.body.appendChild(fab);

    const drawer = document.createElement('div');
    drawer.className = 'ai-drawer';
    drawer.innerHTML =
      '<div class="ai-drawer-head"><i class="ri-robot-2-line"></i><div><b>拾光 AI 导购</b><br><small>懂校园二手的助手</small></div>' +
      '<button type="button" class="ai-close" aria-label="关闭"><i class="ri-close-line"></i></button></div>' +
      '<div class="ai-log"><div class="ai-msg bot">你好，我可以帮你找闲置、估价格、讲交易流程。</div></div>' +
      '<form class="ai-input"><input type="text" placeholder="例如：帮我估一下显示器值多少" maxlength="120"><button class="btn btn-sm btn-pine" type="submit">发送</button></form>';
    document.body.appendChild(drawer);

    const log = $('.ai-log', drawer);
    const input = $('input', drawer);

    function push(text, who) {
      const div = document.createElement('div');
      div.className = 'ai-msg ' + who;
      div.textContent = text;
      log.appendChild(div);
      log.scrollTop = log.scrollHeight;
      return div;
    }

    fab.addEventListener('click', function () { drawer.classList.toggle('is-open'); if (drawer.classList.contains('is-open')) input.focus(); });
    $('.ai-close', drawer).addEventListener('click', function () { drawer.classList.remove('is-open'); });
    $('.ai-input', drawer).addEventListener('submit', function (e) {
      e.preventDefault();
      const q = input.value.trim();
      if (!q) return;
      push(q, 'user');
      input.value = '';
      const loading = push('思考中…', 'bot');
      luoApi('/ai/chat', { method: 'POST', body: { question: q } }).then(function (json) {
        loading.textContent = json.code === 0 ? json.data.answer : '抱歉，助手暂时不可用：' + json.message;
      });
    });
  }

  /* ---------- 页面初始化 ---------- */
  function luoInitPage() {
    luoRenderUserArea();
    luoInitScroll();
    luoInitSearchBox();
    luoInitAI();
    if (!$('.to-top')) {
      const btn = document.createElement('button');
      btn.className = 'to-top';
      btn.type = 'button';
      btn.innerHTML = '<i class="ri-arrow-up-line"></i>';
      document.body.appendChild(btn);
      btn.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
      window.addEventListener('scroll', function () {
        btn.classList.toggle('is-show', (window.scrollY || 0) > 420);
      }, { passive: true });
    }
  }

  document.addEventListener('DOMContentLoaded', luoInitPage);

  window.Luo = {
    $: $, $$: $$, api: luoApi, esc: luoEsc, price: luoPrice, timeAgo: luoTimeAgo,
    statusText: luoStatusText, toast: luoToast, card: luoGoodsCard, skeletons: luoSkeletonCards,
    favIds: luoFavIds, bindFav: luoBindFav, pager: luoRenderPager, carousel: luoInitCarousel,
    historyGet: luoHistoryGet, historyPush: luoHistoryPush,
    isLogin: luoIsLogin, getUser: luoGetUser, setLogin: luoSetLogin, logout: luoLogout,
    guestFavs: luoGuestFavs
  };
})();
