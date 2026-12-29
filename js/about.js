/**
 * 校园拾光 · 二手闲置交易平台
 * 文件：js/about.js  关于页：FAQ 手风琴、站点数字
 * 作者：雷洛（Lei Luo）  学号：24001010212
 * 时间：2026-11-29
 */
(function () {
  'use strict';
  const L = window.Luo;
  const $ = L.$;

  function initFaq() {
    const box = $('#luo-faq');
    if (!box) return;
    box.addEventListener('click', function (e) {
      const q = e.target.closest('.faq-q');
      if (!q) return;
      const item = q.parentElement;
      const opened = item.classList.contains('is-open');
      L.$$('.faq-item', box).forEach(function (it) { it.classList.remove('is-open'); });
      if (!opened) item.classList.add('is-open');
    });
  }

  function loadStats() {
    L.api('/site/overview').then(function (json) {
      if (json.code !== 0) return;
      $('#luo-about-goods').textContent = json.data.goods;
      $('#luo-about-users').textContent = json.data.users;
      $('#luo-about-cats').textContent = json.data.categories;
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initFaq();
    loadStats();
  });
})();
