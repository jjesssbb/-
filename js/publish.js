/**
 * 校园拾光 · 二手闲置交易平台
 * 文件：js/publish.js  发布闲置：图片选择、实时预览、表单校验、提交接口
 * 作者：雷洛（Lei Luo）  学号：24001010212
 * 时间：2026-11-29
 */
(function () {
  'use strict';
  const L = window.Luo;
  const $ = L.$;

  const PICKS = [
    'g01-keyboard.jpg', 'g02-books.jpg', 'g03-bike.jpg', 'g04-yogamat.jpg',
    'g05-lamp.jpg', 'g06-earbuds.jpg', 'g07-tote.jpg', 'g08-basketball.jpg',
    'g09-guitar.jpg', 'g10-monitor.jpg', 'g11-bottle.jpg', 'g12-fridge.jpg',
    'g13-shoes.jpg', 'g14-pot.jpg'
  ];

  const state = { cover: 'images/goods/g01-keyboard.jpg', categories: [] };

  function renderPicks() {
    const grid = $('#luo-pick-grid');
    grid.innerHTML = PICKS.map(function (name, i) {
      const src = 'images/goods/' + name;
      return '<button type="button" class="pick-item' + (i === 0 ? ' is-active' : '') +
        '" data-src="' + src + '" aria-label="选择图片"><img src="' + src + '" alt="素材 ' + (i + 1) + '"></button>';
    }).join('');
    grid.addEventListener('click', function (e) {
      const item = e.target.closest('.pick-item');
      if (!item) return;
      L.$$('.pick-item', grid).forEach(function (b) { b.classList.remove('is-active'); });
      item.classList.add('is-active');
      state.cover = item.getAttribute('data-src');
      $('#luo-preview-img').src = state.cover;
      err('cover', '');
    });
  }

  function err(name, msg) {
    const el = $('[data-err="' + name + '"]');
    const input = $('[name="' + name + '"]');
    if (el) { el.textContent = msg || ''; el.classList.toggle('is-show', !!msg); }
    if (input && input.parentElement) input.parentElement.classList.toggle('is-error', !!msg);
    return !msg;
  }

  function bindPreview() {
    const form = $('#luo-publish-form');
    form.title.addEventListener('input', function () {
      $('#luo-preview-title').textContent = this.value || '标题会显示在这里';
    });
    form.price.addEventListener('input', function () {
      $('#luo-preview-price').textContent = this.value || '0';
    });
    form.conditionLevel.addEventListener('change', function () {
      $('#luo-preview-cond').textContent = this.value;
    });
    form.categoryId.addEventListener('change', function () {
      const opt = this.options[this.selectedIndex];
      $('#luo-preview-cat').textContent = opt ? opt.textContent : '分类';
    });
    if (L.getUser()) {
      const avatars = L.$$('.goods-seller .avatar');
      if (avatars.length) avatars[0].textContent = (L.getUser().nickname || '你').slice(0, 1);
    }
  }

  function bindSubmit() {
    const form = $('#luo-publish-form');
    const tip = $('#luo-p-msg');

    function show(text, type) {
      tip.textContent = text;
      tip.className = 'form-msg ' + (type === 'ok' ? 'is-ok' : 'is-error');
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!L.isLogin()) {
        L.toast('请先登录再发布');
        setTimeout(function () { location.href = 'login.html?from=' + encodeURIComponent('/publish.html'); }, 900);
        return;
      }
      const title = form.title.value.trim();
      const price = Number(form.price.value);
      const origin = Number(form.originPrice.value || 0);
      const desc = form.description.value.trim();
      const cid = Number(form.categoryId.value);

      let ok = true;
      ok = err('title', title.length >= 4 && title.length <= 40 ? '' : '标题需 4–40 个字') && ok;
      ok = err('categoryId', cid > 0 ? '' : '请选择分类') && ok;
      ok = err('price', price > 0 ? '' : '请填写大于 0 的售价') && ok;
      ok = err('originPrice', origin && origin < price ? '新品价不应低于售价' : '') && ok;
      ok = err('description', desc.length >= 10 ? '' : '描述至少 10 个字') && ok;
      ok = err('cover', state.cover ? '' : '请选择一张实拍图') && ok;
      if (!ok) return;

      const btn = $('#luo-p-submit');
      btn.disabled = true;
      btn.innerHTML = '<i class="ri-loader-4-line"></i> 发布中…';

      L.api('/goods', {
        method: 'POST',
        needLogin: true,
        body: {
          title: title,
          categoryId: cid,
          price: price,
          originPrice: origin,
          conditionLevel: form.conditionLevel.value,
          cover: state.cover,
          description: desc,
          campus: form.campus.value
        }
      }).then(function (json) {
        btn.disabled = false;
        btn.innerHTML = '<i class="ri-send-plane-line"></i> 发布闲置';
        if (json.code !== 0) return show(json.message, 'error');
        show('发布成功，正在打开详情页…', 'ok');
        setTimeout(function () { location.href = 'detail.html?id=' + json.data.id; }, 900);
      }).catch(function () {
        btn.disabled = false;
        btn.innerHTML = '<i class="ri-send-plane-line"></i> 发布闲置';
        show('网络异常，请确认后端已启动', 'error');
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    renderPicks();
    bindPreview();
    bindSubmit();

    L.api('/category/list').then(function (json) {
      if (json.code !== 0) return;
      state.categories = json.data.list;
      $('#luo-p-cat').innerHTML = state.categories.map(function (c) {
        return '<option value="' + c.id + '">' + L.esc(c.name) + '</option>';
      }).join('');
      $('#luo-preview-cat').textContent = state.categories.length ? state.categories[0].name : '分类';
    });
  });
})();
