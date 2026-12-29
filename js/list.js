/**
 * 校园拾光 · 二手闲置交易平台
 * 文件：js/list.js  列表页：分类筛选、排序、分页、URL 状态同步
 * 作者：雷洛（Lei Luo）  学号：24001010212
 * 时间：2026-11-29
 */
(function () {
  'use strict';
  const L = window.Luo;
  const $ = L.$;

  const state = { cid: 0, sort: 'latest', page: 1, size: 8, total: 0 };

  function readQuery() {
    const q = new URLSearchParams(location.search);
    state.cid = Number(q.get('cid') || 0) || 0;
    state.sort = q.get('sort') || 'latest';
    state.page = Number(q.get('page') || 1) || 1;
  }

  function syncQuery() {
    const q = new URLSearchParams();
    if (state.cid > 0) q.set('cid', state.cid);
    if (state.sort !== 'latest') q.set('sort', state.sort);
    if (state.page > 1) q.set('page', state.page);
    const qs = q.toString();
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
  }

  function renderCats(cats, currentCid) {
    const box = $('#luo-cat-chips');
    let html = '<button type="button" class="chip' + (currentCid === 0 ? ' is-active' : '') + '" data-cid="0">全部</button>';
    cats.forEach(function (c) {
      html += '<button type="button" class="chip' + (currentCid === c.id ? ' is-active' : '') +
        '" data-cid="' + c.id + '">' + L.esc(c.name) + '</button>';
    });
    box.innerHTML = html;
  }

  function load() {
    const grid = $('#luo-list-grid');
    grid.innerHTML = L.skeletons(8);
    const q = '/goods/list?page=' + state.page + '&size=' + state.size + '&sort=' + state.sort +
      (state.cid > 0 ? '&cid=' + state.cid : '');
    L.api(q).then(function (json) {
      if (json.code !== 0) { grid.innerHTML = '<div class="empty" style="grid-column:1/-1">加载失败，请稍后重试</div>'; return; }
      state.total = json.data.total;
      $('#luo-total').textContent = state.total;
      const list = json.data.list;
      if (!list.length) {
        grid.innerHTML = '<div class="empty" style="grid-column:1/-1"><i class="ri-inbox-line"></i>这里还没有闲置，<a href="publish.html">发布第一件</a>吧</div>';
      } else {
        const favs = L.guestFavs();
        grid.innerHTML = list.map(function (g) {
          return L.card(g, L.isLogin() ? false : favs.indexOf(g.id) >= 0);
        }).join('');
        if (L.isLogin()) markFav();
      }
      L.pager($('#luo-pager'), state.total, state.page, state.size, function (p) {
        state.page = p; syncQuery(); load(); window.scrollTo({ top: 260, behavior: 'smooth' });
      });
      const crumb = $('#luo-crumb');
      if (crumb) {
        const chip = document.querySelector('.chip.is-active');
        crumb.textContent = state.cid === 0 ? '全部闲置' : (chip ? chip.textContent : '全部闲置');
      }
    });
  }

  function markFav() {
    L.favIds().then(function (ids) {
      L.$$('[data-fav]').forEach(function (btn) {
        if (ids.indexOf(Number(btn.getAttribute('data-fav'))) >= 0) {
          btn.classList.add('is-on');
          btn.innerHTML = '<i class="ri-heart-3-fill"></i>';
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    readQuery();
    load();
    L.bindFav(document);

    L.api('/category/list').then(function (json) {
      if (json.code !== 0) return;
      renderCats(json.data.list, state.cid);
      $('#luo-cat-chips').addEventListener('click', function (e) {
        const chip = e.target.closest('.chip');
        if (!chip) return;
        L.$$('.chip', $('#luo-cat-chips')).forEach(function (c) { c.classList.remove('is-active'); });
        chip.classList.add('is-active');
        state.cid = Number(chip.getAttribute('data-cid'));
        state.page = 1;
        syncQuery(); load();
      });
    });

    L.$$('.sorter button').forEach(function (btn) {
      if (btn.getAttribute('data-sort') === state.sort) {
        btn.classList.add('is-active');
      } else {
        btn.classList.remove('is-active');
      }
      btn.addEventListener('click', function () {
        L.$$('.sorter button').forEach(function (b) { b.classList.remove('is-active'); });
        btn.classList.add('is-active');
        state.sort = btn.getAttribute('data-sort');
        state.page = 1;
        syncQuery(); load();
      });
    });
  });
})();
