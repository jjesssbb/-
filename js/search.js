/**
 * 校园拾光 · 二手闲置交易平台
 * 文件：js/search.js  搜索页：关键词高亮、结果分页、本地搜索历史
 * 作者：雷洛（Lei Luo）  学号：24001010212
 * 时间：2026-11-29
 */
(function () {
  'use strict';
  const L = window.Luo;
  const $ = L.$;

  const state = { kw: '', page: 1, size: 8, total: 0 };

  function highlight(text, kw) {
    const safe = L.esc(text);
    if (!kw) return safe;
    const re = new RegExp(L.esc(kw).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
    return safe.replace(re, '<mark style="background:rgba(217,97,58,.18);color:inherit;padding:0 2px;border-radius:3px">$&</mark>');
  }

  function renderHistory() {
    const list = L.historyGet();
    const html = list.length
      ? list.map(function (k) { return '<button type="button" class="chip" data-kw="' + L.esc(k) + '">' + L.esc(k) + '</button>'; }).join('')
      : '<span class="filter-label">还没有搜索记录，试试「键盘」「显示器」</span>';
    const a = $('#luo-history');
    const b = $('#luo-history-inline');
    if (a) a.innerHTML = '';
    if (b) b.innerHTML = html;
    if (b) {
      b.addEventListener('click', function (e) {
        const chip = e.target.closest('[data-kw]');
        if (!chip) return;
        const kw = chip.getAttribute('data-kw');
        location.href = 'search.html?kw=' + encodeURIComponent(kw);
      });
    }
  }

  function load() {
    const grid = $('#luo-search-grid');
    grid.innerHTML = L.skeletons(8);
    L.api('/goods/search?kw=' + encodeURIComponent(state.kw) + '&page=' + state.page + '&size=' + state.size)
      .then(function (json) {
        if (json.code !== 0) {
          grid.innerHTML = '<div class="empty" style="grid-column:1/-1">' + L.esc(json.message) + '</div>';
          return;
        }
        state.total = json.data.total;
        $('#luo-search-total').textContent = state.total;
        const list = json.data.list;
        if (!list.length) {
          grid.innerHTML = '<div class="empty" style="grid-column:1/-1"><i class="ri-search-eye-line"></i>' +
            '没有找到“' + L.esc(state.kw) + '”相关的闲置<br><span style="font-size:13px">换个关键词，或者去<a href="publish.html">发布求购</a></span></div>';
          return;
        }
        const favs = L.guestFavs();
        grid.innerHTML = list.map(function (g) {
          return L.card(g, L.isLogin() ? false : favs.indexOf(g.id) >= 0);
        }).join('');
        // 关键词高亮（DOM 操作练习）
        L.$$('.goods-title', grid).forEach(function (el) {
          el.innerHTML = highlight(el.textContent, state.kw);
        });
        L.pager($('#luo-search-pager'), state.total, state.page, state.size, function (p) {
          state.page = p; load();
        });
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
  }

  document.addEventListener('DOMContentLoaded', function () {
    state.kw = (new URLSearchParams(location.search).get('kw') || '').trim();
    $('#luo-kw-text').textContent = state.kw || '（空）';
    const input = $('#luo-search-form input');
    if (input) input.value = state.kw;
    renderHistory();
    L.bindFav(document);
    if (!state.kw) {
      $('#luo-search-grid').innerHTML = '<div class="empty" style="grid-column:1/-1"><i class="ri-search-line"></i>请输入关键词后再搜索</div>';
      return;
    }
    L.historyPush(state.kw);
    renderHistory();
    load();
    $('#luo-clear-history').addEventListener('click', function () {
      localStorage.removeItem('luo_search_history');
      renderHistory();
      L.toast('搜索历史已清空');
    });
  });
})();
