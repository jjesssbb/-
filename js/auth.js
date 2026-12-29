/**
 * 校园拾光 · 二手闲置交易平台
 * 文件：js/auth.js  登录 / 注册：正则校验、错误提示、登录态写入、跳转
 * 作者：雷洛（Lei Luo）  学号：24001010212
 * 时间：2026-11-29
 */
(function () {
  'use strict';
  const L = window.Luo;
  const $ = L.$;

  const RULE = {
    username: { re: /^[a-zA-Z][a-zA-Z0-9_]{3,15}$/, msg: '用户名需 4–16 位，字母开头，可含数字与下划线' },
    password: { re: /^.{6,20}$/, msg: '密码长度需 6–20 位' },
    email: { re: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, msg: '邮箱格式不正确' },
    phone: { re: /^1[3-9]\d{9}$/, msg: '手机号格式不正确' }
  };

  function setErr(form, name, msg) {
    const wrap = $('[name="' + name + '"]', form);
    const err = $('[data-err="' + name + '"]', form);
    if (wrap) wrap.parentElement.classList.toggle('is-error', !!msg);
    if (err) {
      err.textContent = msg || '';
      err.classList.toggle('is-show', !!msg);
    }
    return !msg;
  }

  function validateField(form, name) {
    const input = $('[name="' + name + '"]', form);
    if (!input) return true;
    const val = input.value.trim();
    const rule = RULE[name];
    if (!rule) return true;
    if (!val) {
      if (name === 'email' || name === 'phone') return setErr(form, name, '');
      return setErr(form, name, '此项不能为空');
    }
    return setErr(form, name, rule.re.test(val) ? '' : rule.msg);
  }

  function bindLive(form, names) {
    names.forEach(function (name) {
      const input = $('[name="' + name + '"]', form);
      if (!input) return;
      input.addEventListener('blur', function () { validateField(form, name); });
      input.addEventListener('input', function () {
        const err = $('[data-err="' + name + '"]', form);
        if (err && err.classList.contains('is-show')) validateField(form, name);
      });
    });
  }

  function msg(el, text, type) {
    el.textContent = text;
    el.className = 'form-msg ' + (type === 'ok' ? 'is-ok' : 'is-error');
  }

  function goAfterLogin() {
    const from = new URLSearchParams(location.search).get('from');
    location.href = from && from.indexOf('/') === 0 && from.indexOf('//') !== 0 ? from : 'index.html';
  }

  /* ---------------- 登录 ---------------- */
  function initLogin() {
    const form = $('#luo-login-form');
    if (!form) return;
    bindLive(form, ['username', 'password']);
    if (localStorage.getItem('luo_last_user')) $('[name="username"]', form).value = localStorage.getItem('luo_last_user');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const okU = validateField(form, 'username');
      const okP = validateField(form, 'password');
      if (!okU || !okP) return;
      const btn = $('#luo-login-submit');
      const tip = $('#luo-login-msg');
      btn.disabled = true;
      btn.textContent = '登录中…';

      L.api('/user/login', {
        method: 'POST',
        body: { username: $('[name="username"]', form).value.trim(), password: $('[name="password"]', form).value }
      }).then(function (json) {
        btn.disabled = false;
        btn.textContent = '登录';
        if (json.code !== 0) return msg(tip, json.message, 'error');
        L.setLogin(json.data.token, json.data.user);
        if ($('#luo-remember').checked) localStorage.setItem('luo_last_user', json.data.user.username);
        msg(tip, '登录成功，正在进入…', 'ok');
        setTimeout(goAfterLogin, 700);
      }).catch(function () {
        btn.disabled = false;
        btn.textContent = '登录';
        msg(tip, '网络异常，请确认后端已启动', 'error');
      });
    });
  }

  /* ---------------- 注册 ---------------- */
  function initRegister() {
    const form = $('#luo-register-form');
    if (!form) return;
    bindLive(form, ['username', 'password', 'email', 'phone']);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const okU = validateField(form, 'username');
      const okP = validateField(form, 'password');
      validateField(form, 'email');
      validateField(form, 'phone');
      const tip = $('#luo-reg-msg');
      if (!okU || !okP) return;
      if (!$('#luo-agree').checked) return msg(tip, '请先勾选同意《校园拾光交易公约》', 'error');

      const btn = $('#luo-reg-submit');
      btn.disabled = true;
      btn.textContent = '提交中…';
      L.api('/user/register', {
        method: 'POST',
        body: {
          username: $('[name="username"]', form).value.trim(),
          nickname: $('[name="nickname"]', form).value.trim(),
          password: $('[name="password"]', form).value,
          email: $('[name="email"]', form).value.trim(),
          phone: $('[name="phone"]', form).value.trim()
        }
      }).then(function (json) {
        btn.disabled = false;
        btn.textContent = '注册并登录';
        if (json.code !== 0) return msg(tip, json.message, 'error');
        L.setLogin(json.data.token, json.data.user);
        msg(tip, '注册成功，正在进入个人中心…', 'ok');
        setTimeout(function () { location.href = 'profile.html'; }, 800);
      }).catch(function () {
        btn.disabled = false;
        btn.textContent = '注册并登录';
        msg(tip, '网络异常，请确认后端已启动', 'error');
      });
    });
  }

  /* ---------------- 图形验证码（Canvas 绘制，用于表单防机器人） ---------------- */
  function initCaptcha() {
    const canvas = $('#luo-captcha');
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    let code = '';
    const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXY3456789';
    function draw() {
      code = '';
      for (let i = 0; i < 4; i++) code += CHARS.charAt(Math.floor(Math.random() * CHARS.length));
      const w = canvas.width, h = canvas.height;
      ctx.fillStyle = '#fbf8f3';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = 'rgba(217,97,58,' + (0.15 + Math.random() * 0.3) + ')';
        ctx.beginPath();
        ctx.moveTo(Math.random() * w, Math.random() * h);
        ctx.lineTo(Math.random() * w, Math.random() * h);
        ctx.stroke();
      }
      ctx.font = 'bold ' + Math.round(h * 0.46) + 'px Georgia, serif';
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(w / 9 + i * (w / 5.4), h * 0.66);
        ctx.rotate((Math.random() - 0.5) * 0.42);
        ctx.fillStyle = 'hsl(' + (10 + Math.random() * 30) + ',55%,35%)';
        ctx.fillText(code.charAt(i), 0, 0);
        ctx.restore();
      }
    }
    draw();
    canvas.addEventListener('click', draw);
    return { get: function () { return code; }, refresh: draw };
  }

  document.addEventListener('DOMContentLoaded', function () {
    initLogin();
    initRegister();
    const cap = initCaptcha();
    const capInput = $('#luo-captcha-input');
    const form = $('#luo-login-form') || $('#luo-register-form');
    if (cap && capInput && form) {
      form.addEventListener('submit', function (e) {
        if (capInput.value.trim().toUpperCase() !== cap.get()) {
          e.preventDefault();
          e.stopImmediatePropagation();
          L.toast('验证码不正确，已刷新一张');
          capInput.value = '';
          cap.refresh();
        }
      }, true);
    }
  });
})();
