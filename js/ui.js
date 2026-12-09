/* ==========================================================================
   云萱叙 · 界面公共组件（纯静态）
   ========================================================================== */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function fmtTime(ts) {
    var d = new Date(ts), n = new Date();
    var sameDay = d.toDateString() === n.toDateString();
    var y = new Date(n.getTime() - 86400000);
    if (sameDay) return '今天 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (d.toDateString() === y.toDateString()) return '昨天 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (d.getFullYear() === n.getFullYear()) return (d.getMonth() + 1) + '月' + d.getDate() + '日';
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function fmtFull(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function fmtCount(n) {
    n = Number(n) || 0;
    if (n < 10000) return String(n);
    var v = n / 10000;
    return (v >= 100 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, '')) + '万';
  }

  var AV_COLORS = ['#3b6f63', '#7a6a4f', '#6a5f8a', '#8a5a5a', '#4a6b8a', '#5f7a4f', '#8a6a3b', '#5a5f6a'];

  function avatar(name, size) {
    var s = String(name || '云');
    var h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    var bg = AV_COLORS[h % AV_COLORS.length];
    var cls = 'avatar';
    var style = 'background:' + bg + ';';
    if (size) style += 'width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.4) + 'px;';
    return '<span class="' + cls + '" style="' + style + '">' + esc(s.slice(0, 1)) + '</span>';
  }

  var ICONS = {
    search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>',
    eye: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/></svg>',
    heart: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7.5-4.7-7.5-9.6A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 7.5 3.4C19.5 15.3 12 20 12 20z"/></svg>',
    heartFill: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 20s-7.5-4.7-7.5-9.6A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 7.5 3.4C19.5 15.3 12 20 12 20z"/></svg>',
    chat: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-8 8H8l-4 3v-4.6A8 8 0 1 1 21 12z"/></svg>',
    pin: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>',
    home: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z"/></svg>',
    mail: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/></svg>',
    plus: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    user: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg>',
    back: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    flag: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-1.6 3.6L16 11H5"/></svg>',
    share: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="17.5" cy="6" r="2.6"/><circle cx="6.5" cy="12" r="2.6"/><circle cx="17.5" cy="18" r="2.6"/><path d="M9 10.8l6-3.3M9 13.2l6 3.3"/></svg>',
    link: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 13a4 4 0 0 0 5.7 0l2.3-2.3a4 4 0 0 0-5.7-5.7L11 6"/><path d="M14 11a4 4 0 0 0-5.7 0L6 13.3a4 4 0 0 0 5.7 5.7l1.3-1.3"/></svg>',
    trash: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    speaker: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 9h3l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7"/></svg>',
    check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>',
    wechat: '<svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor"><path d="M9.2 3C5.2 3 2 5.7 2 9c0 1.9 1.1 3.6 2.8 4.8L4.2 16l2.5-1.3c.8.2 1.6.4 2.5.4h.6a5.6 5.6 0 0 1-.2-1.5c0-3.3 3.2-5.9 7.1-5.9h.5C16.6 5 13.2 3 9.2 3zm-2.4 3.2a.95.95 0 1 1 0 1.9.95.95 0 0 1 0-1.9zm4.9 0a.95.95 0 1 1 0 1.9.95.95 0 0 1 0-1.9z"/><path d="M22 13.6c0-2.8-2.7-5.1-6.1-5.1s-6.1 2.3-6.1 5.1 2.7 5.1 6.1 5.1c.7 0 1.4-.1 2-.3l2.1 1.1-.6-1.9c1.6-1 2.6-2.5 2.6-4zm-8.2-1.5a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6zm4.2 0a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6z"/></svg>'
  };

  /* ---------------- 提示 ---------------- */
  var toastTimer = null;
  function toast(msg) {
    var old = document.querySelector('.toast');
    if (old) old.remove();
    var t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.remove(); }, 1900);
  }

  /* ---------------- 弹层 ---------------- */
  function closeModal() {
    var m = document.querySelector('.mask');
    if (m) m.remove();
  }

  /**
   * 底部半屏：openSheet(html, opts)
   * opts.onMount(el) 挂载后回调
   */
  function openSheet(html, opts) {
    closeModal();
    opts = opts || {};
    var mask = document.createElement('div');
    mask.className = 'mask' + (opts.center ? ' center' : '');
    mask.innerHTML = '<div class="' + (opts.center ? 'dialog' : 'sheet') + '">' + html + '</div>';
    mask.addEventListener('click', function (e) {
      if (e.target === mask) closeModal();
    });
    document.body.appendChild(mask);
    var box = mask.firstElementChild;
    if (opts.onMount) opts.onMount(box);
    return box;
  }

  function confirmDialog(title, text, okText, danger) {
    return new Promise(function (resolve) {
      var box = openSheet(
        '<h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' +
        '<div class="dialog-acts"><button class="btn" data-no>取消</button>' +
        '<button class="btn ' + (danger ? 'danger' : 'primary') + '" data-yes>' + esc(okText || '确定') + '</button></div>',
        { center: true, list: true }
      );
      box.querySelector('[data-no]').onclick = function () { closeModal(); resolve(false); };
      box.querySelector('[data-yes]').onclick = function () { closeModal(); resolve(true); };
    });
  }

  /* ---------------- 图片压缩 ---------------- */
  function compressImage(file, maxSide, quality) {
    return new Promise(function (resolve, reject) {
      if (!/^image\//.test(file.type)) { reject(new Error('请选择图片文件')); return; }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('读取图片失败')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('图片无法解析')); };
        img.onload = function () {
          var w = img.width, h = img.height;
          var scale = Math.min(1, (maxSide || 1280) / Math.max(w, h));
          var cw = Math.round(w * scale), ch = Math.round(h * scale);
          var c = document.createElement('canvas');
          c.width = cw; c.height = ch;
          c.getContext('2d').drawImage(img, 0, 0, cw, ch);
          resolve(c.toDataURL('image/jpeg', quality || 0.7));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ---------------- 生成分享图 ---------------- */
  function wrapText(ctx, text, maxWidth) {
    var lines = [], line = '';
    for (var i = 0; i < text.length; i++) {
      var test = line + text[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line); line = text[i];
      } else { line = test; }
    }
    if (line) lines.push(line);
    return lines;
  }

  function loadImg(src) {
    return new Promise(function (resolve) {
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { resolve(null); };
      im.src = src;
    });
  }

  async function buildShareImage(post) {
    var W = 1080, H = 1440;
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var g = c.getContext('2d');

    g.fillStyle = '#faf8f2'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff'; g.fillRect(40, 40, W - 80, H - 80);

    // 顶部细线
    g.fillStyle = '#cf8b32'; g.fillRect(W / 2 - 60, 96, 120, 4);

    g.fillStyle = '#1f5a4b';
    g.font = '600 72px "Songti SC", serif';
    g.textAlign = 'center';
    g.fillText('云萱叙', W / 2, 210);

    g.fillStyle = '#7d8c85';
    g.font = '28px -apple-system, "Microsoft YaHei", sans-serif';
    g.fillText('云收碎讯 · 萱解烦忧', W / 2, 262);

    var photo = post.photos && post.photos[0] ? await loadImg(post.photos[0]) : null;
    var top = 320;
    if (photo) {
      var boxW = W - 160, boxH = 420;
      var s = Math.max(boxW / photo.width, boxH / photo.height);
      var dw = photo.width * s, dh = photo.height * s;
      g.save();
      g.beginPath(); g.rect(80, top, boxW, boxH); g.clip();
      g.drawImage(photo, 80 + (boxW - dw) / 2, top + (boxH - dh) / 2, dw, dh);
      g.restore();
      top += boxH + 52;
    } else {
      top += 10;
    }

    g.textAlign = 'left';
    var x = 80;

    // 类型标签
    var tagText = post.type === 'lost' ? '我丢了' : '我捡到了';
    g.font = '26px -apple-system, "Microsoft YaHei", sans-serif';
    var tw = g.measureText(tagText).width + 28;
    g.strokeStyle = '#1f5a4b'; g.lineWidth = 2;
    g.strokeRect(x, top - 26, tw, 40);
    g.fillStyle = '#1f5a4b';
    g.fillText(tagText, x + 14, top + 2);

    g.font = '600 44px "Songti SC", serif';
    g.fillStyle = '#222222';
    g.fillText(post.itemName, x + tw + 18, top + 4);
    top += 78;

    g.font = '28px -apple-system, "Microsoft YaHei", sans-serif';
    g.fillStyle = '#6f7c76';
    g.fillText('地点  ' + post.place, x, top);
    top += 46;
    g.fillStyle = '#9aa6a0';
    g.font = '24px -apple-system, "Microsoft YaHei", sans-serif';
    g.fillText('发布于 ' + fmtFull(post.createdAt), x, top);
    top += 56;

    if (post.desc) {
      g.fillStyle = '#333333';
      g.font = '30px -apple-system, "Microsoft YaHei", sans-serif';
      var lines = wrapText(g, post.desc.slice(0, 120), W - 160).slice(0, 6);
      lines.forEach(function (ln) { g.fillText(ln, x, top); top += 48; });
    }

    g.fillStyle = '#b9c2bd';
    g.font = '22px -apple-system, "Microsoft YaHei", sans-serif';
    g.fillText('编号 ' + post.id.slice(-8).toUpperCase() + '   扫码或搜索「云萱叙」查看详情', x, H - 96);

    g.fillStyle = '#1f5a4b';
    g.font = '24px -apple-system, "Microsoft YaHei", sans-serif';
    g.fillText('北京化工大学 · 校内失物互助', x, H - 56);

    return c.toDataURL('image/jpeg', 0.9);
  }

  window.U = {
    esc: esc, fmtTime: fmtTime, fmtFull: fmtFull, fmtCount: fmtCount, avatar: avatar,
    ICONS: ICONS, toast: toast, closeModal: closeModal, openSheet: openSheet,
    confirmDialog: confirmDialog, compressImage: compressImage, buildShareImage: buildShareImage
  };
})();
