/**
 * 校园拾光 · 二手闲置交易平台
 * 文件：js/detail.js  详情页：URL 传参取 id、渲染详情、画廊切换、收藏、AI 估价
 * 作者：雷洛（Lei Luo）  学号：24001010212
 * 时间：2026-11-29
 */
(function () {
  'use strict';
  const L = window.Luo;
  const $ = L.$;

  const state = { goods: null, favorited: false };

  /** 从 URL 取 id：detail.html?id=3 */
  function getId() {
    const params = new URLSearchParams(location.search);
    return Number(params.get('id') || 0);
  }

  function render(json) {
    const g = json.data.goods;
    state.goods = g;

    $('#luo-title').textContent = g.title;
    $('#luo-price').innerHTML = '<small>¥</small>' + Number(g.price).toLocaleString('zh-CN');
    $('#luo-origin').textContent = g.origin_price ? '新品价 ¥' + Number(g.origin_price).toLocaleString('zh-CN') : '';
    $('#luo-status').textContent = L.statusText(g.status);
    $('#luo-condition').textContent = g.condition_level;
    $('#luo-cat').textContent = g.category_name;
    $('#luo-campus').textContent = g.campus;
    $('#luo-views').textContent = g.views + ' 次';
    $('#luo-time').textContent = g.created_at;
    $('#luo-favcount').textContent = json.data.favoriteCount + ' 人';
    $('#luo-desc').textContent = g.description;
    $('#luo-crumb-cat').textContent = g.category_name;
    $('#luo-crumb-title').textContent = g.title;
    $('#luo-related-more').setAttribute('href', 'list.html?cid=' + g.category_id);

    const discount = g.origin_price ? Math.round((1 - g.price / g.origin_price) * 100) : 0;
    $('#luo-tags').innerHTML =
      '<span class="tag">' + L.esc(g.category_name) + '</span>' +
      '<span class="tag">' + L.esc(g.condition_level) + '</span>' +
      '<span class="tag">' + L.esc(g.campus) + '</span>' +
      (discount > 0 ? '<span class="tag good">比新品省 ' + discount + '%</span>' : '') +
      '<span class="tag">浏览量 ' + g.views + '</span>';

    const seller = json.data.seller;
    $('#luo-seller').innerHTML =
      '<span class="avatar">' + L.esc((seller.nickname || '同').slice(0, 1)) + '</span>' +
      '<div><b>' + L.esc(seller.nickname) + '</b><span>在售 ' + seller.goods_count + ' 件 · ' + String(seller.created_at).slice(0, 10) + ' 加入</span></div>' +
      '<a class="btn btn-sm btn-ghost" href="list.html">看看 TA 的闲置</a>';

    // 主图 + 细节图（同一张实拍图的不同取景，保证图片全部本地）
    const img = $('#luo-main-img');
    img.src = g.cover;
    img.alt = g.title;
    $('#luo-thumbs').innerHTML =
      '<button type="button" class="is-active" data-pos="50% 50%"><img src="' + g.cover + '" alt="整体"></button>' +
      '<button type="button" data-pos="30% 35%"><img src="' + g.cover + '" alt="细节一" style="object-position:30% 35%"></button>' +
      '<button type="button" data-pos="70% 65%"><img src="' + g.cover + '" alt="细节二" style="object-position:70% 65%"></button>';

    const related = json.data.related || [];
    $('#luo-related').innerHTML = related.length
      ? related.map(function (r) { return L.card(r, false); }).join('')
      : '<div class="empty" style="grid-column:1/-1">同类暂时没有其他闲置</div>';

    $('#luo-fav-btn').innerHTML = '<i class="ri-heart-3-line"></i> 收藏';

    L.api('/favorite/ids').then(function (res) {
      const ids = res.code === 0 ? res.data.list : L.guestFavs();
      state.favorited = ids.indexOf(g.id) >= 0;
      setFavUI(state.favorited);
    });
  }

  function setFavUI(on) {
    const btn = $('#luo-fav-btn');
    btn.classList.toggle('btn-primary', !on);
    btn.classList.toggle('btn-ghost', on);
    btn.innerHTML = '<i class="' + (on ? 'ri-heart-3-fill' : 'ri-heart-3-line') + '"></i> ' + (on ? '已收藏' : '收藏');
  }

  function bindActions() {
    // 画廊切换（transition 动效）
    $('#luo-thumbs').addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-pos]');
      if (!btn) return;
      L.$$('#luo-thumbs button').forEach(function (b) { b.classList.remove('is-active'); });
      btn.classList.add('is-active');
      const img = $('#luo-main-img');
      img.style.objectPosition = btn.getAttribute('data-pos');
      img.style.transition = 'object-position .45s ease';
    });

    // 收藏
    $('#luo-fav-btn').addEventListener('click', function () {
      const g = state.goods;
      if (!g) return;
      if (!L.isLogin()) {
        const list = L.guestFavs();
        const idx = list.indexOf(g.id);
        if (idx >= 0) list.splice(idx, 1); else list.push(g.id);
        localStorage.setItem('luo_fav_guest', JSON.stringify(list));
        state.favorited = list.indexOf(g.id) >= 0;
        setFavUI(state.favorited);
        L.toast(state.favorited ? '已收藏到本机（登录后可同步）' : '已取消收藏');
        return;
      }
      L.api('/favorite/toggle', { method: 'POST', body: { goodsId: g.id }, needLogin: true }).then(function (json) {
        if (json.code !== 0) return L.toast(json.message);
        state.favorited = json.data.favorited;
        setFavUI(state.favorited);
        L.toast(state.favorited ? '已加入收藏' : '已取消收藏');
      });
    });

    // 联系卖家
    $('#luo-contact').addEventListener('click', function () {
      const g = state.goods;
      if (!g) return;
      L.toast('已复制卖家联系方式（示例）：微信 luoluo_campus');
    });

    // AI 估价
    $('#luo-ai-price').addEventListener('click', function () {
      const g = state.goods;
      if (!g) return;
      const out = $('#luo-ai-output');
      out.textContent = 'AI 正在看成色与同类价格…';
      L.api('/ai/chat', {
        method: 'POST',
        body: { question: '帮我估一下《' + g.title + '》值多少钱，成色是' + g.condition_level + '，平台挂 ' + g.price + ' 元，新品价 ' + (g.origin_price || '未知') + ' 元' }
      }).then(function (json) {
        out.textContent = json.code === 0 ? json.data.answer : 'AI 暂时不可用：' + json.message;
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    const id = getId();
    if (!(id > 0)) {
      L.toast('缺少商品 id，已跳转列表页');
      location.href = 'list.html';
      return;
    }
    L.bindFav(document);
    bindActions();
    L.api('/goods/detail?id=' + id).then(function (json) {
      if (json.code !== 0) {
        $('#luo-title').textContent = '这件闲置找不到了';
        $('#luo-desc').textContent = json.message + '，可以回到列表页看看其他好物。';
        return;
      }
      render(json);
    });
  });
})();
