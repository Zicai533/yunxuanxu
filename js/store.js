/* ==========================================================================
   云萱叙 · 数据层（Supabase 云端版）
   - 读：启动时把云端数据整体拉到内存，之后所有读取都走内存，页面代码无感
   - 写：先改内存（界面立即响应），再异步推送到云端；失败自动重试
   - 图片：上传到 Supabase Storage 的 photos 桶，库里只存 URL
   - 兼容：首次启动会把旧 localStorage 里的数据搬到云端
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.YX_CONFIG || {};
  var BASE = String(CFG.url || '').replace(/\/+$/, '');
  var KEY = CFG.key || '';

  var SESSION_KEY = 'yx_session';
  var DEVICE_KEY = 'yx_device';
  var ATTEMPT_KEY = 'yx_reset_attempts';
  var LEGACY_KEY = 'yx_db_v1';      // 旧本地库，仅用于一次性迁移
  var QUEUE_KEY = 'yx_cloud_queue_v1';

  /* 管理员白名单：这里的学号登录后即为管理员 */
  var ADMIN_NOS = ['2026040481'];

  var YEAR_MS = 365 * 24 * 60 * 60 * 1000;
  var VIEW_DEDUPE_MS = 30 * 60 * 1000;
  var URGENT_MS = 24 * 60 * 60 * 1000;
  var POLL_MS = 15000;

  var CATEGORIES = ['证件卡包', '手机数码', '电脑平板', '书籍资料', '钥匙', '衣物配饰', '水杯餐具', '体育器材', '雨具', '其他'];
  var TOPICS = ['证件卡包', '手机平板', '耳机数码', '书籍资料', '钥匙雨伞', '衣物配饰', '水杯餐具', '体育器材', '其他'];
  var REPORT_REASONS = ['虚假信息', '广告或推销', '冒领', '辱骂攻击', '其他'];

  var PLACES = [
    { name: '食堂', subs: ['紫竹一', '紫竹二', '紫竹三', '紫竹四', '玉兰一', '玉兰二'] },
    { name: '宿舍', subs: ['樱花苑1', '樱花苑2', '樱花苑3', '樱花苑4', '樱花苑5', '樱花苑6', '樱花苑7',
      '紫竹苑1', '紫竹苑2', '紫竹苑3', '紫竹苑4', '玉兰苑1', '玉兰苑2', '玉兰苑3', '玉兰苑4'], extra: 'floor' },
    { name: '操场', subs: ['风雨操场', '北操场'] },
    { name: '实验楼', subs: ['A座', 'B座', 'C座', 'D座', 'E座', 'F座', 'G座'], extra: 'floor' },
    { name: '工训楼', subs: [], extra: 'room' },
    { name: '图书馆', subs: [], extra: 'floor' },
    { name: '第一教学楼', subs: [], extra: 'room' },
    { name: '第二教学楼', subs: [], extra: 'room' },
    { name: '机电信息楼', subs: [], extra: 'room' },
    { name: '文理楼', subs: [], extra: 'room' }
  ];

  /* ---------------- 内存缓存 ---------------- */

  var C = { users: [], posts: [], comments: [], likes: [], reports: [], notices: [], messages: [], viewLog: [] };
  var QUEUE = [];
  var syncing = false, ready = false, polled = false;
  var listeners = [];

  function now() { return Date.now(); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function ts(v) { return v ? new Date(v).getTime() : 0; }
  function iso(n) { return n ? new Date(n).toISOString() : null; }

  function hashPwd(s) {
    var h = 5381, i, str = 'yunxuanxu$' + String(s);
    for (i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return 'h' + h.toString(36);
  }
  function hashPhone(p) { return hashPwd('phone$' + String(p || '').replace(/\s/g, '')); }

  function deviceKey() {
    var k = null;
    try { k = localStorage.getItem(DEVICE_KEY); } catch (e) { }
    if (!k) {
      k = 'd' + Math.random().toString(36).slice(2, 10);
      try { localStorage.setItem(DEVICE_KEY, k); } catch (e) { }
    }
    return k;
  }

  /* ---------------- 与云端通信 ---------------- */

  function rest(method, path, body, prefer) {
    var headers = { apikey: KEY, Authorization: 'Bearer ' + KEY };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (prefer) headers.Prefer = prefer;
    return fetch(BASE + '/rest/v1/' + path, {
      method: method, headers: headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    }).then(function (r) {
      if (r.ok) {
        return r.status === 204 ? null : r.text().then(function (t) { return t ? JSON.parse(t) : null; });
      }
      return r.text().then(function (t) {
        var e = new Error('HTTP ' + r.status + ' ' + String(t).slice(0, 160));
        e.status = r.status;
        throw e;
      });
    });
  }

  function dataUrlToBlob(d) {
    var parts = String(d).split(',');
    var mime = (parts[0].match(/data:([^;]+)/) || [])[1] || 'image/jpeg';
    var bin = atob(parts[1] || '');
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  function uploadOne(path, dataUrl) {
    var blob = dataUrlToBlob(dataUrl);
    return fetch(BASE + '/storage/v1/object/photos/' + path, {
      method: 'POST',
      headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': blob.type, 'x-upsert': 'true' },
      body: blob
    }).then(function (r) {
      if (!r.ok) {
        return r.text().then(function (t) { throw new Error('图片上传失败 ' + r.status + ' ' + String(t).slice(0, 80)); });
      }
      return BASE + '/storage/v1/object/public/photos/' + path;
    });
  }

  function uploadPhotos(postId, photos) {
    var out = [], chain = Promise.resolve();
    photos.forEach(function (d, i) {
      chain = chain.then(function () {
        if (String(d).indexOf('data:') !== 0) { out.push(d); return; }
        return uploadOne(postId + '/' + i + '.jpg', d).then(function (url) { out.push(url); });
      });
    });
    return chain.then(function () { return out; });
  }

  /* ---------------- 行 ↔ 对象 ---------------- */

  function userFrom(r) {
    return {
      id: r.id, nickname: r.nickname, studentNo: r.student_no,
      phoneHash: r.phone_hash, pwd: r.pwd_hash,
      banned: !!r.banned, createdAt: ts(r.created_at)
    };
  }
  function userTo(u) {
    return {
      id: u.id, nickname: u.nickname, student_no: u.studentNo,
      phone_hash: u.phoneHash, pwd_hash: u.pwd,
      banned: !!u.banned, created_at: iso(u.createdAt) || new Date().toISOString()
    };
  }

  function postFrom(r) {
    return {
      id: r.id, type: r.type, itemName: r.item_name,
      category: r.category || '', area: r.area || '', sub: r.sub || '', extra: r.extra || '',
      place: r.place || '', desc: r.descr || '', topic: r.topic || '',
      photos: (r.photos || []).slice(0, 3),
      authorId: r.author_id, authorName: r.author_name, authorNo: r.author_no,
      status: r.status || 'open', views: r.views || 0,
      urgentAt: ts(r.urgent_at), urgentUntil: ts(r.urgent_until), createdAt: ts(r.created_at)
    };
  }
  function postTo(p, photos) {
    return {
      id: p.id, type: p.type, item_name: p.itemName,
      category: p.category || null, area: p.area || null, sub: p.sub || null, extra: p.extra || null,
      place: p.place || null, descr: p.desc || null, topic: p.topic || null,
      photos: photos || [],
      author_id: p.authorId, author_name: p.authorName, author_no: p.authorNo,
      status: p.status, views: p.views || 0,
      urgent_at: iso(p.urgentAt), urgent_until: iso(p.urgentUntil),
      created_at: iso(p.createdAt) || new Date().toISOString()
    };
  }

  function commentFrom(r) { return { id: r.id, postId: r.post_id, userId: r.user_id, text: r.body, createdAt: ts(r.created_at) }; }
  function commentTo(o) { return { id: o.id, post_id: o.postId, user_id: o.userId, body: o.text, created_at: iso(o.createdAt) || new Date().toISOString() }; }

  function likeFrom(r) { return { id: r.id, postId: r.post_id, userId: r.user_id, at: ts(r.created_at) }; }
  function likeTo(o) { return { id: o.id, post_id: o.postId, user_id: o.userId, created_at: iso(o.at) || new Date().toISOString() }; }

  function reportFrom(r) {
    return {
      id: r.id, postId: r.post_id, reporterId: r.reporter_id, reason: r.reason,
      note: r.note || '', status: r.status || 'pending',
      createdAt: ts(r.created_at), handledAt: ts(r.handled_at)
    };
  }
  function reportTo(o) {
    return {
      id: o.id, post_id: o.postId, reporter_id: o.reporterId, reason: o.reason,
      note: o.note || null, status: o.status || 'pending',
      created_at: iso(o.createdAt) || new Date().toISOString(), handled_at: iso(o.handledAt)
    };
  }

  function noticeFrom(r) { return { id: r.id, text: r.body, active: !!r.active, createdAt: ts(r.created_at), createdBy: r.created_by }; }
  function noticeTo(o) {
    return { id: o.id, body: o.text, active: !!o.active, created_at: iso(o.createdAt) || new Date().toISOString(), created_by: o.createdBy || null };
  }

  function msgFrom(r) { return { id: r.id, from: r.from_id, to: r.to_id, text: r.body, createdAt: ts(r.created_at), read: !!r.read }; }
  function msgTo(o) {
    return { id: o.id, from_id: o.from, to_id: o.to, body: o.text, read: !!o.read, created_at: iso(o.createdAt) || new Date().toISOString() };
  }

  function viewFrom(r) { return { id: r.id, postId: r.post_id, dev: r.dev, at: ts(r.at) }; }

  /* ---------------- 整体拉取 ---------------- */

  /* 还没写进云端的本地改动，拉取后要重新盖回去，
     否则刚注册/刚发的帖子会被云端旧数据"抹掉" */
  var FROM = {
    users: userFrom, posts: postFrom, comments: commentFrom, likes: likeFrom,
    reports: reportFrom, notices: noticeFrom, messages: msgFrom
  };

  function findById(arr, id) {
    for (var i = 0; i < arr.length; i++) { if (arr[i].id === id) return i; }
    return -1;
  }

  function applyPending() {
    QUEUE.forEach(function (op) {
      if (op.t === 'up' && FROM[op.table] && C[op.table]) {
        var row = FROM[op.table](op.row);
        if (findById(C[op.table], row.id) < 0) C[op.table].push(row);
      } else if (op.t === 'post') {
        var p = postFrom(op.row);
        if (findById(C.posts, p.id) < 0) C.posts.push(p);
      } else if (op.t === 'view') {
        if (findById(C.viewLog, op.postId + '|' + op.dev) < 0) {
          C.viewLog.push({ id: op.postId + '|' + op.dev, postId: op.postId, dev: op.dev, at: Date.now() });
        }
      } else if (op.t === 'del' && /^id=eq\./.test(op.filter || '') && C[op.table]) {
        var idx = findById(C[op.table], decodeURIComponent(op.filter.slice(6)));
        if (idx >= 0) C[op.table].splice(idx, 1);
      }
    });
  }

  function pull() {
    return Promise.all([
      rest('GET', 'users?select=*'),
      rest('GET', 'posts?select=*&limit=800'),
      rest('GET', 'comments?select=*&limit=2000'),
      rest('GET', 'likes?select=*&limit=3000'),
      rest('GET', 'reports?select=*&limit=800'),
      rest('GET', 'notices?select=*&limit=200'),
      rest('GET', 'messages?select=*&limit=3000'),
      rest('GET', 'view_log?select=*&limit=3000')
    ]).then(function (res) {
      C.users = (res[0] || []).map(userFrom);
      C.posts = (res[1] || []).map(postFrom);
      C.comments = (res[2] || []).map(commentFrom);
      C.likes = (res[3] || []).map(likeFrom);
      C.reports = (res[4] || []).map(reportFrom);
      C.notices = (res[5] || []).map(noticeFrom);
      C.messages = (res[6] || []).map(msgFrom);
      C.viewLog = (res[7] || []).map(viewFrom);
      applyPending();
    });
  }

  /* ---------------- 写入队列 ---------------- */

  function persistQueue() { try { localStorage.setItem(QUEUE_KEY, JSON.stringify(QUEUE)); } catch (e) { } }
  function restoreQueue() { try { QUEUE = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]') || []; } catch (e) { QUEUE = []; } }

  function runOp(op) {
    if (op.t === 'up') {
      return rest('POST', op.table, [op.row], 'resolution=merge-duplicates,return=minimal');
    }
    if (op.t === 'del') {
      return rest('DELETE', op.table + '?' + op.filter, undefined, 'return=minimal');
    }
    if (op.t === 'patch') {
      return rest('PATCH', op.table + '?' + op.filter, op.body, 'return=minimal');
    }
    if (op.t === 'post') {
      return uploadPhotos(op.row.id, op.photos || []).then(function (urls) {
        op.row.photos = urls;
        return rest('POST', 'posts', [op.row], 'resolution=merge-duplicates,return=minimal');
      }).then(function () {
        var p = C.posts.filter(function (x) { return x.id === op.row.id; })[0];
        if (p && op.row.photos.length) p.photos = op.row.photos.slice();
      });
    }
    if (op.t === 'view') {
      return Promise.all([
        rest('POST', 'view_log', [{ id: op.postId + '|' + op.dev, post_id: op.postId, dev: op.dev, at: new Date().toISOString() }],
          'resolution=merge-duplicates,return=minimal'),
        rest('POST', 'rpc/bump_views', { pid: op.postId })
      ]);
    }
    return Promise.resolve();
  }

  function drain() {
    if (!QUEUE.length) return Promise.resolve();
    var op = QUEUE[0];
    return runOp(op).then(function () {
      QUEUE.shift(); persistQueue();
      return drain();
    }).catch(function (e) {
      console.warn('[云萱叙] 同步失败，稍后重试：', e && e.message, op);
    });
  }

  /* 所有写入串成一条链，保证顺序，也保证 flush() 能真的等到写完 */
  var drainChain = Promise.resolve();
  function flush() {
    drainChain = drainChain.then(drain, drain);
    return drainChain;
  }

  function enqueue(op) { QUEUE.push(op); persistQueue(); flush(); }

  function notify() {
    listeners.forEach(function (fn) { try { fn(); } catch (e) { } });
  }

  function sync() {
    if (syncing) return Promise.resolve();
    syncing = true;
    return pull().then(function () {
      syncing = false;
      notify();
      return flush();
    }).catch(function (e) {
      syncing = false;
      console.warn('[云萱叙] 云端读取失败：', e && e.message);
    });
  }

  /* ---------------- 旧数据迁移 ---------------- */

  function readLegacy() {
    try {
      var raw = localStorage.getItem(LEGACY_KEY);
      var d = raw ? JSON.parse(raw) : null;
      return (d && typeof d === 'object') ? d : null;
    } catch (e) { return null; }
  }

  function migrate(legacy) {
    if (!legacy) return;
    var has = {};
    C.users.forEach(function (u) { has['u:' + u.studentNo] = 1; });
    (legacy.users || []).forEach(function (u) {
      if (has['u:' + u.studentNo]) return;
      has['u:' + u.studentNo] = 1;
      QUEUE.push({
        t: 'up', table: 'users', row: {
          id: u.id, nickname: u.nickname, student_no: u.studentNo,
          phone_hash: hashPhone(u.phone), pwd_hash: u.pwd,
          banned: !!u.banned, created_at: iso(u.createdAt) || new Date().toISOString()
        }
      });
    });

    var pid = {};
    C.posts.forEach(function (p) { pid[p.id] = 1; });
    (legacy.posts || []).forEach(function (p) {
      if (pid[p.id]) return;
      pid[p.id] = 1;
      QUEUE.push({ t: 'post', row: postTo(p, []), photos: (p.photos || []).slice(0, 3) });
    });

    var cid = {};
    C.comments.forEach(function (c) { cid[c.id] = 1; });
    (legacy.comments || []).forEach(function (c) {
      if (cid[c.id]) return; cid[c.id] = 1;
      QUEUE.push({ t: 'up', table: 'comments', row: commentTo(c) });
    });

    var lid = {};
    C.likes.forEach(function (l) { lid[l.id] = 1; });
    (legacy.likes || []).forEach(function (l) {
      if (lid[l.id]) return; lid[l.id] = 1;
      QUEUE.push({ t: 'up', table: 'likes', row: likeTo(l) });
    });

    var rid = {};
    C.reports.forEach(function (r) { rid[r.id] = 1; });
    (legacy.reports || []).forEach(function (r) {
      if (rid[r.id]) return; rid[r.id] = 1;
      QUEUE.push({ t: 'up', table: 'reports', row: reportTo(r) });
    });

    var nid = {};
    C.notices.forEach(function (n) { nid[n.id] = 1; });
    (legacy.notices || []).forEach(function (n) {
      if (nid[n.id]) return; nid[n.id] = 1;
      QUEUE.push({ t: 'up', table: 'notices', row: noticeTo(n) });
    });

    var mid = {};
    C.messages.forEach(function (m) { mid[m.id] = 1; });
    (legacy.messages || []).forEach(function (m) {
      if (mid[m.id]) return; mid[m.id] = 1;
      QUEUE.push({ t: 'up', table: 'messages', row: msgTo(m) });
    });

    persistQueue();
  }

  /* ---------------- 启动 ---------------- */

  function boot() {
    if (ready) return Promise.resolve();
    restoreQueue();
    var legacy = readLegacy();
    return pull().then(function () {
      migrate(legacy);
      return flush();
    }).catch(function (e) {
      console.warn('[云萱叙] 启动时无法连接云端，先用本地缓存显示：', e && e.message);
    }).then(function () {
      ready = true;
      notify();
      if (!polled) {
        polled = true;
        setInterval(function () { if (!document.hidden) sync(); }, POLL_MS);
      }
    });
  }

  function onSync(fn) { if (typeof fn === 'function') listeners.push(fn); }

  /* ---------------- 会话与用户 ---------------- */

  function sessionUserId() {
    try { return localStorage.getItem(SESSION_KEY) || null; } catch (e) { return null; }
  }

  function setSession(id) {
    try { localStorage.setItem(SESSION_KEY, id || ''); } catch (e) { }
    if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('yx:session'));
  }

  function me() {
    var id = sessionUserId();
    if (!id) return null;
    var u = C.users.filter(function (x) { return x.id === id; })[0];
    if (!u || u.banned) return null;
    return u;
  }

  function isAdmin(u) { return !!u && ADMIN_NOS.indexOf(u.studentNo) >= 0; }
  function userById(id) { return C.users.filter(function (x) { return x.id === id; })[0] || null; }
  function nicknameOf(id) { var u = userById(id); return u ? u.nickname : '已注销用户'; }
  function studentNoOf(id) { var u = userById(id); return u ? u.studentNo : ''; }

  function studentNoOK(no) { return /^\d{6,20}$/.test(no); }
  function phoneOK(ph) { return /^1[3-9]\d{9}$/.test(ph); }

  function register(data) {
    var nickname = (data.nickname || '').trim();
    var studentNo = (data.studentNo || '').trim();
    var phone = (data.phone || '').replace(/\s/g, '');
    var password = data.password || '';

    if (nickname.length < 2 || nickname.length > 16) return { ok: false, msg: '昵称请填 2–16 个字' };
    if (!studentNoOK(studentNo)) return { ok: false, msg: '学号应为 6–20 位数字' };
    if (!phoneOK(phone)) return { ok: false, msg: '手机号格式不正确' };
    if (password.length < 6) return { ok: false, msg: '密码至少 6 位' };

    if (C.users.some(function (u) { return u.studentNo === studentNo; })) {
      return { ok: false, msg: '这个学号已经注册过了，直接登录即可' };
    }
    var ph = hashPhone(phone);
    if (C.users.some(function (u) { return u.phoneHash === ph; })) {
      return { ok: false, msg: '这个手机号已经被使用' };
    }

    var user = {
      id: uid(), nickname: nickname, studentNo: studentNo,
      phoneHash: ph, pwd: hashPwd(password), createdAt: now(), banned: false
    };
    C.users.push(user);
    enqueue({ t: 'up', table: 'users', row: userTo(user) });
    setSession(user.id);
    return { ok: true, user: user };
  }

  function login(account, password) {
    var acc = (account || '').trim().replace(/\s/g, '');
    var ph = hashPhone(acc);
    var u = C.users.filter(function (x) { return x.studentNo === acc || x.phoneHash === ph; })[0];
    if (!u) return { ok: false, msg: '学号 / 手机号或密码不正确' };
    if (u.banned) return { ok: false, msg: '账号已被封禁，如有疑问请联系管理员' };
    if (u.pwd !== hashPwd(password || '')) return { ok: false, msg: '学号 / 手机号或密码不正确' };
    setSession(u.id);
    return { ok: true, user: u };
  }

  function logout() { setSession(null); }

  function resetPassword(studentNo, phone, newPwd) {
    var no = (studentNo || '').trim();
    var ph = hashPhone(phone);
    if (String(newPwd || '').length < 6) return { ok: false, msg: '新密码至少 6 位' };

    var list = [];
    try { list = JSON.parse(localStorage.getItem(ATTEMPT_KEY) || '[]'); } catch (e) { list = []; }
    var win = now() - 10 * 60 * 1000;
    list = list.filter(function (x) { return x.at > win; });
    if (list.filter(function (x) { return x.no === no; }).length >= 3) {
      return { ok: false, msg: '尝试次数过多，请 10 分钟后再试' };
    }

    var u = C.users.filter(function (x) { return x.studentNo === no && x.phoneHash === ph; })[0];
    if (!u) {
      list.push({ no: no, at: now() });
      try { localStorage.setItem(ATTEMPT_KEY, JSON.stringify(list)); } catch (e) { }
      return { ok: false, msg: '学号与手机号不匹配' };
    }
    u.pwd = hashPwd(newPwd);
    enqueue({ t: 'patch', table: 'users', filter: 'id=eq.' + encodeURIComponent(u.id), body: { pwd_hash: u.pwd } });
    try { localStorage.setItem(ATTEMPT_KEY, '[]'); } catch (e) { }
    return { ok: true, msg: '密码已重置，请用新密码登录' };
  }

  /* ---------------- 地点文本 ---------------- */

  function placeMeta(areaName) {
    return PLACES.filter(function (p) { return p.name === areaName; })[0] || null;
  }

  function buildPlace(area, sub, extra) {
    return [area, sub, extra].filter(Boolean).join(' · ');
  }

  /* ---------------- 帖子 ---------------- */

  function urgentActive(p) { return !!(p.urgentUntil && p.urgentUntil > now() && p.status === 'open'); }
  function visiblePost(p) { return now() - p.createdAt < YEAR_MS; }

  function postById(id) {
    var p = C.posts.filter(function (x) { return x.id === id; })[0] || null;
    if (!p || !visiblePost(p)) return null;
    return p;
  }

  function urgentUsedToday(userId) {
    var t = new Date();
    var key = t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate();
    return C.posts.some(function (p) {
      if (p.authorId !== userId || !p.urgentAt) return false;
      var pt = new Date(p.urgentAt);
      return (pt.getFullYear() + '-' + (pt.getMonth() + 1) + '-' + pt.getDate()) === key;
    });
  }

  function createPost(data) {
    var u = me();
    if (!u) return { ok: false, msg: '请先登录' };
    if (!data.itemName || !data.itemName.trim()) return { ok: false, msg: '请填写物品名称' };
    if (!data.area) return { ok: false, msg: '请选择地点' };
    if (data.urgent && urgentUsedToday(u.id)) return { ok: false, msg: '今天已经加急过一条了，明天再来' };

    var t = now();
    var post = {
      id: uid(),
      type: data.type === 'lost' ? 'lost' : 'found',
      itemName: data.itemName.trim().slice(0, 40),
      category: data.category || '其他',
      area: data.area,
      sub: data.sub || '',
      extra: (data.extra || '').slice(0, 10),
      place: buildPlace(data.area, data.sub, (data.extra || '').slice(0, 10)),
      desc: (data.desc || '').trim().slice(0, 500),
      topic: data.topic || '',
      photos: Array.isArray(data.photos) ? data.photos.slice(0, 3) : [],
      authorId: u.id, authorName: u.nickname, authorNo: u.studentNo,
      status: 'open', createdAt: t, views: 0,
      urgentAt: data.urgent ? t : 0,
      urgentUntil: data.urgent ? t + URGENT_MS : 0
    };
    C.posts.push(post);
    enqueue({ t: 'post', row: postTo(post, []), photos: post.photos.slice() });
    return { ok: true, post: post };
  }

  function removePost(id) {
    var u = me();
    if (!u) return { ok: false, msg: '请先登录' };
    var p = C.posts.filter(function (x) { return x.id === id; })[0];
    if (!p) return { ok: false, msg: '这条信息已经不存在了' };
    if (p.authorId !== u.id && !isAdmin(u)) return { ok: false, msg: '只有发布者可以删除该信息' };

    C.posts = C.posts.filter(function (x) { return x.id !== id; });
    C.comments = C.comments.filter(function (c) { return c.postId !== id; });
    C.likes = C.likes.filter(function (l) { return l.postId !== id; });
    C.reports = C.reports.filter(function (r) { return r.postId !== id; });
    C.viewLog = C.viewLog.filter(function (v) { return v.postId !== id; });

    enqueue({ t: 'del', table: 'posts', filter: 'id=eq.' + encodeURIComponent(id) });
    enqueue({ t: 'del', table: 'reports', filter: 'post_id=eq.' + encodeURIComponent(id) });
    enqueue({ t: 'del', table: 'view_log', filter: 'post_id=eq.' + encodeURIComponent(id) });
    return { ok: true };
  }

  function markReturned(id, returned) {
    var u = me();
    if (!u) return { ok: false, msg: '请先登录' };
    var p = postById(id);
    if (!p) return { ok: false, msg: '信息不存在' };
    if (p.authorId !== u.id && !isAdmin(u)) return { ok: false, msg: '只有发布者可以标记' };
    p.status = returned ? 'returned' : 'open';
    enqueue({ t: 'patch', table: 'posts', filter: 'id=eq.' + encodeURIComponent(id), body: { status: p.status } });
    return { ok: true };
  }

  function cancelUrgent(id) {
    var u = me();
    if (!u) return { ok: false, msg: '请先登录' };
    var p = postById(id);
    if (!p) return { ok: false, msg: '信息不存在' };
    if (p.authorId !== u.id) return { ok: false, msg: '只有发布者可以取消' };
    p.urgentUntil = 0;
    enqueue({ t: 'patch', table: 'posts', filter: 'id=eq.' + encodeURIComponent(id), body: { urgent_until: null } });
    return { ok: true };
  }

  function queryPosts(opt) {
    opt = opt || {};
    var q = (opt.q || '').trim().toLowerCase();
    var list = C.posts.filter(function (p) {
      if (!visiblePost(p)) return false;
      if (opt.mine && p.authorId !== opt.mine) return false;
      if (opt.state && opt.state !== 'all' && p.status !== opt.state) return false;
      if (opt.type && opt.type !== 'all' && p.type !== opt.type) return false;
      if (opt.category && opt.category !== 'all' && p.category !== opt.category) return false;
      if (opt.area && opt.area !== 'all' && opt.area !== p.area) return false;
      if (opt.topic && opt.topic !== 'all' && p.topic !== opt.topic) return false;
      if (opt.urgentOnly && !urgentActive(p)) return false;
      if (opt.since && p.createdAt < now() - opt.since) return false;
      if (q) {
        var hay = (p.itemName + ' ' + p.desc + ' ' + p.category).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    list.sort(function (a, b) {
      var ua = urgentActive(a) ? 1 : 0, ub = urgentActive(b) ? 1 : 0;
      if (ua !== ub) return ub - ua;
      return b.createdAt - a.createdAt;
    });
    return list;
  }

  /* ---------------- 浏览、点赞 ---------------- */

  function viewPost(id) {
    var p = postById(id);
    if (!p) return;
    var dev = deviceKey();
    var hit = C.viewLog.filter(function (v) { return v.postId === id && v.dev === dev; })[0];
    if (hit && now() - hit.at < VIEW_DEDUPE_MS) return;
    if (hit) hit.at = now(); else C.viewLog.push({ id: id + '|' + dev, postId: id, dev: dev, at: now() });
    p.views = (p.views || 0) + 1;
    if (C.viewLog.length > 3000) C.viewLog = C.viewLog.slice(-3000);
    enqueue({ t: 'view', postId: id, dev: dev });
  }

  function totalViews() {
    return C.posts.reduce(function (s, p) { return s + (p.views || 0); }, 0);
  }

  function likeCount(postId) {
    return C.likes.filter(function (l) { return l.postId === postId; }).length;
  }

  function isLiked(postId, userId) {
    return C.likes.some(function (l) { return l.postId === postId && l.userId === userId; });
  }

  function toggleLike(postId) {
    var u = me();
    if (!u) return { ok: false, msg: '登录后才能点赞' };
    var idx = -1;
    C.likes.forEach(function (l, i) { if (l.postId === postId && l.userId === u.id) idx = i; });
    if (idx >= 0) {
      C.likes.splice(idx, 1);
      enqueue({ t: 'del', table: 'likes', filter: 'post_id=eq.' + encodeURIComponent(postId) + '&user_id=eq.' + encodeURIComponent(u.id) });
    } else {
      var row = { id: postId + '_' + u.id, postId: postId, userId: u.id, at: now() };
      C.likes.push(row);
      enqueue({ t: 'up', table: 'likes', row: likeTo(row) });
    }
    return { ok: true, liked: idx < 0, count: likeCount(postId) };
  }

  /* ---------------- 评论 ---------------- */

  function listComments(postId) {
    return C.comments.filter(function (c) { return c.postId === postId; })
      .sort(function (a, b) { return a.createdAt - b.createdAt; });
  }

  function addComment(postId, text) {
    var u = me();
    if (!u) return { ok: false, msg: '请先登录' };
    var t = (text || '').trim();
    if (!t) return { ok: false, msg: '说点什么吧' };
    if (t.length > 200) return { ok: false, msg: '评论最多 200 字' };
    var c = { id: uid(), postId: postId, userId: u.id, text: t, createdAt: now() };
    C.comments.push(c);
    enqueue({ t: 'up', table: 'comments', row: commentTo(c) });
    return { ok: true };
  }

  function canDeleteComment(c, post) {
    var u = me();
    if (!u) return false;
    return c.userId === u.id || (post && post.authorId === u.id) || isAdmin(u);
  }

  function removeComment(cid) {
    var c = C.comments.filter(function (x) { return x.id === cid; })[0];
    if (!c) return { ok: false, msg: '评论不存在' };
    var p = postById(c.postId);
    if (!canDeleteComment(c, p)) return { ok: false, msg: '没有权限删除这条评论' };
    C.comments = C.comments.filter(function (x) { return x.id !== cid; });
    enqueue({ t: 'del', table: 'comments', filter: 'id=eq.' + encodeURIComponent(cid) });
    return { ok: true };
  }

  /* ---------------- 举报 ---------------- */

  function addReport(postId, reason, note) {
    var u = me();
    if (!u) return { ok: false, msg: '请先登录' };
    var p = postById(postId);
    if (!p) return { ok: false, msg: '信息不存在' };
    if (p.authorId === u.id) return { ok: false, msg: '不能举报自己的信息' };
    var dup = C.reports.filter(function (r) {
      return r.postId === postId && r.reporterId === u.id && now() - r.createdAt < 24 * 3600 * 1000;
    })[0];
    if (dup) return { ok: false, msg: '你已举报过这条' };
    var r = {
      id: uid(), postId: postId, reporterId: u.id, reason: reason,
      note: (note || '').slice(0, 60), status: 'pending', createdAt: now(), handledAt: 0
    };
    C.reports.push(r);
    enqueue({ t: 'up', table: 'reports', row: reportTo(r) });
    return { ok: true, msg: '已收到举报，会尽快处理' };
  }

  function listReports() {
    return C.reports.slice().sort(function (a, b) { return b.createdAt - a.createdAt; });
  }

  function handleReport(id, action) {
    var u = me();
    if (!isAdmin(u)) return { ok: false, msg: '只有管理员可以访问' };
    var r = C.reports.filter(function (x) { return x.id === id; })[0];
    if (!r) return { ok: false, msg: '举报不存在' };
    if (action === 'delete') removePost(r.postId);
    r.status = action === 'delete' ? 'resolved' : 'rejected';
    r.handledAt = now();
    enqueue({
      t: 'patch', table: 'reports', filter: 'id=eq.' + encodeURIComponent(id),
      body: { status: r.status, handled_at: iso(r.handledAt) }
    });
    return { ok: true };
  }

  /* ---------------- 公告 ---------------- */

  function activeNotices() {
    return C.notices.filter(function (n) { return n.active; })
      .sort(function (a, b) { return b.createdAt - a.createdAt; });
  }

  function allNotices() {
    return C.notices.slice().sort(function (a, b) { return b.createdAt - a.createdAt; });
  }

  function addNotice(text) {
    var u = me();
    if (!isAdmin(u)) return { ok: false, msg: '只有管理员可以操作' };
    var t = (text || '').trim();
    if (!t) return { ok: false, msg: '公告内容不能为空' };
    if (t.length > 200) return { ok: false, msg: '公告最多 200 字' };
    var n = { id: uid(), text: t, active: true, createdAt: now(), createdBy: u.id };
    C.notices.push(n);
    enqueue({ t: 'up', table: 'notices', row: noticeTo(n) });
    return { ok: true };
  }

  function updateNotice(id, patch) {
    var u = me();
    if (!isAdmin(u)) return { ok: false, msg: '只有管理员可以操作' };
    var n = C.notices.filter(function (x) { return x.id === id; })[0];
    if (!n) return { ok: false, msg: '公告不存在' };
    var body = {};
    if (typeof patch.text === 'string') { n.text = patch.text.trim().slice(0, 200); body.body = n.text; }
    if (typeof patch.active === 'boolean') { n.active = patch.active; body.active = n.active; }
    enqueue({ t: 'patch', table: 'notices', filter: 'id=eq.' + encodeURIComponent(id), body: body });
    return { ok: true };
  }

  function removeNotice(id) {
    var u = me();
    if (!isAdmin(u)) return { ok: false, msg: '只有管理员可以操作' };
    C.notices = C.notices.filter(function (x) { return x.id !== id; });
    enqueue({ t: 'del', table: 'notices', filter: 'id=eq.' + encodeURIComponent(id) });
    return { ok: true };
  }

  /* ---------------- 私信 ---------------- */

  function sendMessage(toId, text) {
    var u = me();
    if (!u) return { ok: false, msg: '请先登录' };
    var t = (text || '').trim();
    if (!t) return { ok: false, msg: '写点什么再发' };
    if (t.length > 300) return { ok: false, msg: '单条消息最多 300 字' };
    var m = { id: uid(), from: u.id, to: toId, text: t, createdAt: now(), read: false };
    C.messages.push(m);
    enqueue({ t: 'up', table: 'messages', row: msgTo(m) });
    return { ok: true };
  }

  function thread(peerId) {
    var u = me();
    if (!u) return [];
    return C.messages.filter(function (m) {
      return (m.from === u.id && m.to === peerId) || (m.from === peerId && m.to === u.id);
    }).sort(function (a, b) { return a.createdAt - b.createdAt; });
  }

  function conversations() {
    var u = me();
    if (!u) return [];
    var map = {};
    C.messages.forEach(function (m) {
      if (m.from !== u.id && m.to !== u.id) return;
      var peer = m.from === u.id ? m.to : m.from;
      if (!map[peer]) map[peer] = { peer: peer, last: m, unread: 0 };
      if (!map[peer].last || m.createdAt > map[peer].last.createdAt) map[peer].last = m;
      if (m.to === u.id && !m.read) map[peer].unread += 1;
    });
    return Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return b.last.createdAt - a.last.createdAt; });
  }

  function markRead(peerId) {
    var u = me();
    if (!u) return;
    var changed = false;
    C.messages.forEach(function (m) { if (m.from === peerId && m.to === u.id && !m.read) { m.read = true; changed = true; } });
    if (!changed) return;
    enqueue({
      t: 'patch', table: 'messages',
      filter: 'from_id=eq.' + encodeURIComponent(peerId) + '&to_id=eq.' + encodeURIComponent(u.id) + '&read=eq.false',
      body: { read: true }
    });
  }

  function unreadTotal() {
    var u = me();
    if (!u) return 0;
    return C.messages.filter(function (m) { return m.to === u.id && !m.read; }).length;
  }

  /* ---------------- 管理员：用户 ---------------- */

  function usersList() {
    var u = me();
    if (!isAdmin(u)) return [];
    return C.users.map(function (x) {
      return {
        id: x.id, nickname: x.nickname, studentNo: x.studentNo,
        createdAt: x.createdAt, banned: !!x.banned,
        posts: C.posts.filter(function (p) { return p.authorId === x.id; }).length,
        isAdmin: isAdmin(x)
      };
    }).sort(function (a, b) { return b.createdAt - a.createdAt; });
  }

  function setBan(userId, banned) {
    var u = me();
    if (!isAdmin(u)) return { ok: false, msg: '只有管理员可以操作' };
    var t = userById(userId);
    if (!t) return { ok: false, msg: '用户不存在' };
    if (isAdmin(t)) return { ok: false, msg: '不能封禁管理员' };
    t.banned = !!banned;
    enqueue({ t: 'patch', table: 'users', filter: 'id=eq.' + encodeURIComponent(userId), body: { banned: t.banned } });
    return { ok: true };
  }

  /* ---------------- 兼容旧接口 ---------------- */

  function db() { return C; }
  function save() { }
  function flushNow() { return flush(); }

  window.S = {
    ADMIN_NOS: ADMIN_NOS,
    CATEGORIES: CATEGORIES,
    TOPICS: TOPICS,
    REPORT_REASONS: REPORT_REASONS,
    PLACES: PLACES,
    URGENT_MS: URGENT_MS,
    YEAR_MS: YEAR_MS,

    db: db, save: save, uid: uid, now: now,
    boot: boot, sync: sync, onSync: onSync, flush: flushNow, ready: function () { return ready; },

    me: me, isAdmin: isAdmin, userById: userById, nicknameOf: nicknameOf, studentNoOf: studentNoOf,
    register: register, login: login, logout: logout, resetPassword: resetPassword,

    postById: postById, createPost: createPost, removePost: removePost,
    queryPosts: queryPosts, markReturned: markReturned, cancelUrgent: cancelUrgent,
    urgentActive: urgentActive, urgentUsedToday: urgentUsedToday, urgentLeft: function () { return null; },

    viewPost: viewPost, totalViews: totalViews, likeCount: likeCount, isLiked: isLiked, toggleLike: toggleLike,

    listComments: listComments, addComment: addComment, removeComment: removeComment, canDeleteComment: canDeleteComment,

    addReport: addReport, listReports: listReports, handleReport: handleReport,

    activeNotices: activeNotices, allNotices: allNotices, addNotice: addNotice,
    updateNotice: updateNotice, removeNotice: removeNotice,

    sendMessage: sendMessage, conversations: conversations, thread: thread,
    markRead: markRead, unreadTotal: unreadTotal,

    usersList: usersList, setBan: setBan,

    placeMeta: placeMeta, buildPlace: buildPlace, hashPwd: hashPwd
  };
})();
