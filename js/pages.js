/* ==========================================================================
   云萱叙 · 页面渲染（纯静态）
   路由：home / post/:id / publish / messages / chat/:uid / mine / admin
   ========================================================================== */
(function () {
  'use strict';

  var U = window.U, S = window.S;
  var esc = U.esc;
  var HOME = '#/home';

  var app = function () { return document.getElementById('app'); };

  /* 统一走 app.js 的跳转：它会在地址没变化（登录页本来就在 #/home）时手动渲染一次 */
  function go(path) {
    if (window.go) { window.go(path); return; }
    window.location.hash = '#/' + path;
  }

  function bindBack() {
    document.querySelectorAll('[data-back]').forEach(function (b) {
      b.addEventListener('click', function () { go('home'); });
    });
  }

  /* ---------------- 公共外壳 ---------------- */

  function brandHTML() {
    return '<div class="brand">' +
      '<img src="assets/buct-emblem.png" alt="北京化工大学校徽" />' +
      '<div class="brand-txt"><div class="brand-name">云萱叙</div>' +
      '<div class="brand-sub">北京化工大学 · 失物互助</div></div></div>';
  }

  function topbar() {
    var me = S.me();
    var un = S.unreadTotal();
    var right = '';
    if (!me) {
      right = '<button class="btn sm" data-go="mine" style="padding:5px 14px">登录</button>';
    } else {
      if (S.isAdmin(me)) right += '<button class="btn sm" data-go="admin" style="padding:5px 14px">管理</button>';
      right += '<button class="icon-btn" data-go="messages" title="私信">' + U.ICONS.mail +
        (un ? '<i class="dot">' + (un > 99 ? '99+' : un) + '</i>' : '') + '</button>' +
        '<button class="icon-btn" data-go="mine" title="我的">' + U.ICONS.user + '</button>';
    }
    return '<header class="hd"><div class="hd-in">' + brandHTML() +
      '<div class="hd-right">' + right + '</div></div></header>';
  }

  function tabbar(active) {
    var un = S.unreadTotal();
    var item = function (key, label, icon) {
      return '<button class="tab' + (active === key ? ' on' : '') + '" data-go="' + key + '">' +
        icon + '<span>' + label + '</span>' +
        (key === 'messages' && un ? '<i class="dot">' + (un > 99 ? '99+' : un) + '</i>' : '') + '</button>';
    };
    return '<nav class="tabbar"><div class="tabbar-in">' +
      item('home', '首页', U.ICONS.home) +
      '<button class="tab mid' + (active === 'publish' ? ' on' : '') + '" data-go="publish">' +
      '<span class="plus">' + U.ICONS.plus + '</span><span>发布</span></button>' +
      item('messages', '私信', U.ICONS.mail) +
      item('mine', '我的', U.ICONS.user) +
      '</div></nav>';
  }

  function subbar(title) {
    return '<div class="subbar"><button class="back-btn" data-back aria-label="返回首页">' + U.ICONS.back + '</button>' +
      '<h1>' + esc(title) + '</h1></div>';
  }

  function bindCommon() {
    document.querySelectorAll('[data-go]').forEach(function (b) {
      b.addEventListener('click', function () { go(b.getAttribute('data-go')); });
    });
    bindBack();
  }

  /* ---------------- 登录 / 注册 ---------------- */

  var authMode = 'login';

  function agreementSheet() {
    U.openSheet(
      '<h3 style="margin:0 0 12px;font-size:16px">诚信声明</h3>' +
      '<p style="font-size:13.5px;line-height:1.8;color:#6f7c76;margin:0 0 8px">' +
      '1. 本平台仅面向北京化工大学校内师生，用于失物招领与寻物互助，不得用于买卖、广告、兼职等其他用途。' +
      '</p><p style="font-size:13.5px;line-height:1.8;color:#6f7c76;margin:0 0 8px">' +
      '2. 发布信息须真实：物品、地点、时间为本人实际所见所经历，不得编造、夸大或发布虚假信息。' +
      '</p><p style="font-size:13.5px;line-height:1.8;color:#6f7c76;margin:0 0 8px">' +
      '3. 认领须本人核对：认领他人物品需如实填写本人学号，冒领他人财物由本人承担相应责任。' +
      '</p><p style="font-size:13.5px;line-height:1.8;color:#6f7c76;margin:0 0 8px">' +
      '4. 不得发布违法违规内容、他人隐私、联系方式截图或任何可能引发纠纷的信息。' +
      '</p><p style="font-size:13.5px;line-height:1.8;color:#6f7c76;margin:0 0 20px">' +
      '5. 管理员有权对违规信息进行删除、对违规账号封禁。' +
      '</p><button class="btn primary block" data-close>我知道了</button>',
      { onMount: function (box) { box.querySelector('[data-close]').onclick = U.closeModal; } }
    );
  }

  function forgotSheet(preAccount) {
    var box = U.openSheet(
      '<div class="sheet-title">重置密码</div>' +
      '<p style="font-size:12.5px;color:#7d8c85;text-align:center;margin:-6px 0 16px">用注册时填的学号与手机号验证身份</div>' +
      '<div class="field"><label>学号</label><input type="text" id="fp-no" inputmode="numeric" placeholder="注册时填写的学号" value="' + esc(preAccount || '') + '"></div>' +
      '<div class="field"><label>注册手机号</label><input type="tel" id="fp-phone" inputmode="numeric" maxlength="11" placeholder="注册时填写的手机号"></div>' +
      '<div class="field"><label>新密码</label><input type="password" id="fp-pwd" placeholder="至少 6 位"></div>' +
      '<div class="field"><label>确认新密码</label><input type="password" id="fp-pwd2" placeholder="再输入一次"></div>' +
      '<button class="btn primary block" id="fp-ok">重置密码</button>'
    );
    box.querySelector('#fp-ok').onclick = function () {
      var no = box.querySelector('#fp-no').value;
      var ph = box.querySelector('#fp-phone').value;
      var p1 = box.querySelector('#fp-pwd').value;
      var p2 = box.querySelector('#fp-pwd2').value;
      if (p1 !== p2) { U.toast('两次输入的密码不一致'); return; }
      var r = S.resetPassword(no, ph, p1);
      if (!r.ok) { U.toast(r.msg); return; }
      U.closeModal();
      U.toast(r.msg);
      var acc = document.getElementById('au-account');
      if (acc) acc.value = no.trim();
    };
  }

  function renderAuth() {
    document.body.classList.remove('mono');
    var un = '';
    app().innerHTML =
      '<div class="auth-wrap"><div class="auth-card">' +
      '<div class="auth-head"><img src="assets/buct-emblem.png" alt="北京化工大学校徽">' +
      '<div class="auth-title">云萱叙</div>' +
      '<div class="auth-slogan">云收碎讯 · 萱解烦忧</div></div>' +
      '<div class="auth-tabs"><button data-mode="login" class="' + (authMode === 'login' ? 'on' : '') + '">登录</button>' +
      '<button data-mode="register" class="' + (authMode === 'register' ? 'on' : '') + '">注册</button></div>' +
      (authMode === 'login'
        ? '<div class="field"><label>学号 / 手机号</label><input id="au-account" type="text" placeholder="输入学号或注册手机号"></div>' +
          '<div class="field"><label>密码</label><input id="au-pwd" type="password" placeholder="登录密码"></div>' +
          '<div class="auth-alt"><button class="link-btn strong" id="au-forgot">忘记密码？</button></div>'
        : '<div class="field"><label>昵称</label><input id="au-nick" type="text" maxlength="16" placeholder="将作为发布人展示名"></div>' +
          '<div class="field"><label>学号</label><input id="au-account" type="text" inputmode="numeric" maxlength="20" placeholder="用于核对身份，公开可见"></div>' +
          '<div class="field"><label>密码</label><input id="au-pwd" type="password" placeholder="至少 6 位"></div>' +
          '<div class="field"><label>手机号</label><input id="au-phone" type="tel" inputmode="numeric" maxlength="11" placeholder="仅用于日后找回密码，不公开"></div>') +
      '<label class="agree"><input type="checkbox" id="au-agree"><span>我已阅读并同意<a id="au-agree-link">《诚信声明》</a>，承诺如实发布信息、不冒领他人财物。</span></label>' +
      '<button class="btn primary block" id="au-submit" style="margin-top:16px">' + (authMode === 'login' ? '登 录' : '注 册 并 登 录') + '</button>' +
      '<div class="auth-tip">校内失物互助 · 信息保存 365 天<br>数据云端共享，换设备也能看到</div>' +
      '</div></div>';

    document.querySelectorAll('[data-mode]').forEach(function (b) {
      b.onclick = function () { authMode = b.getAttribute('data-mode'); renderAuth(); };
    });
    document.getElementById('au-agree-link').onclick = function (e) { e.preventDefault(); agreementSheet(); };
    var forgot = document.getElementById('au-forgot');
    if (forgot) forgot.onclick = function () { forgotSheet(document.getElementById('au-account').value); };

    document.getElementById('au-submit').onclick = function () {
      var agree = document.getElementById('au-agree').checked;
      if (!agree) { U.toast('请先勾选并同意《诚信声明》'); return; }
      var account = document.getElementById('au-account').value;
      var pwd = document.getElementById('au-pwd').value;
      if (authMode === 'login') {
        var r = S.login(account, pwd);
        if (!r.ok) { U.toast(r.msg); return; }
        U.toast('欢迎回来，' + r.user.nickname);
        go('home');
      } else {
        var rr = S.register({
          nickname: document.getElementById('au-nick').value,
          studentNo: account,
          phone: document.getElementById('au-phone').value,
          password: pwd
        });
        if (!rr.ok) { U.toast(rr.msg); return; }
        U.toast('注册成功，欢迎你，' + rr.user.nickname);
        go('home');
      }
    };
  }

  /* ---------------- 首页 ---------------- */

  var home = { q: '', topic: 'all', category: 'all', area: 'all', time: 'all', state: 'all', urgent: false };

  function noticeBlock() {
    var list = S.activeNotices();
    if (!list.length) return '<div class="notice" id="notice"></div>';
    var text = list.map(function (n) { return n.text; }).join('　·　');
    var dur = Math.max(14, Math.min(70, text.length * 0.34));
    return '<div class="notice on" id="notice">' + U.ICONS.speaker +
      '<div class="notice-vp"><div class="notice-track" style="animation-duration:' + dur + 's">' +
      '<span>' + esc(text) + '</span><span>' + esc(text) + '</span></div></div></div>';
  }

  function bindNotice() {
    var n = document.getElementById('notice');
    if (!n || !n.classList.contains('on')) return;
    var track = n.querySelector('.notice-track');
    var raw = S.activeNotices().map(function (x) { return x.text; }).join('　·　');
    var paused = false;
    n.addEventListener('click', function () {
      paused = !paused;
      if (paused) {
        n.classList.add('paused');
        track.style.animation = 'none';
        track.style.display = 'block';
        track.style.whiteSpace = 'normal';
        track.innerHTML = '<span style="display:block;white-space:normal;line-height:1.7">' + esc(raw) + '</span>';
        n.style.alignItems = 'flex-start';
      } else {
        n.classList.remove('paused');
        n.style.alignItems = '';
        track.style.display = '';
        track.style.whiteSpace = '';
        track.style.animation = '';
        track.innerHTML = '<span>' + esc(raw) + '</span><span>' + esc(raw) + '</span>';
      }
    });
  }

  function renderHome() {
    document.body.classList.add('mono');
    app().innerHTML =
      topbar().replace('</header>',
        '<div class="searchbar"><div class="search-field">' + U.ICONS.search +
        '<input id="q" type="search" placeholder="物品名称或关键词，如：校园卡、耳机" value="' + esc(home.q) + '" autocomplete="off"></div></div>' +
        noticeBlock() + '</header>') +
      '<div class="chips" id="chips"></div>' +
      '<div class="toolbar"><span id="stat"></span><span class="spacer"></span>' +
      '<button class="link-btn" id="urgentOnly">只看加急</button></div>' +
      '<div class="filters" id="filters"></div>' +
      '<div class="list" id="list"></div>' +
      tabbar('home');

    bindCommon();
    bindNotice();
    renderChips();
    renderFilters();

    var q = document.getElementById('q');
    var timer = null;
    q.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { home.q = q.value; renderList(); }, 300);
    });

    document.getElementById('urgentOnly').onclick = function () {
      home.urgent = !home.urgent;
      this.classList.toggle('strong', home.urgent);
      renderList();
    };

    renderList();
  }

  function renderChips() {
    var box = document.getElementById('chips');
    var items = [{ k: 'all', t: '全部话题' }].concat(S.TOPICS.map(function (t) { return { k: t, t: t }; }));
    box.innerHTML = items.map(function (it) {
      return '<button class="chip' + (home.topic === it.k ? ' on' : '') + '" data-topic="' + esc(it.k) + '">' + esc(it.t) + '</button>';
    }).join('');
    box.querySelectorAll('[data-topic]').forEach(function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-topic');
        home.topic = (home.topic === k && k !== 'all') ? 'all' : k;
        renderChips();
        renderList();
      };
    });
  }

  function selHTML(id, label, options, value) {
    return '<select class="filter-btn' + (value !== 'all' ? ' on' : '') + '" id="' + id + '">' +
      options.map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (o[0] === value ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      }).join('') + '</select>';
  }

  function renderFilters() {
    var box = document.getElementById('filters');
    var cats = [['all', '全部类别']].concat(S.CATEGORIES.map(function (c) { return [c, c]; }));
    var areas = [['all', '全部地点']].concat(S.PLACES.map(function (p) { return [p.name, p.name]; }));
    var times = [['all', '全部时间'], ['today', '今天'], ['3', '近 3 天'], ['7', '近 7 天']];
    var states = [['all', '全部状态'], ['open', '在架'], ['returned', '已归还']];
    box.innerHTML =
      selHTML('f-cat', '类别', cats, home.category) +
      selHTML('f-area', '地点', areas, home.area) +
      selHTML('f-time', '时间', times, home.time) +
      selHTML('f-state', '状态', states, home.state);

    box.querySelector('#f-cat').onchange = function () { home.category = this.value; renderFilters(); renderList(); };
    box.querySelector('#f-area').onchange = function () { home.area = this.value; renderFilters(); renderList(); };
    box.querySelector('#f-time').onchange = function () { home.time = this.value; renderFilters(); renderList(); };
    box.querySelector('#f-state').onchange = function () { home.state = this.value; renderFilters(); renderList(); };
  }

  function postQuery() {
    var since = 0;
    if (home.time === 'today') { var t = new Date(); t.setHours(0, 0, 0, 0); since = S.now() - t.getTime(); }
    else if (home.time === '3') since = 3 * 86400000;
    else if (home.time === '7') since = 7 * 86400000;
    return S.queryPosts({
      q: home.q, topic: home.topic, category: home.category, area: home.area,
      state: home.state, urgentOnly: home.urgent, since: since
    });
  }

  function renderList() {
    var list = postQuery();
    document.getElementById('stat').textContent =
      '浏览 ' + U.fmtCount(S.totalViews()) + '　·　共 ' + list.length + ' 条';
    var box = document.getElementById('list');
    if (!list.length) {
      var mine = S.me();
      box.innerHTML = '<div class="empty"><div class="empty-ico">🌿</div>' +
        '<p>这里还没有相关信息</p>' +
        '<p>' + (mine ? '捡到东西就发一条，丢东西也发一条' : '登录后即可发布与查找') + '</p></div>';
      return;
    }
    box.innerHTML = list.map(cardHTML).join('');
    box.querySelectorAll('.card-bd').forEach(function (el) {
      el.addEventListener('click', function () { go('post/' + el.getAttribute('data-id')); });
    });
    box.querySelectorAll('[data-menu]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        var p = S.postById(el.getAttribute('data-menu'));
        if (p) openPostMenu(p);
      });
    });
    box.querySelectorAll('[data-like]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var r = S.toggleLike(b.getAttribute('data-like'));
        if (!r.ok) { U.toast(r.msg); return; }
        b.classList.toggle('on', r.liked);
        b.innerHTML = (r.liked ? U.ICONS.heartFill : U.ICONS.heart) + '<span>' + r.count + '</span>';
      });
    });
  }

  function cardHTML(p) {
    var u = S.userById(p.authorId);
    var isAdmin = u && S.isAdmin(u);
    var urgent = S.urgentActive(p);
    var meId = S.me() ? S.me().id : null;
    var liked = meId ? S.isLiked(p.id, meId) : false;
    var likes = S.likeCount(p.id);
    var cmts = S.listComments(p.id).length;
    var photos = (p.photos || []).slice(0, 3);
    var typeTag = p.type === 'lost' ? '<span class="tag lost">我丢了</span>' : '<span class="tag">我捡到了</span>';

    return '<article class="card' + (urgent ? ' urgent' : '') + '">' +
      '<div class="card-hd">' + U.avatar(p.authorName) +
      '<div class="who"><div class="who-line"><span class="who-name">' + esc(p.authorName) + '</span>' +
      (isAdmin ? '<span class="badge admin">管理员</span>' : '') +
      (urgent ? '<span class="badge urgent">加急</span>' : '') +
      (p.status === 'returned' ? '<span class="badge">已' + (p.type === 'lost' ? '找到' : '归还') + '</span>' : '') +
      '</div><div class="who-meta">' + esc(U.fmtTime(p.createdAt)) + '　·　学号 ' + esc(p.authorNo) + '</div></div>' +
      '<button class="dots-btn" data-menu="' + p.id + '" aria-label="更多">⋮</button></div>' +
      '<div class="card-bd" data-id="' + p.id + '">' +
      '<h3 class="card-title">' + typeTag + esc(p.itemName) + '</h3>' +
      (p.desc ? '<p class="card-desc">' + esc(p.desc) + (p.topic ? ' <span class="topic">#' + esc(p.topic) + '</span>' : '') + '</p>' : (p.topic ? '<p class="card-desc"><span class="topic">#' + esc(p.topic) + '</span></p>' : '')) +
      '<div class="card-place">' + U.ICONS.pin + esc(p.place) + '</div>' +
      (photos.length ? '<div class="photos' + (photos.length === 1 ? ' single' : '') + '">' +
        photos.map(function (src) { return '<img src="' + src + '" alt="物品照片" loading="lazy">'; }).join('') + '</div>' : '') +
      '</div>' +
      '<div class="card-ft"><span class="ft-view">' + U.ICONS.eye + U.fmtCount(p.views || 0) + '</span>' +
      '<div class="ft-right"><button class="pill" data-cmt="' + p.id + '">' + U.ICONS.chat + (cmts || '评论') + '</button>' +
      '<button class="pill' + (liked ? ' on' : '') + '" data-like="' + p.id + '">' + (liked ? U.ICONS.heartFill : U.ICONS.heart) + '<span>' + likes + '</span></button>' +
      '</div></div></article>';
  }

  /* 三个点菜单 */
  function openPostMenu(p) {
    var me = S.me();
    var isMine = me && p.authorId === me.id;
    var isAdmin = me && S.isAdmin(me);
    var html = '<div class="sheet-title">分享至</div>' +
      '<div class="share-grid">' +
      '<button class="share-item" data-share-wx><span class="share-ico wx">' + U.ICONS.wechat + '</span>微信好友</button>' +
      '<button class="share-item" data-share-img><span class="share-ico amber">' + U.ICONS.share + '</span>生成分享图</button>' +
      '</div><div class="sheet-sep"></div><div class="share-grid">' +
      (isMine ? '' : '<button class="share-item" data-report><span class="share-ico line">' + U.ICONS.flag + '</span>举报</button>') +
      '<button class="share-item" data-copy><span class="share-ico line">' + U.ICONS.link + '</span>复制链接</button>' +
      (isMine || isAdmin ? '<button class="share-item" data-del><span class="share-ico line">' + U.ICONS.trash + '</span>删除帖子</button>' : '') +
      '</div><button class="sheet-cancel" data-close>取消</button>';

    var box = U.openSheet(html);
    box.querySelector('[data-close]').onclick = U.closeModal;

    var link = window.location.href.split('#')[0] + '#/post/' + p.id;

    box.querySelector('[data-share-wx]').onclick = function () {
      var ua = navigator.userAgent.toLowerCase();
      if (ua.indexOf('micromessenger') >= 0) {
        U.closeModal();
        U.toast('请点右上角「···」发送给朋友');
        return;
      }
      if (navigator.share) {
        navigator.share({ title: p.itemName, text: p.itemName + '｜' + p.place, url: link }).catch(function () {});
      } else {
        copyText(link);
      }
    };
    box.querySelector('[data-copy]').onclick = function () { copyText(link); };
    box.querySelector('[data-share-img]').onclick = function () {
      var imgBtn = this;
      imgBtn.disabled = true;
      U.buildShareImage(p).then(function (dataUrl) {
        imgBtn.disabled = false;
        U.openSheet('<div class="sheet-title">分享图已生成</div>' +
          '<img class="share-img" src="' + dataUrl + '" alt="分享图">' +
          '<div class="share-tip">长按图片保存到相册</div>' +
          '<button class="sheet-cancel" data-close>关闭</button>',
          { onMount: function (b2) { b2.querySelector('[data-close]').onclick = U.closeModal; } });
      }).catch(function (e) { imgBtn.disabled = false; U.toast(e.message || '生成失败'); });
    };
    var rbtn = box.querySelector('[data-report]');
    if (rbtn) rbtn.onclick = function () { reportDialog(p); };
    var dbtn = box.querySelector('[data-del]');
    if (dbtn) dbtn.onclick = function () {
      U.confirmDialog('删除这条信息？', '删除后不可恢复，评论与点赞也会一并清除。', '删除', true).then(function (yes) {
        if (!yes) return;
        var r = S.removePost(p.id);
        if (!r.ok) { U.toast(r.msg); return; }
        U.closeModal();
        U.toast('已删除');
        go('home');
      });
    };
  }

  function copyText(text) {
    var done = function () { U.toast('链接已复制'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { U.toast('复制失败，请手动复制：' + text); }
      ta.remove();
    }
  }

  function reportDialog(p) {
    var reason = S.REPORT_REASONS[0];
    var box = U.openSheet(
      '<div class="sheet-title">举报这条信息</div>' +
      '<div class="reasons">' + S.REPORT_REASONS.map(function (r, i) {
        return '<button class="reason' + (i === 0 ? ' on' : '') + '" data-r="' + esc(r) + '">' + esc(r) + '</button>';
      }).join('') + '</div>' +
      '<div class="field"><label>补充说明（选填）</label><input type="text" maxlength="60" id="rp-note" placeholder="一句话说明情况"></div>' +
      '<button class="btn primary block" id="rp-ok">提交举报</button>' +
      '<button class="sheet-cancel" data-close>取消</button>'
    );
    box.querySelectorAll('.reason').forEach(function (b) {
      b.onclick = function () {
        box.querySelectorAll('.reason').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        reason = b.getAttribute('data-r');
      };
    });
    box.querySelector('[data-close]').onclick = U.closeModal;
    box.querySelector('#rp-ok').onclick = function () {
      var r = S.addReport(p.id, reason, box.querySelector('#rp-note').value);
      U.toast(r.msg);
      if (r.ok) U.closeModal();
    };
  }

  /* ---------------- 详情 ---------------- */

  function renderDetail(id) {
    document.body.classList.remove('mono');
    var p = S.postById(id);
    if (!p) {
      app().innerHTML = subbar('信息详情') + '<div class="empty"><div class="empty-ico">🍂</div><p>这条信息不存在，可能已下架</p></div>';
      bindCommon();
      return;
    }
    S.viewPost(id);
    var me = S.me();
    var isMine = me && p.authorId === me.id;
    var isAdmin = me && S.isAdmin(me);
    var u = S.userById(p.authorId);
    var liked = me ? S.isLiked(p.id, me.id) : false;
    var likes = S.likeCount(p.id);
    var cmts = S.listComments(p.id);
    var photos = p.photos || [];

    var actions = '';
    if (me && !isMine) {
      actions += '<button class="btn ghost" id="d-msg">' + U.ICONS.chat + '联系发布人</button>';
    }
    actions += '<button class="btn" id="d-like">' + (liked ? U.ICONS.heartFill : U.ICONS.heart) + '<span>点赞 ' + likes + '</span></button>';
    actions += '<button class="btn" id="d-share">' + U.ICONS.share + '分享</button>';
    if (!isMine) actions += '<button class="btn" id="d-report">' + U.ICONS.flag + '举报</button>';
    if (isMine) {
      actions += '<button class="btn ghost" id="d-toggle">' + U.ICONS.check + (p.status === 'open' ? '标记已' + (p.type === 'lost' ? '找到' : '归还') : '重新上架') + '</button>';
      if (S.urgentActive(p)) actions += '<button class="btn" id="d-uncancel">取消加急</button>';
      actions += '<button class="btn danger" id="d-del">' + U.ICONS.trash + '删除</button>';
    }
    if (isAdmin && !isMine) actions += '<button class="btn danger" id="d-del">' + U.ICONS.trash + '删除</button>';

    app().innerHTML = subbar('信息详情') +
      '<div class="detail"><article class="detail-card">' +
      '<h1 class="detail-title">' + (p.type === 'lost' ? '<span class="tag lost">我丢了</span>' : '<span class="tag">我捡到了</span>') + esc(p.itemName) + '</h1>' +
      '<div class="detail-meta"><span>' + U.ICONS.eye + ' ' + U.fmtCount(p.views || 0) + ' 次浏览</span>' +
      '<span>' + U.ICONS.pin + ' ' + esc(p.place) + '</span>' +
      '<span>' + esc(U.fmtFull(p.createdAt)) + '</span></div>' +
      (p.desc ? '<p class="detail-desc">' + esc(p.desc) + '</p>' : '') +
      (p.topic ? '<div class="topic" style="margin-bottom:12px">#' + esc(p.topic) + '</div>' : '') +
      (photos.length ? '<div class="photos' + (photos.length === 1 ? ' single' : '') + '">' +
        photos.map(function (s2) { return '<img src="' + s2 + '" alt="物品照片">'; }).join('') + '</div>' : '') +
      '<div style="display:flex;gap:10px;align-items:center;margin-top:18px;padding-top:14px;border-top:1px solid var(--line)">' +
      U.avatar(p.authorName) +
      '<div style="flex:1"><div class="who-name">' + esc(p.authorName) +
      (u && S.isAdmin(u) ? ' <span class="badge admin">管理员</span>' : '') + '</div>' +
      '<div class="who-meta">学号 ' + esc(p.authorNo) + (p.status === 'returned' ? '　·　已' + (p.type === 'lost' ? '找到' : '归还') : '') + '</div></div></div>' +
      '<div class="detail-foot">' + actions + '</div>' +
      '</article>' +
      '<section class="section"><div class="section-hd"><h2>评论 ' + cmts.length + '</h2></div>' +
      '<div id="cmt-list">' + (cmts.length ? cmts.map(cmtHTML).join('') : '<div class="empty" style="padding:26px 0"><p>还没有人评论，来说点什么吧</p></div>') + '</div>' +
      (me ? '<div class="cmt-form"><textarea id="cmt-input" rows="2" maxlength="200" placeholder="友善评论，帮助失主更快找到东西"></textarea>' +
        '<button class="btn primary" id="cmt-send">发送</button></div>' : '') +
      '</section></div>';

    bindCommon();

    if (document.getElementById('d-msg')) {
      document.getElementById('d-msg').onclick = function () { go('chat/' + p.authorId + '?t=' + encodeURIComponent('你好，我想问一下「' + p.itemName + '」')); };
    }
    document.getElementById('d-like').onclick = function () {
      var r = S.toggleLike(p.id);
      if (!r.ok) { U.toast(r.msg); return; }
      this.innerHTML = (r.liked ? U.ICONS.heartFill : U.ICONS.heart) + '<span>点赞 ' + r.count + '</span>';
    };
    document.getElementById('d-share').onclick = function () { openPostMenu(p); };
    if (document.getElementById('d-report')) {
      document.getElementById('d-report').onclick = function () { reportDialog(p); };
    }
    if (document.getElementById('d-toggle')) {
      document.getElementById('d-toggle').onclick = function () {
        var r = S.markReturned(p.id, p.status === 'open');
        if (r.ok) { U.toast('已更新'); go('post/' + p.id); }
      };
    }
    if (document.getElementById('d-uncancel')) {
      document.getElementById('d-uncancel').onclick = function () {
        var r = S.cancelUrgent(p.id);
        if (r.ok) { U.toast('已取消加急'); go('post/' + p.id); }
      };
    }
    if (document.getElementById('d-del')) {
      document.getElementById('d-del').onclick = function () {
        U.confirmDialog('删除这条信息？', '删除后不可恢复。', '删除', true).then(function (yes) {
          if (!yes) return;
          var r = S.removePost(p.id);
          U.toast(r.ok ? '已删除' : r.msg);
          if (r.ok) go('home');
        });
      };
    }
    if (document.getElementById('cmt-send')) {
      document.getElementById('cmt-send').onclick = function () {
        var v = document.getElementById('cmt-input').value;
        var r = S.addComment(p.id, v);
        if (!r.ok) { U.toast(r.msg); return; }
        go('post/' + p.id);
      };
    }
    document.querySelectorAll('[data-cmt-del]').forEach(function (b) {
      b.onclick = function () {
        U.confirmDialog('删除这条评论？', '删除后其他人将看不到。', '删除', true).then(function (yes) {
          if (!yes) return;
          var r = S.removeComment(b.getAttribute('data-cmt-del'));
          U.toast(r.ok ? '已删除' : r.msg);
          if (r.ok) go('post/' + p.id);
        });
      };
    });
  }

  function cmtHTML(c) {
    var p = S.postById(c.postId);
    var u = S.userById(c.userId);
    var admin = u && S.isAdmin(u);
    var can = S.canDeleteComment(c, p);
    return '<div class="cmt">' + U.avatar(u ? u.nickname : '已注销') +
      '<div class="cmt-main"><div class="cmt-top"><span class="cmt-name">' + esc(u ? u.nickname : '已注销') + '</span>' +
      (admin ? '<span class="badge admin">管理员</span>' : '') +
      (p && c.userId === p.authorId ? '<span class="badge">楼主</span>' : '') +
      '<span>' + esc(U.fmtTime(c.createdAt)) + '</span></div>' +
      '<p class="cmt-text">' + esc(c.text) + '</p>' +
      '<div class="cmt-acts">' +
      (can ? '<button class="link-btn" data-cmt-del="' + c.id + '">删除</button>' : '') +
      '</div></div></div>';
  }

  /* ---------------- 发布 ---------------- */

  function renderPublish() {
    document.body.classList.remove('mono');
    var me = S.me();
    if (!me) { renderAuth(); return; }

    var draft = { type: 'found', category: '其他', area: '', sub: '', extra: '', photos: [], topic: '' };

    app().innerHTML = subbar('发布信息') +
      '<div class="form">' +
      '<div class="field"><label>我要发布</label><div class="seg" id="p-type">' +
      '<button data-t="found" class="on">我捡到了</button><button data-t="lost">我丢了</button></div></div>' +
      '<div class="field"><label>物品名称</label><input type="text" id="p-name" maxlength="40" placeholder="如：校园卡、黑色耳机、钥匙串"></div>' +
      '<div class="field"><label>类别</label><select id="p-cat">' +
      S.CATEGORIES.map(function (c) { return '<option value="' + c + '"' + (c === '其他' ? ' selected' : '') + '>' + c + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="field"><label>地点</label><div class="row"><select id="p-area"><option value="">请选择地点</option>' +
      S.PLACES.map(function (p) { return '<option value="' + p.name + '">' + p.name + '</option>'; }).join('') + '</select>' +
      '<select id="p-sub" style="display:none"></select></div>' +
      '<div id="p-extra-wrap" style="display:none;margin-top:10px"><input type="text" id="p-extra" maxlength="10" placeholder=""></div></div>' +
      '<div class="field"><label>补充描述（选填）</label><textarea id="p-desc" rows="4" maxlength="500" placeholder="颜色、品牌、时间、特征等，写得越具体越容易被认出"></textarea></div>' +
      '<div class="field"><label>话题（选填，单选）</label><div class="chips" style="padding:0" id="p-topics"></div></div>' +
      '<div class="field"><label>照片（最多 3 张，选填）</label><div class="uploader" id="p-photos"></div>' +
      '<div class="hint">照片会自动压缩后上传到云端，同学都能看到。</div></div>' +
      '<div class="field switch-row"><input type="checkbox" id="p-urgent" style="width:18px;height:18px;flex:0 0 auto">' +
      '<div class="txt">加急（24 小时内置顶，每天限 1 条）</div></div>' +
      '<button class="btn primary block" id="p-submit">发布</button>' +
      '<div class="hint" style="text-align:center;margin-top:12px">发布人显示为账号昵称与学号，手机号不公开</div>' +
      '</div>';

    bindCommon();

    document.querySelectorAll('#p-type button').forEach(function (b) {
      b.onclick = function () {
        document.querySelectorAll('#p-type button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        draft.type = b.getAttribute('data-t');
      };
    });

    document.getElementById('p-cat').onchange = function () { draft.category = this.value; };

    var areaSel = document.getElementById('p-area');
    var subSel = document.getElementById('p-sub');
    var extraWrap = document.getElementById('p-extra-wrap');
    var extraInput = document.getElementById('p-extra');

    areaSel.onchange = function () {
      draft.area = this.value;
      draft.sub = ''; draft.extra = '';
      var meta = S.placeMeta(draft.area);
      if (meta && meta.subs.length) {
        subSel.style.display = '';
        subSel.innerHTML = '<option value="">请选择具体位置</option>' +
          meta.subs.map(function (s) { return '<option value="' + s + '">' + s + '</option>'; }).join('');
      } else {
        subSel.style.display = 'none';
        subSel.innerHTML = '';
      }
      if (meta && meta.extra) {
        extraWrap.style.display = '';
        extraInput.placeholder = meta.extra === 'floor' ? '楼层，如 3（选填）' : '房间号，如 402（选填）';
      } else {
        extraWrap.style.display = 'none';
        extraInput.value = '';
      }
    };
    subSel.onchange = function () { draft.sub = this.value; };
    extraInput.oninput = function () { draft.extra = this.value; };

    var topicsBox = document.getElementById('p-topics');
    topicsBox.innerHTML = S.TOPICS.map(function (t) { return '<button class="chip" data-topic="' + t + '">' + t + '</button>'; }).join('');
    topicsBox.querySelectorAll('[data-topic]').forEach(function (b) {
      b.onclick = function () {
        var t = b.getAttribute('data-topic');
        var on = draft.topic === t;
        topicsBox.querySelectorAll('[data-topic]').forEach(function (x) { x.classList.remove('on'); });
        draft.topic = on ? '' : t;
        if (!on) b.classList.add('on');
      };
    });

    var photoBox = document.getElementById('p-photos');
    function drawPhotos() {
      photoBox.innerHTML = draft.photos.map(function (src, i) {
        return '<div class="thumb"><img src="' + src + '"><button data-rm="' + i + '">×</button></div>';
      }).join('') + (draft.photos.length < 3 ? '<button class="add" id="p-add">+ 添加照片</button>' : '');
      var add = document.getElementById('p-add');
      if (add) add.onclick = pickFile;
      photoBox.querySelectorAll('[data-rm]').forEach(function (b) {
        b.onclick = function () { draft.photos.splice(Number(b.getAttribute('data-rm')), 1); drawPhotos(); };
      });
    }
    var fileInput = document.createElement('input');
    fileInput.type = 'file'; fileInput.accept = 'image/*'; fileInput.style.display = 'none';
    document.body.appendChild(fileInput);
    function pickFile() { fileInput.click(); }
    fileInput.onchange = function () {
      var f = fileInput.files[0];
      if (!f) return;
      U.compressImage(f, 1280, 0.7).then(function (dataUrl) {
        draft.photos.push(dataUrl);
        drawPhotos();
      }).catch(function (e) { U.toast(e.message); });
      fileInput.value = '';
    };
    drawPhotos();

    document.getElementById('p-submit').onclick = function () {
      var meta = S.placeMeta(draft.area);
      var extraText = '';
      if (draft.extra) {
        extraText = (meta && meta.extra === 'floor') ? draft.extra + ' 层' : draft.extra;
      }
      var r = S.createPost({
        type: draft.type,
        itemName: document.getElementById('p-name').value,
        category: document.getElementById('p-cat').value,
        area: draft.area,
        sub: draft.sub,
        extra: extraText,
        desc: document.getElementById('p-desc').value,
        topic: draft.topic,
        photos: draft.photos,
        urgent: document.getElementById('p-urgent').checked
      });
      if (!r.ok) { U.toast(r.msg); return; }
      U.toast('发布成功');
      go('home');
    };
  }

  /* ---------------- 私信 ---------------- */

  function renderMessages() {
    document.body.classList.remove('mono');
    var me = S.me();
    if (!me) { renderAuth(); return; }
    var convs = S.conversations();
    app().innerHTML = subbar('私信') +
      (convs.length
        ? '<div style="margin:0 16px;background:var(--surface);border:1px solid var(--line);border-radius:16px;overflow:hidden;max-width:720px">' +
          convs.map(function (c) {
            var u = S.userById(c.peer);
            var name = u ? u.nickname : '已注销用户';
            return '<div class="conv" data-peer="' + c.peer + '">' + U.avatar(name) +
              '<div class="conv-main"><div class="conv-top"><span class="conv-name">' + esc(name) + '</span>' +
              (u && S.isAdmin(u) ? '<span class="badge admin">管理员</span>' : '') +
              '<span class="conv-time">' + esc(U.fmtTime(c.last.createdAt)) + '</span></div>' +
              '<div class="conv-last">' + esc(c.last.text) + (c.unread ? ' <span class="unread">' + c.unread + '</span>' : '') + '</div></div></div>';
          }).join('') + '</div>'
        : '<div class="empty"><div class="empty-ico">🔭</div><p>还没有收到任何消息</p><p>在详情页点「联系发布人」就能开聊</p></div>') +
      tabbar('messages');

    bindCommon();
    document.querySelectorAll('.conv').forEach(function (el) {
      el.onclick = function () { go('chat/' + el.getAttribute('data-peer')); };
    });
  }

  function renderChat(peerId, prefill) {
    document.body.classList.remove('mono');
    var me = S.me();
    if (!me) { renderAuth(); return; }
    var u = S.userById(peerId);
    if (!u) {
      app().innerHTML = subbar('私信') + '<div class="empty"><div class="empty-ico">🍂</div><p>对方账号不存在</p></div>';
      bindCommon();
      return;
    }
    S.markRead(peerId);
    var msgs = S.thread(peerId);

    app().innerHTML = subbar('与 ' + u.nickname) +
      '<div class="chat"><div class="chat-list">' +
      (msgs.length ? msgs.map(function (m) {
        var mine = m.from === me.id;
        return '<div class="msg' + (mine ? ' me' : '') + '">' + esc(m.text) +
          '<div style="font-size:11px;color:#98a49e;margin-top:4px;text-align:right">' + esc(U.fmtTime(m.createdAt)) + '</div></div>';
      }).join('') : '<div class="msg sys">还没有聊过，发一条消息开始吧</div>') +
      '</div></div>' +
      '<form class="chat-form" id="chat-form"><div class="inner">' +
      '<input type="text" id="chat-input" maxlength="300" placeholder="回复 ' + esc(u.nickname) + '" value="' + esc(prefill || '') + '">' +
      '<button class="btn primary" type="submit">发送</button></div></form>';

    bindCommon();
    var form = document.getElementById('chat-form');
    form.onsubmit = function (e) {
      e.preventDefault();
      var v = document.getElementById('chat-input').value;
      var r = S.sendMessage(peerId, v);
      if (!r.ok) { U.toast(r.msg); return; }
      go('chat/' + peerId);
    };
    window.scrollTo(0, document.body.scrollHeight);
  }

  /* ---------------- 我的 ---------------- */

  function renderMine() {
    document.body.classList.remove('mono');
    var me = S.me();
    if (!me) { renderAuth(); return; }
    var mine = S.queryPosts({ mine: me.id });
    var admin = S.isAdmin(me);

    app().innerHTML = subbar('我的') +
      '<div class="profile">' + U.avatar(me.nickname, 56) +
      '<div><div class="profile-name">' + esc(me.nickname) +
      (admin ? '<span class="badge admin">管理员</span>' : '') + '</div>' +
      '<div class="profile-sub">学号 ' + esc(me.studentNo) + '　·　注册于 ' + esc(U.fmtTime(me.createdAt)) + '</div></div></div>' +
      '<div class="menu-list">' +
      (admin ? '<button class="menu-item" data-go="admin">管理后台<span class="arrow">›</span></button>' : '') +
      '<button class="menu-item" id="m-notice">站内公告<span class="arrow">›</span></button>' +
      '<button class="menu-item danger" id="m-out">退出登录<span class="arrow">›</span></button>' +
      '</div>' +
      '<div class="section-hd" style="padding:18px 16px 6px;max-width:720px;margin:0 auto"><h2>我的发布 ' + mine.length + '</h2></div>' +
      '<div class="list" style="padding-top:0">' +
      (mine.length ? mine.map(function (p) { return mineCard(p); }).join('') : '<div class="empty"><div class="empty-ico">📮</div><p>你还没有发布过信息</p></div>') +
      '</div>' + tabbar('mine');

    bindCommon();
    document.getElementById('m-out').onclick = function () {
      U.confirmDialog('退出登录？', '退出后需要重新输入学号和密码。', '退出', true).then(function (yes) {
        if (yes) { S.logout(); go('home'); }
      });
    };
    document.getElementById('m-notice').onclick = function () {
      var ns = S.activeNotices();
      U.openSheet('<div class="sheet-title">站内公告</div>' +
        (ns.length ? ns.map(function (n) {
          return '<div style="padding:12px 0;border-bottom:1px dashed var(--line);font-size:14px;line-height:1.8;color:#c0392b">' + esc(n.text) +
            '<div style="font-size:11.5px;color:#7d8c85;margin-top:4px">' + esc(U.fmtFull(n.createdAt)) + '</div></div>';
        }).join('') : '<p style="text-align:center;color:#7d8c85;font-size:13px;padding:20px 0">暂无公告</p>') +
        '<button class="sheet-cancel" data-close>关闭</button>',
        { onMount: function (b) { b.querySelector('[data-close]').onclick = U.closeModal; } });
    };

    document.querySelectorAll('[data-open]').forEach(function (el) {
      el.onclick = function () { go('post/' + el.getAttribute('data-open')); };
    });
    document.querySelectorAll('[data-m-del]').forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        var id = b.getAttribute('data-m-del');
        U.confirmDialog('删除这条信息？', '删除后不可恢复。', '删除', true).then(function (yes) {
          if (!yes) return;
          var r = S.removePost(id);
          U.toast(r.ok ? '已删除' : r.msg);
          if (r.ok) renderMine();
        });
      };
    });
  }

  function mineCard(p) {
    return '<article class="card">' +
      '<div class="card-hd"><div class="who"><div class="who-line"><span class="who-name">' +
      (p.type === 'lost' ? '我丢了' : '我捡到了') + ' · ' + esc(p.itemName) + '</span>' +
      (S.urgentActive(p) ? '<span class="badge urgent">加急</span>' : '') +
      (p.status === 'returned' ? '<span class="badge">已结束</span>' : '') +
      '</div><div class="who-meta">' + esc(U.fmtTime(p.createdAt)) + '　·　' + esc(p.place) + '　·　浏览 ' + U.fmtCount(p.views || 0) + '</div></div></div>' +
      '<div class="card-ft" style="border-top:0;padding-top:4px">' +
      '<button class="btn sm" data-open="' + p.id + '">查看</button>' +
      '<button class="btn sm danger" data-m-del="' + p.id + '" style="margin-left:auto">删除</button>' +
      '</div></article>';
  }

  /* ---------------- 管理后台 ---------------- */

  var adminTab = 'reports';

  function renderAdmin(tab) {
    document.body.classList.remove('mono');
    var me = S.me();
    if (!me) { renderAuth(); return; }
    if (!S.isAdmin(me)) {
      app().innerHTML = subbar('管理后台') + '<div class="empty"><div class="empty-ico">🔒</div><p>只有管理员可以访问</p></div>';
      bindCommon();
      return;
    }
    adminTab = tab || adminTab;

    var tabs = [['reports', '举报处理'], ['posts', '帖子管理'], ['users', '用户管理'], ['notices', '公告']];
    app().innerHTML = subbar('管理后台') +
      '<div class="admin-tabs">' + tabs.map(function (t) {
        return '<button data-tab="' + t[0] + '" class="' + (adminTab === t[0] ? 'on' : '') + '">' + t[1] + '</button>';
      }).join('') + '</div><div id="admin-body"></div>';

    bindCommon();
    document.querySelectorAll('[data-tab]').forEach(function (b) {
      b.onclick = function () { renderAdmin(b.getAttribute('data-tab')); };
    });

    if (adminTab === 'reports') adminReports();
    else if (adminTab === 'posts') adminPosts();
    else if (adminTab === 'users') adminUsers();
    else adminNotices();
  }

  function adminReports() {
    var list = S.listReports();
    var pending = list.filter(function (r) { return r.status === 'pending'; }).length;
    var body = document.getElementById('admin-body');
    body.innerHTML = '<div class="stat-line"><span>待处理 ' + pending + ' 条</span><span>累计 ' + list.length + ' 条</span></div>' +
      '<div class="admin-list">' + (list.length ? list.map(function (r) {
        var p = S.postById(r.postId);
        var who = S.userById(r.reporterId);
        var statusText = r.status === 'pending' ? '待处理' : (r.status === 'resolved' ? '已删帖' : '已驳回');
        return '<div class="admin-item"><h4>' + (p ? esc(p.itemName) : '（帖子已删除）') + '</h4>' +
          '<div class="kv">原因：' + esc(r.reason) + (r.note ? '　备注：' + esc(r.note) : '') + '<br>' +
          '举报人：' + esc(who ? who.nickname : '—') + '　' + esc(U.fmtFull(r.createdAt)) + '<br>' +
          '状态：' + statusText + '</div>' +
          (r.status === 'pending'
            ? '<div class="acts"><button class="btn sm danger" data-r-del="' + r.id + '">删除帖子</button>' +
              '<button class="btn sm" data-r-ign="' + r.id + '">忽略</button></div>'
            : '<div class="acts"><button class="btn sm" data-r-view="' + r.postId + '"' + (p ? '' : ' disabled') + '>查看帖子</button></div>') +
          '</div>';
      }).join('') : '<div class="empty"><p>暂时没有举报</p></div>') + '</div>';

    body.querySelectorAll('[data-r-del]').forEach(function (b) {
      b.onclick = function () {
        var r = S.handleReport(b.getAttribute('data-r-del'), 'delete');
        U.toast(r.ok ? '已删除帖子并处理' : r.msg);
        adminReports();
      };
    });
    body.querySelectorAll('[data-r-ign]').forEach(function (b) {
      b.onclick = function () {
        var r = S.handleReport(b.getAttribute('data-r-ign'), 'ignore');
        U.toast(r.ok ? '已忽略' : r.msg);
        adminReports();
      };
    });
    body.querySelectorAll('[data-r-view]').forEach(function (b) {
      b.onclick = function () { go('post/' + b.getAttribute('data-r-view')); };
    });
  }

  function adminPosts() {
    var q = '';
    var body = document.getElementById('admin-body');
    function draw() {
      var list = S.queryPosts({ q: q });
      body.innerHTML = '<div style="padding:0 16px 10px"><input type="search" id="ad-q" placeholder="搜索物品名称或关键词" value="' + esc(q) + '" style="max-width:520px"></div>' +
        '<div class="admin-list">' + (list.length ? list.map(function (p) {
          return '<div class="admin-item"><h4>' + esc(p.itemName) + '　<span style="font-size:12px;color:#7d8c85">' + (p.type === 'lost' ? '我丢了' : '我捡到了') + '</span></h4>' +
            '<div class="kv">发布人 ' + esc(p.authorName) + '（' + esc(p.authorNo) + '）　' + esc(U.fmtFull(p.createdAt)) + '<br>' +
            esc(p.place) + '　浏览 ' + U.fmtCount(p.views || 0) + '　评论 ' + S.listComments(p.id).length + '　' +
            (p.status === 'returned' ? '已结束' : '在架') + '</div>' +
            '<div class="acts"><button class="btn sm" data-p-view="' + p.id + '">查看</button>' +
            '<button class="btn sm danger" data-p-del="' + p.id + '">删除</button></div></div>';
        }).join('') : '<div class="empty"><p>没有匹配的帖子</p></div>') + '</div>';
      var input = document.getElementById('ad-q');
      input.oninput = function () { q = input.value; draw(); };
      body.querySelectorAll('[data-p-del]').forEach(function (b) {
        b.onclick = function () {
          U.confirmDialog('删除这条帖子？', '会同时删除其评论与点赞。', '删除', true).then(function (yes) {
            if (!yes) return;
            var r = S.removePost(b.getAttribute('data-p-del'));
            U.toast(r.ok ? '已删除' : r.msg);
            draw();
          });
        };
      });
      body.querySelectorAll('[data-p-view]').forEach(function (b) {
        b.onclick = function () { go('post/' + b.getAttribute('data-p-view')); };
      });
    }
    draw();
  }

  function adminUsers() {
    var list = S.usersList();
    var body = document.getElementById('admin-body');
    body.innerHTML = '<div class="stat-line"><span>注册用户 ' + list.length + ' 人</span></div>' +
      '<div class="admin-list">' + list.map(function (u) {
        return '<div class="admin-item"><h4>' + esc(u.nickname) +
          (u.isAdmin ? ' <span class="badge admin">管理员</span>' : '') +
          (u.banned ? ' <span class="badge urgent">已封禁</span>' : '') + '</h4>' +
          '<div class="kv">学号 ' + esc(u.studentNo) + '　注册于 ' + esc(U.fmtFull(u.createdAt)) + '<br>发帖 ' + u.posts + ' 条</div>' +
          '<div class="acts">' + (u.isAdmin ? '' : (u.banned
            ? '<button class="btn sm" data-unban="' + u.id + '">解封</button>'
            : '<button class="btn sm danger" data-ban="' + u.id + '">封禁</button>')) + '</div></div>';
      }).join('') + '</div>';

    body.querySelectorAll('[data-ban]').forEach(function (b) {
      b.onclick = function () {
        var r = S.setBan(b.getAttribute('data-ban'), true);
        U.toast(r.ok ? '已封禁' : r.msg);
        adminUsers();
      };
    });
    body.querySelectorAll('[data-unban]').forEach(function (b) {
      b.onclick = function () {
        var r = S.setBan(b.getAttribute('data-unban'), false);
        U.toast(r.ok ? '已解封' : r.msg);
        adminUsers();
      };
    });
  }

  function adminNotices() {
    var list = S.allNotices();
    var body = document.getElementById('admin-body');
    body.innerHTML = '<div style="padding:0 16px 12px;max-width:720px">' +
      '<textarea id="nt-text" rows="3" maxlength="200" placeholder="公告内容，最多 200 字，会以红字在首页搜索栏下方滚动"></textarea>' +
      '<button class="btn primary block" id="nt-add" style="margin-top:10px">发布公告</button></div>' +
      '<div class="admin-list">' + (list.length ? list.map(function (n) {
        return '<div class="admin-item"><h4 style="color:#c0392b">' + esc(n.text) + '</h4>' +
          '<div class="kv">' + esc(U.fmtFull(n.createdAt)) + '　' + (n.active ? '启用中' : '已停用') + '</div>' +
          '<div class="acts"><button class="btn sm" data-nt-toggle="' + n.id + '">' + (n.active ? '停用' : '启用') + '</button>' +
          '<button class="btn sm danger" data-nt-del="' + n.id + '">删除</button></div></div>';
      }).join('') : '<div class="empty"><p>还没有公告</p></div>') + '</div>';

    document.getElementById('nt-add').onclick = function () {
      var r = S.addNotice(document.getElementById('nt-text').value);
      U.toast(r.ok ? '公告已发布' : r.msg);
      if (r.ok) adminNotices();
    };
    body.querySelectorAll('[data-nt-toggle]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-nt-toggle');
        var n = S.allNotices().filter(function (x) { return x.id === id; })[0];
        S.updateNotice(id, { active: !n.active });
        adminNotices();
      };
    });
    body.querySelectorAll('[data-nt-del]').forEach(function (b) {
      b.onclick = function () {
        U.confirmDialog('删除这条公告？', '', '删除', true).then(function (yes) {
          if (!yes) return;
          S.removeNotice(b.getAttribute('data-nt-del'));
          adminNotices();
        });
      };
    });
  }

  window.P = {
    renderAuth: renderAuth, renderHome: renderHome, renderDetail: renderDetail,
    renderPublish: renderPublish, renderMessages: renderMessages, renderChat: renderChat,
    renderMine: renderMine, renderAdmin: renderAdmin
  };
})();
