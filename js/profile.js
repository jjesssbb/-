/**
 * 校园拾光 · 二手闲置交易平台
 * 文件：js/profile.js  个人中心：鉴权拦截、收藏、我发布的、资料修改、选项卡
 * 作者：雷洛（Lei Luo）  学号：24001010212
 * 时间：2026-11-29
 */
(function () {
  'use strict';
  const L = window.Luo;
  const $ = L.$;

  function guard() {
    if (!L.isLogin()) {
      location.href = 'login.html?from=' + encodeURIComponent('/profile.html');
      return false;
    }
    return true;
  }

  function renderHead(json) {
    const u = json.data.user;
    $('#luo-nickname').textContent = u.nickname;
    $('#luo-avatar').textContent = (u.nickname || u.username).slice(0, 1);
    $('#luo-userline').textContent = '@' + u.username + (u.email ? ' · ' + u.email : '') + ' · ' + String(u.created_at).slice(0, 10) + ' 加入';
    $('#luo-num-fav').textContent = json.data.favorites;
    $('#luo-num-pub').textContent = json.data.published;
    $('#luo-num-reg').textContent = String(u.created_at).slice(5, 10);
    $('#luo-set-nickname').value = u.nickname;
    $('#luo-set-email').value = u.email || '';
    $('#luo-set-phone').value = u.phone || '';
  }

  function ownRow(g, mode) {
    return '<div class="own-row" data-gid="' + g.id + '">' +
      '<a href="detail.html?id=' + g.id + '"><img src="' + L.esc(g.cover) + '" alt="' + L.esc(g.title) + '"></a>' +
      '<div class="grow">' +
        '<h3><a href="detail.html?id=' + g.id + '">' + L.esc(g.title) + '</a></h3>' +
        '<div class="meta"><span>' + L.price(g.price) + '</span><span>' + L.esc(g.condition_level) + '</span><span>' + L.esc(g.category_name) + '</span><span>' + L.statusText(g.status) + '</span></div>' +
      '</div>' +
      (mode === 'fav'
        ? '<button class="btn btn-sm btn-ghost" type="button" data-unfav="' + g.id + '"><i class="ri-heart-3-fill"></i> 取消收藏</button>'
        : '<div style="display:flex;gap:8px">' +
          '<button class="btn btn-sm btn-ghost" type="button" data-sold="' + g.id + '">' + (g.status === 'sold' ? '重新上架' : '标记已售') + '</button>' +
          '<a class="btn btn-sm btn-primary" href="detail.html?id=' + g.id + '">详情</a></div>') +
    '</div>';
  }

  function loadFav() {
    const box = $('#luo-fav-list');
    box.innerHTML = '<div class="skeleton" style="height:110px"></div>';
    L.api('/favorite/list', { needLogin: true }).then(function (json) {
      if (json.code !== 0) { box.innerHTML = '<div class="empty">' + L.esc(json.message) + '</div>'; return; }
      const list = json.data.list;
      box.innerHTML = list.length
        ? list.map(function (g) { return ownRow(g, 'fav'); }).join('')
        : '<div class="empty"><i class="ri-heart-3-line"></i>还没有收藏，去<a href="list.html">逛逛</a>吧</div>';
    });
  }

  function loadPub() {
    const box = $('#luo-pub-list');
    box.innerHTML = '<div class="skeleton" style="height:110px"></div>';
    L.api('/goods/mine', { needLogin: true }).then(function (json) {
      if (json.code !== 0) { box.innerHTML = '<div class="empty">' + L.esc(json.message) + '</div>'; return; }
      const list = json.data.list;
      box.innerHTML = list.length
        ? list.map(function (g) { return ownRow(g, 'pub'); }).join('')
        : '<div class="empty"><i class="ri-inbox-archive-line"></i>还没有发布过闲置，<a href="publish.html">发布第一件</a></div>';
    });
  }

  function bindTabs() {
    $('#luo-tabs').addEventListener('click', function (e) {
      const btn = e.target.closest('.tab-btn');
      if (!btn) return;
      L.$$('.tab-btn').forEach(function (b) { b.classList.remove('is-active'); });
      btn.classList.add('is-active');
      const key = btn.getAttribute('data-tab');
      L.$$('.tab-panel').forEach(function (p) {
        p.classList.toggle('is-active', p.getAttribute('data-panel') === key);
      });
    });
  }

  function bindListActions() {
    document.addEventListener('click', function (e) {
      const unfav = e.target.closest('[data-unfav]');
      if (unfav) {
        const id = Number(unfav.getAttribute('data-unfav'));
        L.api('/favorite/toggle', { method: 'POST', body: { goodsId: id }, needLogin: true }).then(function (json) {
          if (json.code !== 0) return L.toast(json.message);
          L.toast('已取消收藏');
          loadFav();
          refreshCounts();
        });
        return;
      }
      const sold = e.target.closest('[data-sold]');
      if (sold) {
        const id = Number(sold.getAttribute('data-sold'));
        const isSold = sold.textContent.indexOf('重新上架') >= 0;
        L.api('/goods/status', { method: 'POST', body: { id: id, status: isSold ? 'on_sale' : 'sold' }, needLogin: true })
          .then(function (json) {
            if (json.code !== 0) return L.toast(json.message);
            L.toast(isSold ? '已重新上架' : '已标记为成交');
            loadPub();
          });
      }
    });
  }

  function refreshCounts() {
    L.api('/user/profile', { needLogin: true }).then(function (json) {
      if (json.code === 0) renderHead(json);
    });
  }

  function bindSetting() {
    const form = $('#luo-setting-form');
    const RULE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const RULE_PHONE = /^1[3-9]\d{9}$/;

    function err(name, msg) {
      const el = $('[data-err="' + name + '"]', form);
      const wrap = $('[name="' + name + '"]', form);
      if (el) { el.textContent = msg || ''; el.classList.toggle('is-show', !!msg); }
      if (wrap) wrap.parentElement.classList.toggle('is-error', !!msg);
      return !msg;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const nick = form.nickname.value.trim();
      const email = form.email.value.trim();
      const phone = form.phone.value.trim();
      const tip = $('#luo-set-msg');
      let ok = true;
      ok = err('nickname', nick ? '' : '昵称不能为空') && ok;
      ok = err('email', email && !RULE_EMAIL.test(email) ? '邮箱格式不正确' : '') && ok;
      ok = err('phone', phone && !RULE_PHONE.test(phone) ? '手机号格式不正确' : '') && ok;
      if (!ok) return;

      const btn = $('#luo-set-submit');
      btn.disabled = true;
      L.api('/user/profile', { method: 'PUT', body: { nickname: nick, email: email, phone: phone }, needLogin: true })
        .then(function (json) {
          btn.disabled = false;
          if (json.code !== 0) { tip.textContent = json.message; tip.className = 'form-msg is-error'; return; }
          const user = L.getUser();
          user.nickname = nick;
          L.setLogin(localStorage.getItem('luo_token'), user);
          location.reload();
        });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!guard()) return;
    bindTabs();
    bindListActions();
    bindSetting();

    L.api('/user/profile', { needLogin: true }).then(function (json) {
      if (json.code === 0) renderHead(json);
    });
    loadFav();
    loadPub();
  });
})();
