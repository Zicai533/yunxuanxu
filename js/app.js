/* ==========================================================================
   云萱叙 · 路由与启动（纯静态）
   规则：
   - 未登录时任何页面先到登录/注册
   - 浏览器后退 / 页面内返回一律回到首页
   ========================================================================== */
(function () {
  'use strict';

  var silence = false;

  function cur() {
    return (window.location.hash || '#/home').replace(/^#\/?/, '');
  }

  function isHome(r) {
    r = r || cur();
    return r === '' || r === 'home' || r === 'home/';
  }

  /* 全局跳转：供页面脚本调用 */
  function go(path) {
    var target = '#/' + path;
    /* 登录/注册页本身就停在 #/home，这里地址没变化不会触发 hashchange，
       必须手动渲染一次，否则注册成功后界面还停在表单上 */
    if (window.location.hash === target) { render(); return; }
    silence = true;
    window.location.hash = target;
  }
  window.go = go;

  function query(str) {
    var out = {};
    if (!str) return out;
    str.split('&').forEach(function (kv) {
      var p = kv.split('=');
      if (p[0]) out[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
    });
    return out;
  }

  function render() {
    var raw = cur();
    var qIndex = raw.indexOf('?');
    var path = qIndex >= 0 ? raw.slice(0, qIndex) : raw;
    var qs = qIndex >= 0 ? query(raw.slice(qIndex + 1)) : {};
    var seg = path.split('/').filter(Boolean);

    var titles = {
      '': '云萱叙 · 校园失物互助', 'home': '云萱叙 · 校园失物互助',
      'publish': '发布信息 · 云萱叙', 'messages': '私信 · 云萱叙',
      'mine': '我的 · 云萱叙', 'admin': '管理后台 · 云萱叙'
    };

    var me = window.S.me();

    /* 未登录也能看首页和详情，只有发布、私信、我的、后台才拦登录 */
    if (!me) {
      if (isHome(path)) {
        document.title = titles.home;
        window.P.renderHome();
        window.scrollTo(0, 0);
        return;
      }
      if (seg[0] === 'post' && seg[1]) {
        document.title = '信息详情 · 云萱叙';
        window.P.renderDetail(seg[1]);
        window.scrollTo(0, 0);
        return;
      }
      window.P.renderAuth();
      return;
    }

    if (isHome(path)) {
      document.title = titles.home;
      window.P.renderHome();
    } else if (seg[0] === 'post' && seg[1]) {
      document.title = '信息详情 · 云萱叙';
      window.P.renderDetail(seg[1]);
    } else if (seg[0] === 'publish') {
      document.title = titles.publish;
      window.P.renderPublish();
    } else if (seg[0] === 'messages') {
      document.title = titles.messages;
      window.P.renderMessages();
    } else if (seg[0] === 'chat' && seg[1]) {
      document.title = '私信 · 云萱叙';
      window.P.renderChat(seg[1], qs.t || '');
    } else if (seg[0] === 'mine') {
      document.title = titles.mine;
      window.P.renderMine();
    } else if (seg[0] === 'admin') {
      document.title = titles.admin;
      window.P.renderAdmin(qs.tab);
    } else {
      window.P.renderHome();
    }
    window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', function () {
    if (silence) { silence = false; render(); return; }
    /* 外部进入（分享链接、浏览器前进后退）都按地址渲染，
       不再强制弹回首页，否则复制出去的详情链接打不开 */
    render();
  });

  /* 登录态变化时刷新壳层（红点等） */
  document.addEventListener('yx:session', function () { /* 由 go() 驱动刷新即可 */ });

  /* 启动：先从云端拉一次数据，再渲染首屏 */
  document.addEventListener('DOMContentLoaded', function () {
    if (!window.location.hash) {
      history.replaceState(null, '', '#/home');
    }
    var appEl = document.getElementById('app');
    if (appEl) {
      appEl.innerHTML = '<div style="min-height:70vh;display:flex;align-items:center;justify-content:center;' +
        'font-size:14px;color:#7d8c85;letter-spacing:.5px">云萱叙 正在读取云端数据…</div>';
    }
    var first = function () { render(); };
    var p = (window.S && S.boot) ? S.boot() : Promise.resolve();
    p.then(first, first);

    /* 别人发的新内容：轮询拉到后就刷新首页（正在输入时不打扰） */
    if (window.S && S.onSync) {
      S.onSync(function () {
        if (!isHome()) return;
        var ae = document.activeElement;
        if (ae && /^INPUT|^TEXTAREA|^SELECT$/.test(ae.tagName)) return;
        render();
      });
    }
  });
})();
