/**
 * 校园拾光 · 后台管理
 * 文件：js/admin.js  后台公共逻辑 + 仪表盘 + 商品 / 分类 / 用户三个实体的增删改查
 * 作者：雷洛（Lei Luo）  学号：24001010212
 * 时间：2026-11-29
 */
(function () {
  'use strict';

  const TOKEN_KEY = 'luo_token';
  const USER_KEY = 'luo_user';
  const PAGE = document.body.getAttribute('data-admin-page') || 'dash';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function getUser() { try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch (e) { return null; } }
  function token() { return localStorage.getItem(TOKEN_KEY) || ''; }

  function toast(msg) {
    let el = $('#luo-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'luo-toast';
      el.style.cssText = 'position:fixed;left:50%;top:24px;transform:translateX(-50%);background:rgba(28,26,23,.92);color:#fff;padding:10px 20px;border-radius:999px;font-size:13px;z-index:300;transition:opacity .25s';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = '1';
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.style.opacity = '0'; }, 2200);
  }

  /** 后台统一请求：401 跳登录，403 提示无权限 */
  function api(path, opt) {
    const o = opt || {};
    const headers = { 'Content-Type': 'application/json' };
    if (token()) headers.Authorization = 'Bearer ' + token();
    return fetch('/api' + path, {
      method: o.method || 'GET',
      headers: headers,
      body: o.body ? JSON.stringify(o.body) : undefined
    }).then(function (res) { return res.json().catch(function () { return { code: res.status, message: '解析失败' }; }); })
      .then(function (json) {
        if (json.code === 401) {
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(USER_KEY);
          if (PAGE !== 'login') location.href = 'login.html';
        }
        return json;
      });
  }

  /* ================= 页面守卫 ================= */
  function guard() {
    if (PAGE === 'login') {
      if (getUser() && getUser().role === 'admin') location.href = 'index.html';
      return true;
    }
    const u = getUser();
    if (!u || u.role !== 'admin' || !token()) {
      location.href = 'login.html';
      return false;
    }
    const nameEl = $('#luo-adm-user');
    if (nameEl) nameEl.textContent = (u.nickname || u.username) + ' · 管理员';
    const out = $('#luo-adm-logout');
    if (out) out.addEventListener('click', function () {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      location.href = 'login.html';
    });
    return true;
  }

  /* ================= 分页 ================= */
  function pager(el, total, page, size, onChange) {
    if (!el) return;
    const pages = Math.max(1, Math.ceil(total / size));
    let html = '<button type="button" data-p="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + '>上一页</button>';
    for (let i = 1; i <= pages; i++) {
      if (pages > 7 && Math.abs(i - page) > 2 && i !== 1 && i !== pages) {
        if (i === 2 || i === pages - 1) html += '<span>…</span>';
        continue;
      }
      html += '<button type="button" data-p="' + i + '"' + (i === page ? ' class="is-active"' : '') + '>' + i + '</button>';
    }
    html += '<button type="button" data-p="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + '>下一页</button>';
    html += '<div class="grow"></div><span>共 ' + total + ' 条 · 第 ' + page + '/' + pages + ' 页</span>';
    el.innerHTML = html;
    $$('button[data-p]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        const p = Number(b.getAttribute('data-p'));
        if (p < 1 || p > pages || p === page) return;
        onChange(p);
      });
    });
  }

  /* ================= 弹窗 ================= */
  function openModal(title) {
    $('#luo-modal-title').textContent = title;
    $('#luo-form-msg').textContent = '';
    $('#luo-modal').classList.add('is-open');
  }
  function closeModal() { $('#luo-modal').classList.remove('is-open'); }

  function bindModal() {
    const mask = $('#luo-modal');
    if (!mask) return;
    $('#luo-modal-close').addEventListener('click', closeModal);
    $('#luo-modal-cancel').addEventListener('click', closeModal);
    mask.addEventListener('click', function (e) { if (e.target === mask) closeModal(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
  }

  /* ================= 登录页 ================= */
  function initLogin() {
    const form = $('#luo-login-form');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const msg = $('#luo-login-msg');
      const btn = $('#luo-login-submit');
      const username = form.username.value.trim();
      const password = form.password.value;
      if (!username || !password) { msg.textContent = '请输入用户名与密码'; return; }
      btn.disabled = true;
      api('/user/login', { method: 'POST', body: { username: username, password: password } }).then(function (json) {
        btn.disabled = false;
        if (json.code !== 0) { msg.textContent = json.message; return; }
        if (json.data.user.role !== 'admin') { msg.textContent = '该账号不是管理员，无法进入后台'; return; }
        localStorage.setItem(TOKEN_KEY, json.data.token);
        localStorage.setItem(USER_KEY, JSON.stringify(json.data.user));
        location.href = 'index.html';
      });
    });
  }

  /* ================= 仪表盘 ================= */
  const PALETTE = ['#d9613a', '#2c4b41', '#c99a4b', '#7a8f7f', '#a8553a', '#8a7d6a'];

  function initDash() {
    api('/admin/stat/overview').then(function (json) {
      if (json.code !== 0) return toast(json.message);
      const d = json.data;
      $('#luo-s-goods').textContent = d.goods;
      $('#luo-s-users').textContent = d.users;
      $('#luo-s-cats').textContent = d.categories;
      $('#luo-s-favs').textContent = d.favorites;

      const catChart = echarts.init($('#luo-chart-cat'));
      catChart.setOption({
        color: [PALETTE[0]],
        grid: { left: 46, right: 20, top: 20, bottom: 40 },
        tooltip: { trigger: 'axis' },
        xAxis: {
          type: 'category',
          data: d.byCategory.map(function (x) { return x.name; }),
          axisLine: { lineStyle: { color: '#e7dfd2' } },
          axisLabel: { color: '#837d73', fontSize: 11, interval: 0 }
        },
        yAxis: {
          type: 'value', minInterval: 1,
          splitLine: { lineStyle: { color: '#f0eae0' } },
          axisLabel: { color: '#837d73', fontSize: 11 }
        },
        series: [{
          type: 'bar',
          barWidth: '46%',
          data: d.byCategory.map(function (x) { return x.value; }),
          itemStyle: { borderRadius: [8, 8, 0, 0], color: '#d9613a' },
          label: { show: true, position: 'top', color: '#3a3733', fontSize: 11 }
        }]
      });

      const statusNames = { on_sale: '在售', reserved: '已预订', sold: '已成交' };
      const stChart = echarts.init($('#luo-chart-status'));
      stChart.setOption({
        color: PALETTE,
        tooltip: { trigger: 'item' },
        legend: { bottom: 0, textStyle: { color: '#837d73', fontSize: 11 }, icon: 'circle' },
        series: [{
          type: 'pie',
          radius: ['42%', '68%'],
          center: ['50%', '44%'],
          itemStyle: { borderColor: '#fff', borderWidth: 2 },
          label: { color: '#3a3733', fontSize: 11 },
          data: d.byStatus.map(function (x) { return { name: statusNames[x.name] || x.name, value: x.value }; })
        }]
      });

      const trChart = echarts.init($('#luo-chart-trend'));
      trChart.setOption({
        grid: { left: 46, right: 24, top: 20, bottom: 34 },
        tooltip: { trigger: 'axis' },
        xAxis: {
          type: 'category', boundaryGap: false,
          data: d.last7.map(function (x) { return x.date; }),
          axisLine: { lineStyle: { color: '#e7dfd2' } },
          axisLabel: { color: '#837d73', fontSize: 11 }
        },
        yAxis: {
          type: 'value', minInterval: 1,
          splitLine: { lineStyle: { color: '#f0eae0' } },
          axisLabel: { color: '#837d73', fontSize: 11 }
        },
        series: [{
          type: 'line', smooth: true, symbolSize: 7,
          data: d.last7.map(function (x) { return x.value; }),
          lineStyle: { width: 2.4, color: '#2c4b41' },
          itemStyle: { color: '#2c4b41' },
          areaStyle: { color: 'rgba(44,75,65,0.10)' }
        }]
      });

      window.addEventListener('resize', function () {
        catChart.resize(); stChart.resize(); trChart.resize();
      });
    });
  }

  /* ================= 商品管理 ================= */
  const goodsState = { page: 1, size: 10, kw: '', cid: 0, status: '', editing: 0, categories: [] };

  function loadCategoriesForSelect() {
    return api('/category/list').then(function (json) {
      if (json.code !== 0) return [];
      goodsState.categories = json.data.list;
      const selBar = $('#luo-cid');
      if (selBar) {
        selBar.innerHTML = '<option value="0">全部分类</option>' + goodsState.categories.map(function (c) {
          return '<option value="' + c.id + '">' + esc(c.name) + '</option>';
        }).join('');
      }
      const fCid = $('#f-cid');
      if (fCid) {
        fCid.innerHTML = goodsState.categories.map(function (c) {
          return '<option value="' + c.id + '">' + esc(c.name) + '</option>';
        }).join('');
      }
      return goodsState.categories;
    });
  }

  function loadGoods() {
    const tbody = $('#luo-tbody');
    tbody.innerHTML = '<tr><td colspan="9" class="empty-row">加载中…</td></tr>';
    const q = '/admin/goods/list?page=' + goodsState.page + '&size=' + goodsState.size +
      (goodsState.kw ? '&kw=' + encodeURIComponent(goodsState.kw) : '') +
      (goodsState.cid ? '&cid=' + goodsState.cid : '') +
      (goodsState.status ? '&status=' + goodsState.status : '');
    api(q).then(function (json) {
      if (json.code !== 0) { tbody.innerHTML = '<tr><td colspan="9" class="empty-row">' + esc(json.message) + '</td></tr>'; return; }
      const list = json.data.list;
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="9" class="empty-row">没有符合条件的商品</td></tr>';
      } else {
        tbody.innerHTML = list.map(function (g) {
          return '<tr data-id="' + g.id + '">' +
            '<td><img class="thumb" src="../' + esc(g.cover) + '" alt="' + esc(g.title) + '"></td>' +
            '<td><span class="title" title="' + esc(g.title) + '">' + esc(g.title) + '</span></td>' +
            '<td>' + esc(g.category_name) + '</td>' +
            '<td><span class="price">¥' + Number(g.price) + '</span></td>' +
            '<td>' + esc(g.condition_level) + '</td>' +
            '<td><span class="pill ' + esc(g.status) + '">' + ({ on_sale: '在售', reserved: '已预订', sold: '已成交' }[g.status] || g.status) + '</span></td>' +
            '<td>' + g.views + '</td>' +
            '<td>' + esc(String(g.created_at).slice(0, 10)) + '</td>' +
            '<td><div class="ops">' +
              '<button class="btn btn-ghost btn-xs" data-edit="' + g.id + '">编辑</button>' +
              '<button class="btn btn-danger btn-xs" data-del="' + g.id + '">删除</button>' +
            '</div></td>' +
          '</tr>';
        }).join('');
      }
      pager($('#luo-pager'), json.data.total, goodsState.page, goodsState.size, function (p) {
        goodsState.page = p; loadGoods();
      });
    });
  }

  function fillGoodsForm(g) {
    const f = $('#luo-form');
    f.title.value = g ? g.title : '';
    f.categoryId.value = g ? g.category_id : (goodsState.categories[0] ? goodsState.categories[0].id : '');
    f.price.value = g ? g.price : '';
    f.originPrice.value = g ? (g.origin_price || '') : '';
    f.conditionLevel.value = g ? g.condition_level : '九成新';
    f.campus.value = g ? g.campus : '软件园校区';
    f.cover.value = g ? g.cover : 'images/goods/g01-keyboard.jpg';
    f.description.value = g ? g.description : '';
    f.status.value = g ? g.status : 'on_sale';
    $$('.field', $('#luo-form')).forEach(function (el) { el.style.display = ''; });
  }

  function initGoods() {
    bindModal();
    loadCategoriesForSelect().then(function () { loadGoods(); });

    $('#luo-search-btn').addEventListener('click', function () {
      goodsState.kw = $('#luo-kw').value.trim();
      goodsState.cid = Number($('#luo-cid').value);
      goodsState.status = $('#luo-status').value;
      goodsState.page = 1;
      loadGoods();
    });
    $('#luo-kw').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#luo-search-btn').click(); });

    $('#luo-add-btn').addEventListener('click', function () {
      goodsState.editing = 0;
      fillGoodsForm(null);
      openModal('新增商品');
    });

    const tbody = $('#luo-tbody');
    tbody.addEventListener('click', function (e) {
      const edit = e.target.closest('[data-edit]');
      if (edit) {
        const id = Number(edit.getAttribute('data-edit'));
        api('/admin/goods/list?page=1&size=50').then(function (json) {
          const row = (json.data.list || []).filter(function (x) { return x.id === id; })[0];
          if (!row) return toast('未找到该商品');
          goodsState.editing = id;
          fillGoodsForm(row);
          openModal('编辑商品 #' + id);
        });
        return;
      }
      const del = e.target.closest('[data-del]');
      if (del) {
        const id = Number(del.getAttribute('data-del'));
        if (!confirm('确定删除这件商品吗？删除后不可恢复。')) return;
        api('/admin/goods/' + id, { method: 'DELETE' }).then(function (json) {
          if (json.code !== 0) return toast(json.message);
          toast('已删除');
          loadGoods();
        });
      }
    });

    $('#luo-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const f = e.target;
      const body = {
        title: f.title.value.trim(),
        categoryId: Number(f.categoryId.value),
        price: Number(f.price.value),
        originPrice: Number(f.originPrice.value || 0),
        conditionLevel: f.conditionLevel.value,
        campus: f.campus.value,
        cover: f.cover.value.trim(),
        description: f.description.value.trim(),
        status: f.status.value
      };
      const msg = $('#luo-form-msg');
      if (body.title.length < 4) { msg.textContent = '标题至少 4 个字'; return; }
      if (!(body.price > 0)) { msg.textContent = '价格必须大于 0'; return; }
      if (!body.cover) { msg.textContent = '请填写本地图片路径'; return; }
      msg.textContent = '';
      const btn = $('#luo-form-submit');
      btn.disabled = true;
      const req = goodsState.editing
        ? api('/admin/goods/' + goodsState.editing, { method: 'PUT', body: body })
        : api('/admin/goods', { method: 'POST', body: body });
      req.then(function (json) {
        btn.disabled = false;
        if (json.code !== 0) { msg.textContent = json.message; return; }
        closeModal();
        toast(goodsState.editing ? '修改已保存' : '新增成功');
        loadGoods();
      });
    });
  }

  /* ================= 分类管理 ================= */
  const catState = { page: 1, size: 10, kw: '', editing: 0 };

  function loadCats() {
    const tbody = $('#luo-tbody');
    tbody.innerHTML = '<tr><td colspan="8" class="empty-row">加载中…</td></tr>';
    api('/admin/category/list?page=' + catState.page + '&size=' + catState.size +
      (catState.kw ? '&kw=' + encodeURIComponent(catState.kw) : '')).then(function (json) {
      if (json.code !== 0) { tbody.innerHTML = '<tr><td colspan="8" class="empty-row">' + esc(json.message) + '</td></tr>'; return; }
      const list = json.data.list;
      tbody.innerHTML = list.length ? list.map(function (c) {
        return '<tr>' +
          '<td>' + c.id + '</td>' +
          '<td><b>' + esc(c.name) + '</b></td>' +
          '<td>' + esc(c.slug) + '</td>' +
          '<td><i class="' + esc(c.icon) + '"></i> ' + esc(c.icon) + '</td>' +
          '<td>' + c.sort + '</td>' +
          '<td>' + c.goods_count + '</td>' +
          '<td>' + esc(String(c.created_at).slice(0, 10)) + '</td>' +
          '<td><div class="ops"><button class="btn btn-ghost btn-xs" data-edit="' + c.id + '">编辑</button>' +
          '<button class="btn btn-danger btn-xs" data-del="' + c.id + '">删除</button></div></td>' +
        '</tr>';
      }).join('') : '<tr><td colspan="8" class="empty-row">暂无分类</td></tr>';
      pager($('#luo-pager'), json.data.total, catState.page, catState.size, function (p) { catState.page = p; loadCats(); });
    });
  }

  function initCategory() {
    bindModal();
    loadCats();

    $('#luo-search-btn').addEventListener('click', function () {
      catState.kw = $('#luo-kw').value.trim(); catState.page = 1; loadCats();
    });
    $('#luo-add-btn').addEventListener('click', function () {
      catState.editing = 0;
      const f = $('#luo-form');
      f.name.value = ''; f.slug.value = ''; f.icon.value = 'ri-price-tag-3-line'; f.sort.value = '99';
      openModal('新增分类');
    });

    $('#luo-tbody').addEventListener('click', function (e) {
      const edit = e.target.closest('[data-edit]');
      if (edit) {
        const id = Number(edit.getAttribute('data-edit'));
        api('/admin/category/list?page=1&size=50').then(function (json) {
          const row = (json.data.list || []).filter(function (x) { return x.id === id; })[0];
          if (!row) return toast('未找到该分类');
          const f = $('#luo-form');
          catState.editing = id;
          f.name.value = row.name; f.slug.value = row.slug; f.icon.value = row.icon; f.sort.value = row.sort;
          openModal('编辑分类 #' + id);
        });
        return;
      }
      const del = e.target.closest('[data-del]');
      if (del) {
        const id = Number(del.getAttribute('data-del'));
        if (!confirm('确定删除该分类吗？分类下还有商品时会被拒绝。')) return;
        api('/admin/category/' + id, { method: 'DELETE' }).then(function (json) {
          if (json.code !== 0) return toast(json.message);
          toast('已删除'); loadCats();
        });
      }
    });

    $('#luo-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const f = e.target;
      const body = { name: f.name.value.trim(), slug: f.slug.value.trim() || 'cat', icon: f.icon.value.trim(), sort: Number(f.sort.value || 99) };
      const msg = $('#luo-form-msg');
      if (!body.name) { msg.textContent = '分类名称不能为空'; return; }
      msg.textContent = '';
      const req = catState.editing
        ? api('/admin/category/' + catState.editing, { method: 'PUT', body: body })
        : api('/admin/category', { method: 'POST', body: body });
      req.then(function (json) {
        if (json.code !== 0) { msg.textContent = json.message; return; }
        closeModal(); toast(catState.editing ? '修改已保存' : '新增成功'); loadCats();
      });
    });
  }

  /* ================= 用户管理 ================= */
  const userState = { page: 1, size: 10, kw: '', editing: 0 };

  function loadUsers() {
    const tbody = $('#luo-tbody');
    tbody.innerHTML = '<tr><td colspan="10" class="empty-row">加载中…</td></tr>';
    api('/admin/user/list?page=' + userState.page + '&size=' + userState.size +
      (userState.kw ? '&kw=' + encodeURIComponent(userState.kw) : '')).then(function (json) {
      if (json.code !== 0) { tbody.innerHTML = '<tr><td colspan="10" class="empty-row">' + esc(json.message) + '</td></tr>'; return; }
      const list = json.data.list;
      tbody.innerHTML = list.length ? list.map(function (u) {
        return '<tr>' +
          '<td>' + u.id + '</td>' +
          '<td><b>' + esc(u.username) + '</b></td>' +
          '<td>' + esc(u.nickname) + '</td>' +
          '<td>' + esc(u.email || '—') + '</td>' +
          '<td>' + esc(u.phone || '—') + '</td>' +
          '<td><span class="pill ' + (u.role === 'admin' ? 'admin' : '') + '">' + (u.role === 'admin' ? '管理员' : '用户') + '</span></td>' +
          '<td><span class="pill ' + (u.status === 1 ? 'on_sale' : 'off') + '">' + (u.status === 1 ? '正常' : '禁用') + '</span></td>' +
          '<td>' + u.goods_count + '</td>' +
          '<td>' + esc(String(u.created_at).slice(0, 10)) + '</td>' +
          '<td><div class="ops"><button class="btn btn-ghost btn-xs" data-edit="' + u.id + '">编辑</button>' +
          '<button class="btn btn-danger btn-xs" data-del="' + u.id + '">删除</button></div></td>' +
        '</tr>';
      }).join('') : '<tr><td colspan="10" class="empty-row">暂无用户</td></tr>';
      pager($('#luo-pager'), json.data.total, userState.page, userState.size, function (p) { userState.page = p; loadUsers(); });
    });
  }

  function initUser() {
    bindModal();
    loadUsers();

    $('#luo-search-btn').addEventListener('click', function () {
      userState.kw = $('#luo-kw').value.trim(); userState.page = 1; loadUsers();
    });
    $('#luo-add-btn').addEventListener('click', function () {
      userState.editing = 0;
      const f = $('#luo-form');
      f.username.value = ''; f.username.disabled = false;
      f.nickname.value = ''; f.email.value = ''; f.phone.value = '';
      f.role.value = 'user'; f.status.value = '1'; f.password.value = '';
      openModal('新增用户');
    });

    $('#luo-tbody').addEventListener('click', function (e) {
      const edit = e.target.closest('[data-edit]');
      if (edit) {
        const id = Number(edit.getAttribute('data-edit'));
        api('/admin/user/list?page=1&size=50').then(function (json) {
          const row = (json.data.list || []).filter(function (x) { return x.id === id; })[0];
          if (!row) return toast('未找到该用户');
          const f = $('#luo-form');
          userState.editing = id;
          f.username.value = row.username; f.username.disabled = true;
          f.nickname.value = row.nickname; f.email.value = row.email || ''; f.phone.value = row.phone || '';
          f.role.value = row.role; f.status.value = String(row.status); f.password.value = '';
          openModal('编辑用户 #' + id);
        });
        return;
      }
      const del = e.target.closest('[data-del]');
      if (del) {
        const id = Number(del.getAttribute('data-del'));
        if (!confirm('确定删除该用户吗？有在售商品时会被拒绝。')) return;
        api('/admin/user/' + id, { method: 'DELETE' }).then(function (json) {
          if (json.code !== 0) return toast(json.message);
          toast('已删除'); loadUsers();
        });
      }
    });

    $('#luo-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const f = e.target;
      const msg = $('#luo-form-msg');
      const body = {
        username: f.username.value.trim(), nickname: f.nickname.value.trim(),
        email: f.email.value.trim(), phone: f.phone.value.trim(),
        role: f.role.value, status: Number(f.status.value), password: f.password.value
      };
      if (!body.nickname) { msg.textContent = '昵称不能为空'; return; }
      if (!userState.editing && !/^[a-zA-Z][a-zA-Z0-9_]{3,15}$/.test(body.username)) {
        msg.textContent = '用户名需 4–16 位，字母开头'; return;
      }
      msg.textContent = '';
      const req = userState.editing
        ? api('/admin/user/' + userState.editing, { method: 'PUT', body: body })
        : api('/admin/user', { method: 'POST', body: body });
      req.then(function (json) {
        if (json.code !== 0) { msg.textContent = json.message; return; }
        closeModal(); toast(userState.editing ? '修改已保存' : '新增成功'); loadUsers();
      });
    });
  }

  /* ================= 启动 ================= */
  document.addEventListener('DOMContentLoaded', function () {
    if (PAGE === 'login') return initLogin();
    if (!guard()) return;
    if (PAGE === 'dash') initDash();
    if (PAGE === 'goods') initGoods();
    if (PAGE === 'category') initCategory();
    if (PAGE === 'user') initUser();
  });
})();

