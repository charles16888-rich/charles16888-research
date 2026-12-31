/* charles16888 — homepage and category pages (layout of 2026-12-20).
 *
 * Report pages keep using assets/main.js + assets/style.css.
 * Every section reads its own data file and is drawn on its own: when a file is
 * missing or cannot be parsed, that section is left out or falls back to text.
 * No section may print an old number as if it were today's.
 */
(function () {
  'use strict';

  var WD = '日一二三四五六';
  var PAGE = document.body.getAttribute('data-page');
  var $ = function (id) { return document.getElementById(id); };

  // ---------------------------------------------------------------- 基本工具
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function load(path, type) {
    return fetch(path + '?v=' + Math.floor(Date.now() / 300000)).then(function (r) {
      if (!r.ok) throw new Error(path + ' ' + r.status);
      return type === 'text' ? r.text() : r.json();
    });
  }
  function f(v) { return String(+(+v).toFixed(2)); }
  function num(v, n) { return (+v).toLocaleString('en-US', { minimumFractionDigits: n || 0, maximumFractionDigits: n || 0 }); }
  function pct(v, n) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(n == null ? 2 : n) + '%'; }
  function md(d) { return +d.slice(5, 7) + '/' + +d.slice(8, 10); }
  function wday(d) { return WD[new Date(d + 'T00:00:00Z').getUTCDay()]; }
  function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date()); }
  function last(a) { return a[a.length - 1]; }
  function byDate(a) { return a.slice().sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : 0; }); }
  function rows(x) { return Array.isArray(x) ? x : (x && (x.data || x.rows)) || []; }
  function catName(c) { return c.id === 'ai-research' ? 'AI 研析' : c.name_zh; }      // 和導覽列同一個叫法
  function col(v) { return v > 0 ? 'rd' : v < 0 ? 'gn' : ''; }
  /* 族群名稱：底線換空白，中英文之間補空白 */
  function nm(s) {
    return String(s).replace(/_/g, ' ').replace(/([A-Za-z])([\u4e00-\u9fff])/g, '$1 $2').replace(/([\u4e00-\u9fff])([A-Za-z])/g, '$1 $2');
  }

  // ---------------------------------------------------------------- 中文斷行：只在詞與詞之間換行
  var KEEP = /(食物券|錯誤率|聯準會|歐洲央行|個百分點|個族群|台指期|加權指數|櫃買指數|資料中心|穩定幣|電動車|半導體|普發|升息|降息|通膨|關稅|碳捕捉|社會住宅|鋰精礦|能源部|環保署|食藥署|海事組織|核管會|眾院|參院|買權|賣權|價平|財測|美股|日線|餐飲連鎖|灌破|跟拉|出量|電金|法說會|三因子|輪動|週報|快報|周轉率|台灣|美國|中國|日本|歐盟|寬限期|新法|新規|舊規|提案|定案|免許可|加工廠|輻射劑量|不達標|排放保固|演算法|多種癌|抽血|資金|兆歐元|億美元|億歐元)/;
  var SEG = window.Intl && Intl.Segmenter ? new Intl.Segmenter('zh-Hant', { granularity: 'word' }) : null;
  var NO_START = '，。、；：？！」』）》〉】%％｜／的了嗎呢', NO_END = '「『（《〈【';
  var GLUE = '不沒未已再先就一要被把為各每第這那多只還才也都將可能會最更很太向對與和在於從到由讓給罰說';
  var TAIL = ['起', '內', '後', '前', '上', '下', '中', '裡', '時', '以上', '以下', '以後', '以前', '左右', '費', '案', '們'];
  function latin(c) { return /[ -~\u00c0-\u024f]/.test(c); }
  function cut(t) {
    var out = [];
    t.split(KEEP).forEach(function (p, i) {
      if (!p) return;
      if (i % 2 || !SEG) { out.push(p); return; }
      Array.from(SEG.segment(p)).forEach(function (s) {
        var w = s.segment;
        if (out.length && /[\w\u00c0-\u024f]/.test(w[0]) && /[\w\u00c0-\u024f]$/.test(last(out))) out[out.length - 1] += w;
        else out.push(w);
      });
    });
    return out;
  }
  function glue(t) {
    return t.replace(/(\d) (?=[\u4e00-\u9fff])/g, '$1\u00a0')
      .replace(/(\d)(?=[年月日項倍個億萬兆元名家檔人次天週級版條款])/g, '$1\u2060')
      .replace(/([約近第每逾僅共達以]) (?=\d)/g, '$1\u00a0')
      .replace(/([\u4e00-\u9fff\d])([／｜])/g, '$1\u2060$2')
      .replace(/(\d\u00a0比) (?=\d)/g, '$1\u00a0')
      .replace(/([0-9A-Z])-(?=\d)/g, '$1-\u2060');
  }
  function wbr(t) {
    var k = cut(String(t)), raw = '', out = '';
    k.forEach(function (w, i) {
      var p = k[i - 1];
      if (i && NO_START.indexOf(w[0]) < 0 && NO_END.indexOf(last(p)) < 0 && w !== ' ' && p !== ' ') {
        var a = last(p), b = w[0], nx = k[i + 1];
        var unit = /\d[\d.,]*\s?[兆億萬個家張檔種條筆則]$/.test(raw);
        var tail = w.length === 1 && !latin(w) && (!nx || NO_START.indexOf(nx[0]) >= 0);
        if (!tail && !(/\d/.test(a) && !latin(b)) && !(latin(a) && latin(b)) && !unit && !(p.length === 1 && GLUE.indexOf(p) >= 0) && TAIL.indexOf(w) < 0) out += '<wbr>';
      }
      out += esc(w); raw += w;
    });
    out = out.replace(/「[^」]{2,60}?」/g, function (m) { var z = m.replace(/<wbr>/g, ''); return z.length <= 9 ? z : m; });
    return glue(out);
  }
  /* 標題拆成大標與小標：冒號前當大標；冒號前只說了誰出一份文件時，大標往後帶到第一個逗號 */
  function two(t) {
    var i = t.indexOf('：'), a, b, j;
    if (i < 0) { j = t.indexOf('，'); return j < 0 ? [t, ''] : [t.slice(0, j).trim(), t.slice(j + 1).trim()]; }
    a = t.slice(0, i); b = t.slice(i + 1);
    if (/(已同意|提案|定案|新法)$/.test(a)) {
      j = b.indexOf('，');
      if (j >= 0 && a.length + j <= 34) return [a.trim() + '：' + b.slice(0, j).trim(), b.slice(j + 1).trim()];
    }
    return [a.trim(), b.trim()];
  }

  // ---------------------------------------------------------------- 畫圖零件
  function em(s, size) {
    var w = 0;
    Array.from(String(s)).forEach(function (ch) {
      w += ch.charCodeAt(0) >= 0x2E80 ? 1 : " .,:;|!'’·".indexOf(ch) >= 0 ? .3 : 'mwMW%'.indexOf(ch) >= 0 ? .85 : .57;
    });
    return w * size;
  }
  function Svg(w, h, label, cls) {
    var b = [], T = function (t) { return t ? ' data-t="' + esc(t) + '"' : ''; };
    var o = {
      line: function (x1, y1, x2, y2, c) { b.push('<line class="' + c + '" x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(x2) + '" y2="' + f(y2) + '"/>'); },
      rect: function (x, y, ww, hh, c, rx, t) { b.push('<rect class="' + c + '" x="' + f(x) + '" y="' + f(y) + '" width="' + f(Math.max(ww, 0)) + '" height="' + f(Math.max(hh, 0)) + '"' + (rx ? ' rx="' + rx + '"' : '') + T(t) + '/>'); },
      vbar: function (x, y, ww, hh, c, r, t) {
        r = Math.min(r, ww / 2, hh / 2);
        o.path('M' + f(x) + ',' + f(y) + 'v' + f(-(hh - r)) + 'a' + f(r) + ',' + f(r) + ' 0 0 1 ' + f(r) + ',' + f(-r) + 'h' + f(ww - 2 * r) + 'a' + f(r) + ',' + f(r) + ' 0 0 1 ' + f(r) + ',' + f(r) + 'v' + f(hh - r) + 'z', c, t);
      },
      hbar: function (x, y, ww, hh, c, r, t) {
        r = Math.min(r, ww / 2, hh / 2);
        o.path('M' + f(x) + ',' + f(y) + 'h' + f(ww - r) + 'a' + f(r) + ',' + f(r) + ' 0 0 1 ' + f(r) + ',' + f(r) + 'v' + f(hh - 2 * r) + 'a' + f(r) + ',' + f(r) + ' 0 0 1 ' + f(-r) + ',' + f(r) + 'h' + f(-(ww - r)) + 'z', c, t);
      },
      circ: function (x, y, r, c, t) { b.push('<circle class="' + c + '" cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(r) + '"' + T(t) + '/>'); },
      path: function (d, c, t) { b.push('<path class="' + c + '" d="' + d + '"' + T(t) + '/>'); },
      text: function (x, y, s, c, a, size) { b.push('<text class="' + c + '" x="' + f(x) + '" y="' + f(y) + '"' + (a ? ' text-anchor="' + a + '"' : '') + (size ? ' style="font-size:' + f(size) + 'px"' : '') + '>' + esc(s) + '</text>'); },
      out: function () { return '<svg class="' + cls + '" viewBox="0 0 ' + f(w) + ' ' + f(h) + '" role="img" aria-label="' + esc(label) + '">' + b.join('') + '</svg>'; }
    };
    return o;
  }
  function scale(d0, d1, r0, r1) { var k = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0); return function (v) { return r0 + (v - d0) * k; }; }
  function polyline(pts) { return 'M' + pts.map(function (p) { return f(p[0]) + ',' + f(p[1]); }).join('L'); }
  function swarm(items, gap) {
    var placed = [];
    items.slice().sort(function (a, b) { return b[1] - a[1]; }).forEach(function (it) {
      var x = it[0], r = it[1], cand = [0];
      var near = placed.filter(function (p) { return Math.abs(p[0] - x) < p[2] + r + gap; });
      near.forEach(function (p) { var R = p[2] + r + gap, dy = Math.sqrt(Math.max(R * R - (p[0] - x) * (p[0] - x), 0)); cand.push(p[1] + dy, p[1] - dy); });
      cand.sort(function (a, b) { return Math.abs(a) - Math.abs(b); });
      for (var i = 0; i < cand.length; i++) {
        var c = cand[i];
        if (near.every(function (p) { return Math.pow(p[0] - x, 2) + Math.pow(p[1] - c, 2) >= Math.pow(p[2] + r + gap, 2) - 1e-6; })) { placed.push([x, c, r, it[2]]); return; }
      }
    });
    return placed;
  }
  function squarify(vals, x, y, w, h) {
    var sum = function (a) { return a.reduce(function (p, c) { return p + c; }, 0); };
    var tot = sum(vals), areas = vals.map(function (v) { return v * w * h / tot; }), out = [], row = [], i = 0;
    function worst(r, s) { var a = sum(r); return Math.max(s * s * Math.max.apply(null, r) / (a * a), a * a / (s * s * Math.min.apply(null, r))); }
    while (i < areas.length) {
      var s = Math.min(w, h);
      if (!row.length || worst(row.concat(areas[i]), s) <= worst(row, s)) { row.push(areas[i]); i++; if (i < areas.length) continue; }
      var a = sum(row), p;
      if (w >= h) { var cw = a / h; p = y; row.forEach(function (r) { out.push([x, p, cw, r / cw]); p += r / cw; }); x += cw; w -= cw; }
      else { var ch = a / w; p = x; row.forEach(function (r) { out.push([p, y, r / ch, ch]); p += r / ch; }); y += ch; h -= ch; }
      row = [];
    }
    return out;
  }

  // ---------------------------------------------------------------- 浮動提示、導覽列、回到頂端
  function setupShell() {
    var tip = document.createElement('div'); tip.id = 'tip'; tip.setAttribute('role', 'status'); document.body.appendChild(tip);
    function hide() { tip.classList.remove('on'); }
    function look(ev) {
      var t = ev.target.closest && ev.target.closest('[data-t]');
      if (!t) { hide(); return; }
      tip.textContent = '';
      t.getAttribute('data-t').split('|').forEach(function (p, i) { var e = document.createElement(i ? 'span' : 'b'); e.textContent = p; e.style.display = 'block'; tip.appendChild(e); });
      tip.classList.add('on');
      var w = tip.offsetWidth, h = tip.offsetHeight, X = ev.clientX + 16, Y = ev.clientY + 18;
      if (X + w > innerWidth - 10) X = Math.max(10, ev.clientX - w - 14);
      if (Y + h > innerHeight - 10) Y = ev.clientY - h - 14;
      tip.style.left = X + 'px'; tip.style.top = Y + 'px';
    }
    document.addEventListener('pointermove', look, { passive: true });
    document.addEventListener('pointerdown', look, { passive: true });
    document.addEventListener('pointerleave', hide);
    addEventListener('scroll', hide, { passive: true });

    // 繁簡切換：分類頁連到另一站的同一個分類
    var lg = document.querySelector('.site .lang');
    if (lg && PAGE === 'category') lg.href += 'category.html' + location.search;
    var nv = document.querySelector('.site nav'), cur = nv && nv.querySelector('a[aria-current]');
    if (nv) {
      if (cur && nv.scrollWidth > nv.clientWidth) nv.scrollLeft = cur.offsetLeft - nv.offsetLeft - nv.clientWidth + cur.offsetWidth + 20;
      var sc = function () { nv.classList.toggle('sc', nv.scrollLeft > 4); };
      nv.addEventListener('scroll', sc, { passive: true }); sc();
    }
    var up = document.createElement('button'); up.type = 'button'; up.className = 'totop'; up.setAttribute('aria-label', '回到頂端'); up.textContent = '↑';
    up.addEventListener('click', function () { scrollTo({ top: 0, behavior: 'smooth' }); });
    document.body.appendChild(up);
    addEventListener('scroll', function () { up.classList.toggle('on', scrollY > 900); }, { passive: true });
  }

  // ---------------------------------------------------------------- 新聞解析封面（首頁與列表共用）
  var PAL = [['#1f3d36', '#f4dd9a'], ['#8a2f2a', '#ffe1cf'], ['#e9c95c', '#23261b'], ['#23335f', '#cfe0ff'], ['#d9e4dc', '#1f3d36'], ['#5a3a5f', '#ffd9ec'], ['#c96f3b', '#fff3df'], ['#dfe3f4', '#23335f'], ['#2f4a55', '#ffd98a'], ['#f3d9cf', '#7a2a22']];
  function autoCover(e, k) {
    var bg = PAL[k % PAL.length][0], fg = PAL[k % PAL.length][1], q = (e.stats || [])[0] || {};
    var v = String(q.value || '').replace(/（[^）]*）/g, '').trim(), lab = String(q.label || '').trim();
    var m = v.match(/^(約|近|逾|超過|至少|最高|最多|低|少|多)?\s*([−\-+＋]?[0-9][0-9,.\-／/～→%％]*)\s*(.*)$/), pre = '', n = v, unit = '';
    if (m) { pre = m[1] || ''; n = m[2].replace(/^-/, '−'); unit = m[3]; }
    if (pre) lab = lab ? lab + '，' + pre : pre;
    var tx = function (x, y, s, size, w) { return '<text x="' + x + '" y="' + f(y) + '" style="font-size:' + size + 'px;font-weight:' + w + ';fill:' + fg + '">' + esc(s) + '</text>'; };
    var ls = 38; while (em(lab, ls) > 520 && ls > 26) ls--;
    var big = 190, us = unit ? 58 : 0, wide = 1.2, tail = unit ? em(unit, us) + 20 : 0;
    while (em(n, big) * wide + tail > 522 && big > (unit.length === 1 ? 88 : 104)) big -= 2;
    var inline = em(n, big) * wide + tail <= 522;
    if (!inline) {
      big = 190; while (em(n, big) * wide > 522 && big > 40) big -= 2;
      while (unit && em(unit, us) > 522 && us > 30) us -= 2;
    }
    var y = inline || !unit ? 300 : 250;
    var s = tx(40, 78, lab, ls, 500) + '<text x="34" y="' + y + '" style="font-weight:700;fill:' + fg + '"><tspan style="font-size:' + big + 'px">' + esc(n) + '</tspan>' + (unit && inline ? '<tspan dx="16" style="font-size:' + us + 'px">' + esc(unit) + '</tspan>' : '') + '</text>';
    if (unit && !inline) s += tx(40, y + 26 + us, unit, us, 700);
    return '<svg viewBox="0 0 600 400" role="img" aria-label="' + esc(lab + ' ' + v) + '" preserveAspectRatio="xMidYMid slice"><rect width="600" height="400" fill="' + bg + '"/>' + s + '</svg>';
  }
  function newsSort(list, cv) {
    var ord = (cv && cv.order) || [];
    var rank = function (e) { var i = ord.indexOf(e.id); return i < 0 ? 1e6 : i; };
    return list.slice().sort(function (a, b) {
      return a.date !== b.date ? (a.date < b.date ? 1 : -1) : rank(a) - rank(b) || (String(a.time || '') < String(b.time || '') ? 1 : String(a.time || '') > String(b.time || '') ? -1 : 0);
    });
  }
  function newsCard(e, i, cv, big) {
    var c = cv && cv.covers && cv.covers[e.id], t = two(e.title);
    return '<a class="c" href="' + esc(e.url) + '"><div class="cv">' + (c ? c.svg : autoCover(e, i)) + '</div>' + (c && c.cap ? '<p class="cap">' + esc(c.cap) + '</p>' : '') +
      '<h3>' + wbr(t[0]) + '</h3>' + (t[1] ? '<p class="s">' + wbr(t[1]) + '</p>' : '') + (big ? '<p class="x">' + glue(esc(e.summary)) + '</p>' : '') + '</a>';
  }

  // ================================================================ 首頁
  var CW = 276, CH = 144;
  function step(v) { return v >= 3 ? 'u3' : v >= 1.5 ? 'u2' : v >= .3 ? 'u1' : v > -.3 ? 'z0' : v > -1.5 ? 'd1' : v > -3 ? 'd2' : 'd3'; }

  /* 族群：[名稱, 漲跌%, 成交(億), 檔數, 漲, 跌, 五日漲跌%] */
  function treemap(day, R, W, H, small) {
    R = R.filter(function (x) { return x[2] > 0; }).sort(function (a, b) { return b[2] - a[2]; });
    var s = Svg(W, H, md(day) + ' 各族群成交金額與漲跌。方塊越大成交越多，紅漲綠跌', 'tree'), g = 1.2;
    var sizes = small ? [19, 17, 15.5, 14, 13, 12] : [28, 24, 21, 18, 16, 15, 14, 13, 12.5];
    squarify(R.map(function (x) { return x[2]; }), 0, 0, W, H).forEach(function (q, i) {
      var x = R[i], px = q[0], py = q[1], w = q[2], h = q[3], k = step(x[1]), name = nm(x[0]), p = pct(x[1]);
      s.rect(px + g / 2, py + g / 2, Math.max(w - g, .4), Math.max(h - g, .4), 'tile tl-' + k, 0, name + '　' + p + '|成交 ' + (x[2] >= 1 ? num(x[2]) + ' 億' : '不到 1 億') + '，' + x[3] + ' 檔|漲 ' + x[4] + ' 檔、跌 ' + x[5] + ' 檔');
      var c = k === 'u3' || k === 'u2' || k === 'd2' || k === 'd3' ? 'w' : 'k', area = Math.sqrt(w * h);
      for (var j = 0; j < sizes.length; j++) {
        var fs = sizes[j]; if (fs > area / 4.6 + 4) continue;
        var vs = Math.max(small ? 11.5 : 12, fs * .74);
        if (Math.max(em(name, fs), em(p, vs)) + 17 <= w && fs * 1.25 + vs * 1.45 + 8 <= h) {
          s.text(px + 9, py + 7 + fs, name, 'tn ' + c, '', fs); s.text(px + 9, py + 7 + fs + vs * 1.4, p, 'tv ' + c, '', vs); return;
        }
        if (name.length >= 4 && fs <= 17) {
          var sp = name.slice(1, -1).indexOf(' '), n = sp >= 0 ? name.indexOf(' ') + 1 : Math.ceil(name.length / 2), a = name.slice(0, n).trim(), b = name.slice(n).trim();
          if (Math.max(em(a, fs), em(b, fs), em(p, vs)) + 14 <= w && fs * 2.5 + vs * 1.45 + 6 <= h) {
            s.text(px + 8, py + 5 + fs, a, 'tn ' + c, '', fs); s.text(px + 8, py + 5 + fs * 2.2, b, 'tn ' + c, '', fs); s.text(px + 8, py + 5 + fs * 2.2 + vs * 1.4, p, 'tv ' + c, '', vs); return;
          }
        }
      }
    });
    return s.out();
  }

  function renderTop(home, pulse, basis) {
    var sec = home && home.sectors, P = byDate(rows(pulse)), B = byDate(rows(basis));
    var lastP = P.length ? last(P) : null, day = [sec && sec.date, lastP && lastP.date].filter(Boolean).sort().pop();
    if (!day) return false;
    var fresh = sec && sec.date === day, R = sec ? sec.rows : [], h1, s = '', kpi = [];
    if (fresh) {
      var up = R.filter(function (x) { return x[1] > 0; }).length, dn = R.filter(function (x) { return x[1] < 0; }).length;
      var bdn = R.slice().sort(function (a, b) { return b[2] - a[2]; }).slice(0, 10).filter(function (x) { return x[1] < 0; }).length;
      h1 = [up + ' 個族群上漲，', dn + ' 個下跌'];
      s = '成交最大的 10 個族群，' + (bdn === 10 ? '全部下跌' : bdn ? '有 ' + bdn + ' 個下跌' : '沒有一個下跌') + '。';
    } else h1 = [lastP.sectors_up + ' 個族群上漲，', (lastP.sectors_total - lastP.sectors_up) + ' 個平跌'];
    var ups = R.slice().sort(function (a, b) { return b[1] - a[1]; });
    if (fresh) s += nm(ups[0][0]) + (ups[0][1] > 0 ? '漲最多，' : '跌最少，') + nm(last(ups)[0]) + (last(ups)[1] < 0 ? '跌最多。' : '漲最少。');

    var when = function (d) { return d === day ? '' : md(d) + '，'; };
    if (B.length > 1) {
      var b1 = last(B), b0 = B[B.length - 2], chg = (b1.twse_close / b0.twse_close - 1) * 100, hl = function (v) { return (v > 0 ? '高 ' : '低 ') + num(Math.abs(v)) + ' 點'; };
      kpi.push(['加權指數', num(b1.twse_close), '<small class="' + col(chg) + '">' + when(b1.date) + pct(chg) + '</small>']);
      if (lastP) kpi.push(['族群合計成交', num(lastP.turnover_billion) + ' 億', '<small>' + when(lastP.date) + (P.length > 1 ? '前一天 ' + num(P[P.length - 2].turnover_billion) + ' 億' : '') + '</small>']);
      kpi.push(['台指期比現貨', hl(b1.basis), '<small>' + when(b1.date) + '前一天' + hl(b0.basis) + '</small>']);
    }
    var rank = function (L) { return L.map(function (x) { return '<li>' + esc(nm(x[0])) + '<b class="' + col(x[1]) + '">' + pct(x[1]) + '</b></li>'; }).join(''); };
    var map = R.length ? '<div class="map"><div><div class="mapw">' + treemap(sec.date, R, 912, 560) + '</div><div class="mapn">' + treemap(sec.date, R, 350, 480, true) + '</div>' +
      '<div class="mleg"><div class="sw"><span>跌 3% 以上</span>' + ['d3', 'd2', 'd1', 'z0', 'u1', 'u2', 'u3'].map(function (k) { return '<i style="background:var(--' + k + ')"></i>'; }).join('') + '<span>漲 3% 以上</span></div><span>方塊大小是成交金額，點方塊看數字' + (fresh ? '' : '。這張圖是 ' + md(sec.date) + ' 的資料') + '</span></div></div>' +
      '<aside class="rank"><div><h2>漲最多</h2><ol>' + rank(ups.slice(0, 5)) + '</ol></div><div><h2>跌最多</h2><ol>' + rank(ups.slice(-5).reverse()) + '</ol></div></aside></div>' : '';
    var y = day.split('-').map(Number);
    $('h-top').innerHTML = '<header class="head"><div><p class="k">' + y[0] + ' 年 ' + y[1] + ' 月 ' + y[2] + ' 日，星期' + wday(day) + '收盤</p><h1><span>' + h1[0] + '</span><wbr><span>' + h1[1] + '</span></h1>' +
      (s ? '<p class="s">' + wbr(s) + '</p>' : '') + '</div><dl class="kpi">' + kpi.map(function (k) { return '<div><dt>' + k[0] + '</dt><dd>' + k[1] + k[2] + '</dd></div>'; }).join('') + '</dl></header>' + map;
    return true;
  }

  // ---------------------------------------------------------------- 儀表板八張
  function mPulse(all) {
    var P = all.slice(-60).map(function (x) { return { d: x.date, up: x.limit_up_twse + x.limit_up_tpex, dn: x.limit_down_twse + x.limit_down_tpex }; });
    var s = Svg(CW, CH, '近 60 個交易日漲停與跌停家數', 'mini'), mu = Math.max.apply(null, P.map(function (p) { return p.up; })), mdn = Math.max.apply(null, P.map(function (p) { return p.dn; }));
    var ky = (CH - 52) / Math.max(mu + mdn, 1), base = 20 + mu * ky, bw = CW / P.length;
    P.forEach(function (p, i) {
      var l = i === P.length - 1;
      s.rect(i * bw + .6, base - p.up * ky - .5, bw - 1.2, p.up * ky, l ? 'mul' : 'mu'); s.rect(i * bw + .6, base + .5, bw - 1.2, p.dn * ky, l ? 'mdl' : 'md');
      s.rect(i * bw, 0, bw, CH - 16, 'hit', 0, md(p.d) + '|漲停 ' + p.up + ' 家|跌停 ' + p.dn + ' 家');
    });
    s.line(0, base, CW, base, 'm0');
    var put = function (i, y, t) { var x = i * bw + bw / 2, w = em(t, 13) / 2; s.text(Math.min(Math.max(x, w), CW - w), y, t, 'mk', 'middle'); };
    var im = P.findIndex(function (p) { return p.up === mu; }), il = P.findIndex(function (p) { return p.dn === mdn; });
    put(im, base - mu * ky - 5, md(P[im].d) + ' 漲停 ' + mu + ' 家'); if (mdn) put(il, base + mdn * ky + 15, md(P[il].d) + ' 跌停 ' + mdn + ' 家');
    s.text(0, CH - 2, md(P[0].d), 'mx'); s.text(CW, CH - 2, md(last(P).d), 'mx', 'end');
    return [last(P), s.out()];
  }
  function mCal(days) {
    var s = Svg(CW, CH, '接下來每天的事件數', 'mini'), mx = Math.max.apply(null, days.map(function (d) { return d.n; })), bw = CW / Math.max(days.length, 5), base = CH - 20;
    days.forEach(function (d, i) {
      var h = Math.max(d.n / mx * (base - 22), 2), t = i === 0 || d.d.slice(5, 7) !== days[i - 1].d.slice(5, 7) ? md(d.d) : String(+d.d.slice(8));
      s.vbar(i * bw + 4, base, bw - 8, h, d.hi ? 'mgold' : 'mb2', 2, md(d.d) + '|' + d.n + ' 件' + (d.hi ? '，重要 ' + d.hi + ' 件' : ''));
      s.text(i * bw + bw / 2, base - h - 5, String(d.n), 'mk', 'middle'); s.text(i * bw + bw / 2, CH - 4, t, 'mx', 'middle');
    });
    s.line(0, base, CW, base, 'm0');
    return s.out();
  }
  function mWeek(r) {
    var pick = r.slice(0, 3).concat(r.slice(-3)), s = Svg(CW, CH, '近 5 個交易日漲最多與跌最多的三個族群', 'mini');
    var lim = Math.max.apply(null, pick.map(function (x) { return Math.abs(x[0]); })) || 1, zx = 138, rh = CH / 6, k = (CW - zx - 4) / lim;
    pick.forEach(function (q, i) {
      var v = q[0], y = i * rh, w = Math.abs(v) * k, n = nm(q[1]), t = n + '|近 5 個交易日 ' + pct(v);
      if (v > 0) { s.hbar(zx, y + 4, w, rh - 8, 'mul', 3, t); s.text(zx - 8, y + rh / 2 + 5, n, 'mn', 'end'); }
      else { s.rect(zx - w, y + 4, w, rh - 8, 'mdl', 2, t); s.text(zx + 8, y + rh / 2 + 5, n, 'mn'); }
    });
    s.line(zx, 0, zx, CH, 'm0');
    return s.out();
  }
  function mThree(tf) {
    var s = Svg(CW, CH, '三因子同步的股票，各自三項分數', 'mini'), lab = [['foreign_score', '外資'], ['revenue_score', '營收'], ['momentum_score', '趨勢']], x0 = 96, cw = (CW - x0) / 3;
    lab.forEach(function (l, j) { s.text(x0 + j * cw, 12, l[1], 'mx'); });
    tf.rankings.slice(0, 3).forEach(function (r, i) {
      var y = 22 + i * 35, fs = r.name.length > 3 ? 12 : 15;
      s.text(0, y + 17, r.name, 'mk15', '', fs); s.text(Math.max(44, em(r.name, fs) + 5), y + 17, (+r.score).toFixed(1), 'mn');
      lab.forEach(function (l, j) {
        var t = r.name + '|' + l[1] + ' ' + (+r[l[0]]).toFixed(1) + ' 分（滿分 100）';
        s.rect(x0 + j * cw, y + 6, cw - 8, 13, 'mb3', 2, t); s.rect(x0 + j * cw, y + 6, (cw - 8) * r[l[0]] / 100, 13, 'mb', 2, t);
      });
    });
    return s.out();
  }
  /* 有一半的日子沒有三項都過的股票：改畫篩到哪一關剩幾檔 */
  function mFunnel(st) {
    return mBars('三因子逐關篩選後剩下的檔數', [['外資連買又營收創新高', st.merged_universe || 0], ['再加上趨勢還強', st.three_factor_count || 0]], '檔');
  }
  function mBars(label, r, unit) {
    var s = Svg(CW, CH, label, 'mini'), mx = Math.max.apply(null, r.map(function (x) { return x[1]; })) || 1;
    r.forEach(function (x, i) {
      var y = 2 + i * 42, w = Math.max(x[1] / mx * (CW - 40), 1.5);
      s.text(0, y + 11, x[0], 'mn'); s.hbar(0, y + 17, w, 13, ['mb', 'mb2', 'mb3'][i], 3, x[0] + '|' + num(x[1]) + ' ' + unit); s.text(w + 8, y + 28, num(x[1]), 'mk');
    });
    return s.out();
  }
  function mLine(pts, label, fmt, ref, lo, hi) {
    var s = Svg(CW, CH, label, 'mini'), n = pts.length, x = scale(0, n - 1, 0, CW - 46), y = scale(lo, hi, CH - 26, 10), v = last(pts)[1], yl = y(v);
    s.line(0, y(ref[0]), CW - 46, y(ref[0]), 'mref'); if (Math.abs(y(ref[0]) - yl) > 14) s.text(CW, y(ref[0]) + 4, ref[1], 'mx', 'end');
    s.path(polyline(pts.map(function (p, i) { return [x(i), y(p[1])]; })), 'mline'); s.circ(x(n - 1), yl, 4.5, 'mdot'); s.text(CW, yl + 5, fmt(v), 'mk15', 'end');
    for (var i = 0; i < n; i += Math.max(1, Math.floor(n / 60))) s.rect(x(i) - 2.5, 10, Math.max(5, CW / 60), CH - 34, 'hit', 0, pts[i][0].replace(/-/g, '/') + '|' + fmt(pts[i][1]));
    s.line(0, CH - 18, CW - 46, CH - 18, 'mg'); s.text(0, CH - 3, pts[0][0].slice(0, 7).replace('-', '/'), 'mx'); s.text(CW - 46, CH - 3, md(last(pts)[0]), 'mx', 'end');
    return s.out();
  }
  /* 價平和只取每週同一天：離到期天數差不多，才能互相比 */
  function mAtm(L) {
    var s = Svg(CW, CH, '每週同一天收盤的價平買權加賣權點數', 'mini'), hi = Math.max.apply(null, L.map(function (x) { return x.v; })), base = CH - 18, bw = (CW - 46) / L.length;
    L.forEach(function (x, i) {
      var h = x.v / hi * (base - 20), l = i === L.length - 1;
      s.vbar(i * bw + 1.5, base, bw - 3, h, l ? 'mb' : 'mb3', 2, md(x.d) + '|' + num(x.v) + ' 點');
      if (l) s.text(CW, base - h + 10, num(x.v), 'mk15', 'end');
      else if (x.v === hi) { var t = md(x.d) + '　' + num(x.v), w = em(t, 13) / 2; s.text(Math.max(i * bw + bw / 2, w), base - h - 6, t, 'mk', 'middle'); }
    });
    s.line(0, base, CW - 46, base, 'm0'); s.text(0, CH - 3, md(L[0].d), 'mx'); s.text(CW - 46, CH - 3, md(last(L).d), 'mx', 'end');
    return s.out();
  }
  function mHigh(L) {
    var C = L.map(function (r) { return r.close; }), lo = Math.min.apply(null, C), hi = Math.max.apply(null, C), s = Svg(CW, CH, L.length + ' 檔高價股的收盤價分布', 'mini');
    var x = scale(Math.log(lo), Math.log(hi), 8, CW - 8), base = 74, top = L.reduce(function (a, b) { return b.close > a.close ? b : a; });
    swarm(L.map(function (r) { return [x(Math.log(r.close)), 4.6, r]; }), 1).forEach(function (p) { s.circ(p[0], base + p[1], p[2], 'mpt' + (p[3] === top ? ' hi' : ''), p[3].name + '|收盤 ' + num(p[3].close) + ' 元'); });
    s.line(0, CH - 18, CW, CH - 18, 'mg');
    [100, 200, 500, 1000, 2000, 5000, 10000].forEach(function (v) { var a = x(Math.log(v)); if (a > 0 && a <= CW) s.text(a, CH - 3, num(v), 'mx', a < 12 ? 'start' : a > CW - 16 ? 'end' : 'middle'); });
    s.text(CW, base - 28, top.name + ' ' + num(top.close), 'mk', 'end'); s.line(x(Math.log(top.close)), base - 22, x(Math.log(top.close)), base - 8, 'm0');
    return [top, lo, s.out()];
  }

  function upcoming(cal) {
    var t0 = today(), by = {};
    ((cal && cal.events) || []).forEach(function (e) {
      if (e.status === 'cancelled') return;
      var tp = String(e.taipei_display_time || ''), d = /^\d{4}-\d\d-\d\d/.test(tp) ? tp.slice(0, 10) : e.event_date_local;
      if (d < t0) return;
      (by[d] = by[d] || []).push({ d: d, t: /\d\d:\d\d$/.test(tp) ? tp.slice(11, 16) : '', title: e.title, hi: (e.importance || 0) >= 3, cf: e.event_type === 'investor_conference' && e.market === 'TW' });
    });
    return Object.keys(by).sort().slice(0, 9).map(function (d) { var L = by[d]; return { d: d, n: L.length, hi: L.filter(function (e) { return e.hi; }).length, L: L }; });
  }

  function renderCards(D) {
    var E = {}, ent = D.manifest.entries; ent.forEach(function (e) { E[e.id] = e; });
    var name = function (id) { var c = D.cats.filter(function (x) { return x.id === id; })[0]; return c ? catName(c) : id; };
    var newest = function (fn) { return ent.filter(fn).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; })[0]; };
    function card(e, cat, head, svg, txt) {
      return '<a class="cd" href="' + esc(e ? e.url : 'category.html?cat=' + cat) + '"' + (svg ? '' : ' data-wait="' + cat + '"') + '><div class="l"><b>' + esc(name(cat)) + '</b><span>' + (e ? md(e.date) + (e.time ? ' ' + esc(e.time) : '') + ' 更新' : '') + '</span></div><h3>' + wbr(head) + '</h3>' + (svg || '<div class="hold"></div>') + '<p>' + txt + '</p></a>';
    }
    /* 某一張的資料讀不到：留下報告的標題與說明，不留空白 */
    function plain(e, cat) { return e ? '<a class="cd" href="' + esc(e.url) + '"><div class="l"><b>' + esc(name(cat)) + '</b><span>' + md(e.date) + ' 更新</span></div><h3>' + wbr(cleanTitle(e.title)) + '</h3><p>' + esc(e.summary) + '</p></a>' : ''; }
    var C = [
      [E['market-pulse'], 'taiex', function (e) { var r = mPulse(byDate(rows(D.pulse))); return card(e, 'taiex', '漲停 ' + r[0].up + ' 家，跌停 ' + r[0].dn + ' 家', r[1], '近 60 個交易日。紅柱往上是漲停，綠柱往下是跌停，最右邊是 ' + md(r[0].d) + '。'); }],
      [E['financial-calendar'], 'calendar', function (e) {
        var U = upcoming(D.cal), n = 0, h = 0; if (!U.length) throw new Error('no upcoming events'); U.forEach(function (d) { n += d.n; h += d.hi; });
        return card(e, 'calendar', '接下來 ' + n + ' 件事' + (h ? '，' + h + ' 件重要' : ''), mCal(U), h ? '每天有幾件。金色那天有重要數據、會議或休市。' : '每天有幾件，多半是公司法說會。');
      }],
      [newest(function (e) { return /sectors-weekly$/.test(e.id); }), 'sectors', function (e) {
        var S = D.home.sectors, r = S.rows.filter(function (x) { return x[6] != null; }).map(function (x) { return [x[6], x[0]]; }).sort(function (a, b) { return b[0] - a[0]; }), a = r[0], z = last(r);
        var say = function (q, up) { return nm(q[1]) + (q[0] > 0 ? '漲 ' : q[0] < 0 ? '跌 ' : '平 ') + Math.abs(q[0]).toFixed(1) + '%'; };
        return card(e, 'sectors', '5 天來' + say(a) + '，' + say(z), mWeek(r), md(S.week[0]) + ' 到 ' + md(S.week[1]) + ' 累計，漲最多和跌最多的各三個。');
      }],
      [E['three-factor-ranking'], 'chips', function (e) {
        var t = D.three, n = t.rankings.length;
        return n ? card(e, 'chips', '三個條件都過的有 ' + n + ' 檔', mThree(t), '外資連買、月營收創新高、趨勢還強。名字旁邊是總分' + (n > 3 ? '，這裡列前 3 名' : '') + '。')
          : card(e, 'chips', md(t.signal_date) + ' 沒有股票三個條件都過', mFunnel(t.stats), '三個條件是外資連買、月營收創新高、趨勢還強。');
      }],
      [E['options-atm'], 'txo', function (e) {
        var A = byDate(rows(D.atm)).filter(function (x) { return x.opt_near_cp_sum > 0; }), z = last(A), w = new Date(z.date + 'T00:00:00Z').getUTCDay();
        var L = A.slice(-120).filter(function (x) { return new Date(x.date + 'T00:00:00Z').getUTCDay() === w; }).map(function (x) { return { d: x.date, v: x.opt_near_cp_sum }; });
        return card(e, 'txo', '價平買權加賣權 ' + num(z.opt_near_cp_sum) + ' 點', mAtm(L), '買權加賣權要付的點數，越大代表市場預期波動越大。只取最近 ' + L.length + ' 個週' + WD[w] + '來比。');
      }],
      [E['high-price-watch'], 'stocks', function (e) {
        var v = (e.stats || []).filter(function (q) { return q.label === '最高收盤'; })[0], k = (e.stats || []).filter(function (q) { return q.label === '最新樣本'; })[0];
        return card(e, 'stocks', '高價股追蹤 ' + (k ? k.value : '') + (v ? '，最高 ' + v.value + ' 元' : ''), '', '一個點是一檔，位置是收盤價。');
      }],
      [newest(function (e) { return /^q\d-forecast-\d{4}q\d$/.test(e.id) && e.date >= D.manifest.today; }) || newest(function (e) { return /^q\d-forecast-\d{4}q\d$/.test(e.id); }), 'research', function (e) {
        var st = {}, q = e.id.match(/(\d{4})q(\d)$/); e.stats.forEach(function (x) { st[x.label] = +String(x.value).replace(/,/g, ''); });
        var r = [['有財測的公司', st['公司數']], ['有營收預估', st['營收覆蓋']], ['毛利、營益、淨利率都有', st['三率完整']]].filter(function (x) { return x[1] >= 0; });
        if (!r.length) throw new Error('research stats');
        return card(e, 'research', num(r[0][1]) + ' 家公司有第' + '一二三四'[q[2] - 1] + '季財測', mBars(q[1] + ' 年第' + '一二三四'[q[2] - 1] + '季財測涵蓋的公司數', r, '家'), q[1] + ' 年第' + '一二三四'[q[2] - 1] + '季，券商研究報告整理出來的匿名統計。');
      }],
      [E['us-watch-breadth'], 'us-watch', function (e) {
        var p = D.home.us.above50.slice(), now = (e.stats || []).filter(function (q) { return /50 日線/.test(q.label); })[0];
        if (now && e.date > last(p)[0]) p.push([e.date, parseFloat(now.value)]);      // 早上美股那頁已經更新，線補到同一天
        return card(e, 'us-watch', '站上 50 日線的美股' + (last(p)[1] < 50 ? '剩 ' : '有 ') + Math.round(last(p)[1]) + '%', mLine(p, '近 ' + p.length + ' 個交易日站上 50 日均線的美股比例', function (v) { return Math.round(v) + '%'; }, [50, '50%'], 10, 90), '美股全市場，近 ' + p.length + ' 個交易日。');
      }]
    ];
    var out = C.map(function (c) { try { return c[2](c[0]); } catch (err) { console.error('[home card]', c[1], err); return plain(c[0], c[1]); } }).join('');
    var day = D.home && D.home.sectors ? D.home.sectors.date : D.manifest.today;
    $('h-cards').innerHTML = '<div class="sh"><h2>市場儀表板</h2><span>資料日 ' + day.replace(/-/g, '/') + '</span></div><div class="cards">' + out + '</div>';
    var hp = $('h-cards').querySelector('[data-wait="stocks"]');
    if (hp) load('assets/high_price_watch.json').then(function (h) {
      var L = h.latest.rows.filter(function (r) { return r.close > 0; }), r = mHigh(L);
      hp.querySelector('.hold').outerHTML = r[2]; hp.querySelector('p').textContent = '一個點是一檔，位置是收盤價，最低的是 ' + num(r[1]) + ' 元。';
    }).catch(function (err) { console.error('[home card] stocks', err); var q = hp.querySelector('.hold'); if (q) q.remove(); hp.querySelector('p').textContent = E['high-price-watch'].summary; });
  }

  // ---------------------------------------------------------------- 接下來的大事
  function renderCal(cal) {
    var U = upcoming(cal); if (!U.length) return false;
    var day = U.map(function (q) {
      var ev = q.L.filter(function (e) { return !e.cf; }).sort(function (a, b) { return (b.hi - a.hi) || (a.t < b.t ? -1 : 1); }), cf = q.L.filter(function (e) { return e.cf; }), o = '';
      o += ev.slice(0, 6).map(function (e) { return '<p class="ev">' + wbr(e.title) + '<small>' + (e.t ? '台灣時間 ' + e.t : '全天') + '</small></p>'; }).join('');
      if (ev.length > 6) o += '<details><summary>還有 ' + (ev.length - 6) + ' 件</summary>' + esc(ev.slice(6).map(function (e) { return e.title; }).join('、')) + '</details>';
      if (cf.length) o += '<p class="cf"><b>' + cf.length + '</b> 家公司開法說會</p><div class="bx" aria-hidden="true">' + new Array(cf.length + 1).join('<i></i>') + '</div><details><summary>看是哪些公司</summary>' + esc(cf.map(function (e) { return e.title.replace(/\s*法說會$/, ''); }).join('、')) + '</details>';
      return '<div class="dy"><div class="d">' + md(q.d) + '<small>星期' + wday(q.d) + '</small></div><div>' + o + '</div></div>';
    });
    var h = Math.min(4, Math.ceil(day.length / 2));
    $('calendar-widget-section').innerHTML = '<div class="sh"><h2>接下來的市場大事</h2><a href="category.html?cat=calendar">完整行事曆</a></div><div class="cal"><div>' + day.slice(0, h).join('') + '</div><div>' + day.slice(h).join('') + '</div></div>';
    return true;
  }

  // ---------------------------------------------------------------- 當天怎麼走的（讀當日走勢研析裡的走勢圖）
  function parseIntraday(t) {
    var v = (t.match(/<svg viewBox="0 0 720 380"[\s\S]*?<\/svg>/) || [])[0]; if (!v) return null;
    var gy = [], X = {}, L = {}, m, re;
    re = /<text([^>]*)>([^<]*)<\/text>/g; while ((m = re.exec(v))) { var a = m[1].match(/\bx="([\d.]+)"/); if (a && (m[2] === '08:45' || m[2] === '13:45')) X[m[2]] = +a[1]; }
    re = /<line([^>]*)\/?>(?:<\/line>)?\s*<text[^>]*>([\d,]+)<\/text>/g; while ((m = re.exec(v))) { var g = m[1].match(/y1="([\d.]+)"/); if (g && m[1].indexOf('mkx-grid') >= 0) gy.push([+m[2].replace(/,/g, ''), +g[1]]); }
    re = /<path[^>]*>/g; while ((m = re.exec(v))) {
      var n = m[0].match(/mkx-l(\d)/), d = m[0].match(/\bd="([^"]+)"/); if (!n || !d) continue;
      d[1].replace(/([\d.]+),([\d.]+)/g, function (_, p, q) { (L[n[1]] = L[n[1]] || []).push([+p, +q]); });
    }
    if (gy.length < 2 || !X['08:45'] || !X['13:45'] || !L[1] || !L[2]) return null;
    var g0 = gy[0], g1 = last(gy), x = scale(X['08:45'], X['13:45'], 525, 825), y = scale(g0[1], g1[1], g0[0], g1[0]);
    var conv = function (P, lo, hi) { return P.map(function (p) { return [x(p[0]), y(p[1])]; }).filter(function (p) { return p[0] >= lo - .1 && p[0] <= hi; }); };
    var r = { tx: conv(L[1], 525, 826), ix: conv(L[2], 540, 811) };
    return r.tx.length > 60 && r.ix.length > 60 ? r : null;
  }
  function dayline(D, prev, date, W, H) {
    var s = Svg(W, H, md(date) + ' 台指期與加權指數日盤走勢', 'dayl'), vs = D.tx.concat(D.ix).map(function (p) { return p[1]; }).concat([prev]);
    var mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs), st = mx - mn > 2400 ? 1000 : mx - mn > 900 ? 500 : 250, lo = Math.floor(mn / 250) * 250, hi = Math.ceil(mx / 250) * 250;
    var L = 60, R = W - 78, x = scale(525, 825, L, R), y = scale(lo, hi, H - 28, 14), v, i;
    for (v = Math.ceil(lo / st) * st; v <= hi; v += st) { s.line(L, y(v), R, y(v), 'mg'); s.text(L - 10, y(v) + 4, num(v), 'mx', 'end'); }
    s.line(L, y(prev), R, y(prev), 'mref');
    var pl = function (P) { return polyline(P.map(function (p) { return [x(p[0]), y(p[1])]; })); };
    s.path(pl(D.ix), 'li'); s.path(pl(D.tx), 'lt');
    var lab = [[y(last(D.tx)[1]), '台指期', 'lgt'], [y(last(D.ix)[1]), '加權指數', 'lgi'], [y(prev), '前一天收盤', 'mx']].sort(function (a, b) { return a[0] - b[0]; });
    for (i = 1; i < 3; i++) lab[i][0] = Math.max(lab[i][0], lab[i - 1][0] + 18);
    var over = Math.max(0, lab[2][0] - (H - 34)); lab.forEach(function (q) { s.text(R + 6, q[0] + 4 - over, q[1], q[2]); });
    [540, 600, 660, 720, 780].forEach(function (t) { s.line(x(t), H - 28, x(t), H - 23, 'm0'); s.text(x(t), H - 8, ('0' + t / 60).slice(-2) + ':00', 'mx', 'middle'); });
    var near = function (P, t) { return P.reduce(function (a, b) { return Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a; })[1]; };
    for (i = 540; i < 812; i += 15) s.rect(x(i) - 8, 0, 16, H - 28, 'hit', 0, ('0' + Math.floor(i / 60)).slice(-2) + ':' + ('0' + i % 60).slice(-2) + '|台指期 ' + num(near(D.tx, i)) + '|加權 ' + num(near(D.ix, i)));
    return s.out();
  }
  function renderDay(man, basis) {
    var ai = man.entries.filter(function (e) { return e.category === 'ai-research' && e.type === 'daily-market-composite'; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var e = ai[0]; if (!e) return Promise.resolve(false);
    var n = man.entries.filter(function (x) { return x.category === 'ai-research'; }).length, B = byDate(rows(basis)), i = B.findIndex(function (b) { return b.date === e.date; });
    function put(ch) {
      var st = (e.stats || []).map(function (q) { var v = String(q.value).replace(/^-/, '−'); return '<div><b class="' + (/^\+/.test(v) ? 'rd' : /^−/.test(v) ? 'gn' : '') + '">' + esc(v) + '</b><span>' + esc(q.label) + '</span></div>'; }).join('');
      $('h-day').innerHTML = '<div class="sh"><h2>' + md(e.date) + ' 怎麼走的</h2><a href="category.html?cat=ai-research">AI 研析共 ' + n + ' 篇</a></div><div class="two' + (ch ? '' : ' one') + '">' + (ch ? '<div>' + ch + '</div>' : '') +
        '<div><h3>' + e.title.split('×').map(function (p) { return wbr(p.trim()); }).join('<br>') + '</h3><p>' + glue(esc(e.summary)) + '</p><div class="st">' + st + '</div><a class="go" href="' + esc(e.url) + '">讀當日走勢研析</a></div></div>';
    }
    return load(e.url, 'text').then(function (t) {
      var D = parseIntraday(t);
      if (!D || i < 1 || Math.abs(last(D.ix)[1] - B[i].twse_close) > 15) throw new Error('intraday chart does not match the close of ' + e.date);
      var prev = B[i - 1].twse_close;
      put('<div class="mapw">' + dayline(D, prev, e.date, 660, 340) + '</div><div class="mapn">' + dayline(D, prev, e.date, 350, 260) + '</div>');
    }).catch(function (err) { console.warn('[home day]', err.message); put(''); }).then(function () { return true; });
  }

  // ---------------------------------------------------------------- 新聞解析四張、當天更新、分類索引
  function renderNews(man, cv) {
    var N = newsSort(man.entries.filter(function (e) { return e.category === 'news-analysis'; }), cv); if (!N.length) return false;
    $('h-news').innerHTML = '<div class="wr"><div class="sh"><h2>新聞解析</h2><a href="category.html?cat=news-analysis">全部 ' + N.length + ' 篇</a></div><div class="n4">' + N.slice(0, 4).map(function (e, i) { return newsCard(e, i, cv); }).join('') + '</div></div>';
    return true;
  }
  function cleanTitle(t) {
    return t.replace(/^\d{4}-\d\d-\d\d\s+/, '').replace(/\d{4}(\d\d)(\d\d)-\d{4}(\d\d)(\d\d)/, function (_, a, b, c, d) { return +a + '/' + +b + ' 到 ' + +c + '/' + +d; });
  }
  var DULL = /年度|版本|週期|週數|期別|核心指標|時段數|交易日|走勢$|^區間$/;
  function statText(q, e, names) {
    var v = String(q.value).replace(/\+-(?=\d)/g, '-').replace(/(^|\s)-(?=\d)/g, '$1−').replace(' pct', ' 百分點');
    v = v.replace(/^(\d{4})(?= )/, function (c) {
      var m = String((e && e.summary) || '').match(new RegExp(c + '\\s*([\\u4e00-\\u9fff]+(?:-[A-Z]+)?)'));
      return (names && names[c]) || (m && m[1]) || c;
    });
    return v.replace(/^\d{4,}$/, function (c) { return num(c); }).replace(/(\d)([張億檔])/g, '$1 $2').replace(/^[^\d+−-]*/, function (p) { return nm(p); });
  }
  function mainStat(e) { return (e.stats || []).filter(function (q) { return !DULL.test(q.label); })[0]; }
  function dayItem(e, names, multi) {
    var t = cleanTitle(e.title), q = mainStat(e), when = (multi ? md(e.date) + ' ' : '') + (e.time || '');
    if (e.category === 'news-analysis') { var p = two(t); return '<a href="' + esc(e.url) + '"><span>' + wbr(p[0]) + '</span><small>' + esc(p[1]) + '</small></a>'; }
    if (q && String(q.value).length > 2 && t.indexOf(q.value) >= 0) q = null;      // 標題裡已經有的不重複
    return '<a href="' + esc(e.url) + '"><span>' + wbr(t) + '</span>' + (q ? '<b>' + esc(statText(q, e, names)) + '</b>' : '') + (q || when ? '<small>' + (q ? esc(q.label) + (when ? '，' : '') : '') + esc(when.trim()) + '</small>' : '') + '</a>';
  }
  function renderToday(man, cats, names) {
    var T = man.entries.filter(function (e) { return e.date >= man.today; }), ds = Array.from(new Set(T.map(function (e) { return e.date; }))).sort(), multi = ds.length > 1;
    var o = cats.map(function (c) {
      var L = T.filter(function (e) { return e.category === c.id; }).sort(function (a, b) { var x = a.date + (a.time || ''), y = b.date + (b.time || ''); return x < y ? 1 : x > y ? -1 : 0; });
      if (!L.length) return '';
      var it = L.map(function (e) { return dayItem(e, names, multi); });
      return '<div class="ag"><h3>' + esc(catName(c)) + '<span>' + L.length + ' 份</span></h3>' + it.slice(0, 8).join('') + (it.length > 8 ? '<details><summary>其餘 ' + (it.length - 8) + ' 份</summary>' + it.slice(8).join('') + '</details>' : '') + '</div>';
    }).join('');
    $('h-today').innerHTML = '<div class="sh"><h2>' + (multi ? '最近更新' : '當天更新') + '</h2><span>' + (multi ? md(ds[0]) + ' 到 ' + md(last(ds)) : md(ds[0] || man.today)) + '，' + T.length + ' 份</span></div><div class="arc">' + o + '</div>';
  }
  function renderIndexList(man, cats) {
    var li = cats.map(function (c) {
      var L = man.entries.filter(function (e) { return e.category === c.id; }), d = L.map(function (e) { return e.date; }).sort().pop();
      return '<li><a href="category.html?cat=' + esc(c.id) + '"><b>' + esc(catName(c)) + '</b><i>' + L.length + '<u>份</u></i><span>' + glue(esc(c.description || '')) + '</span><small>' + (d ? md(d) + ' 更新' : '') + '</small></a></li>';
    }).join('');
    $('h-idx').innerHTML = '<div class="wr"><h2>分類索引</h2><ol>' + li + '</ol><p class="ft">整理自公開市場資料，供研究參考，不是投資建議。資料更新到 ' + esc(String(man.updated_at || man.today).slice(0, 16).replace('T', ' ').replace(/-/g, '/')) + '。</p></div>';
  }

  function home() {
    var J = function (n) { return load(n).catch(function (e) { console.error('[home]', e.message); return null; }); };
    var man = load('manifest.json'), cats = load('categories.json').then(function (c) { return c.categories.filter(function (x) { return x.enabled !== false; }); });
    var H = J('assets/home_data.json'), P = J('assets/market_pulse.json'), B = J('assets/futures_basis.json'), K = J('assets/calendar_events.json'), A = J('assets/options_atm.json'), F = J('assets/three_factor_ranking.json'), V = J('assets/news_covers.json'), N = J('assets/foreign_sell_records.json');
    function part(id, p) {
      return p.then(function (ok) { var b = $(id); b.classList.remove('wait'); if (ok === false) b.hidden = true; }).catch(function (e) { console.error('[home] ' + id, e); $(id).classList.remove('wait'); $(id).hidden = true; });
    }
    var all = [
      part('h-top', Promise.all([H, P, B]).then(function (r) { return renderTop(r[0], r[1], r[2]); })),
      part('h-cards', Promise.all([man, cats, H, P, K, A, F]).then(function (r) { renderCards({ manifest: r[0], cats: r[1], home: r[2], pulse: r[3], cal: r[4], atm: r[5], three: r[6] }); })),
      part('calendar-widget-section', K.then(renderCal)),
      part('h-day', Promise.all([man, B]).then(function (r) { return renderDay(r[0], r[1]); })),
      part('h-news', Promise.all([man, V]).then(function (r) { return renderNews(r[0], r[1]); })),
      part('h-today', Promise.all([man, cats, N, F]).then(function (r) {
        var names = {}; ((r[2] && r[2].records) || []).concat((r[3] && r[3].rankings) || []).forEach(function (x) { if (x.code && x.name) names[x.code] = x.name; });
        renderToday(r[0], r[1], names);
      })),
      part('h-idx', Promise.all([man, cats]).then(function (r) { renderIndexList(r[0], r[1]); }))
    ];
    Promise.all(all).then(function () {
      document.body.setAttribute('data-ready', '1');
      if (['h-top', 'h-cards', 'h-today'].every(function (i) { return $(i).hidden; })) $('h-fail').hidden = false;
    });
  }

  // ================================================================ 分類頁
  function subMatch(e, s) {
    return (s.match_id_prefix || []).some(function (p) { return e.id.indexOf(p) === 0 || /^\d{4}-\d\d-\d\d-/.test(e.id) && e.id.indexOf('-' + p) === 10; });
  }
  function dz(d) { return +d.slice(5, 7) + ' 月 ' + +d.slice(8, 10) + ' 日'; }
  function hay(e) { return esc([e.title, e.summary || ''].concat(e.tags || []).join(' ').toLowerCase()); }

  function indexBlock(list, byDay, news, label) {
    var G = {}, K = [];
    var flat = !byDay && list.length < 1.5 * new Set(list.map(function (e) { return e.date.slice(0, 7); })).size;
    list.forEach(function (e) { var k = byDay ? e.date : flat ? 'all' : e.date.slice(0, 7); if (!G[k]) { G[k] = []; K.push(k); } G[k].push(e); });
    var yr = list.length ? list[0].date.slice(0, 4) : '';
    var o = K.map(function (k, i) {
      var L = G[k], y = k.slice(0, 4), li = L.map(function (e) {
        var t = cleanTitle(e.title), a = news ? two(t) : [t, ''], q = mainStat(e), sub = a[1];
        if (!news) sub = (byDay ? '' : (flat ? e.date.slice(0, 4) + '/' : '') + md(e.date)) + (q ? (byDay ? '' : '，') + q.label + ' ' + statText(q, e) : '');
        return '<li data-q="' + hay(e) + '"><a href="' + esc(e.url) + '"><b>' + wbr(a[0]) + '</b>' + (sub ? '<i>' + esc(sub) + '</i>' : '') + '</a></li>';
      }).join('');
      var y0 = last(list).date.slice(0, 4), h = flat ? (y0 === yr ? '' : y0 + '～') + yr + ' 年' : byDay ? (y === yr ? '' : y + ' 年 ') + dz(k) : y + ' 年 ' + +k.slice(5) + ' 月', sm = (byDay ? '星期' + wday(k) + '，' : '') + L.length + (news ? ' 篇' : ' 份');
      return '<section class="grp"' + (i >= 20 ? ' data-more' : '') + '><div class="d">' + h + '<small>' + sm + '</small></div><ul>' + li + '</ul></section>';
    }).join('');
    return '<div class="day" id="old"><h2>' + label + '</h2><span>' + list.length + (news ? ' 篇' : ' 份') + '</span></div>' +
      (list.length > 12 ? '<label class="find"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6"/><path d="M13 13l5 5"/></svg><input id="q" type="search" placeholder="' + (news ? '找國家、機關或關鍵字' : '找日期、名稱或關鍵字') + '" aria-label="搜尋' + label + '"><output id="n"></output></label>' : '') +
      '<div class="ix" id="ix">' + o + '</div>' + (K.length > 20 ? '<button type="button" class="more" id="more">再往前看，還有 ' + (K.length - 20) + (byDay ? ' 天' : ' 個月') + '</button>' : '') + '<p class="none" id="none">沒有符合的，換個字試試。</p>';
  }
  function setupIndex() {
    var q = $('q'), ix = $('ix'), more = $('more'), open = !more; if (!ix) return;
    function draw() {
      var v = q ? q.value.trim().toLowerCase().split(/\s+/).filter(Boolean) : [], t = 0;
      Array.prototype.forEach.call(ix.children, function (g) {
        var k = 0; Array.prototype.forEach.call(g.querySelectorAll('li'), function (li) { var s = li.getAttribute('data-q'), ok = v.every(function (w) { return s.indexOf(w) >= 0; }); li.hidden = !ok; if (ok) k++; });
        g.hidden = !k || (!v.length && !open && g.hasAttribute('data-more')); t += k;
      });
      if (more) more.hidden = open || v.length > 0;
      if (q) $('n').textContent = v.length ? t + ' 筆' : ''; $('none').style.display = t ? 'none' : 'block';
    }
    if (q) q.addEventListener('input', draw);
    if (more) more.addEventListener('click', function () { open = true; draw(); });
    draw();
  }
  function reportCard(e) {
    var st = (e.stats || []).filter(function (q) { return !DULL.test(q.label); }).slice(0, 3).map(function (q) {
      var v = statText(q, e); return '<div><b class="' + (/^[^\d]*\+/.test(v) ? 'rd' : /^[^\d]*−/.test(v) ? 'gn' : '') + '">' + esc(v) + '</b><span>' + esc(q.label) + '</span></div>';
    }).join('');
    return '<a class="rp" href="' + esc(e.url) + '"><span class="w">' + md(e.date) + (e.time ? ' ' + esc(e.time) : '') + '</span><h3>' + wbr(cleanTitle(e.title)) + '</h3><p>' + glue(esc(e.summary || '')) + '</p>' + (st ? '<div class="st">' + st + '</div>' : '') + '</a>';
  }
  function category() {
    var Q = new URLSearchParams(location.search), id = Q.get('cat') || 'sectors', sub = Q.get('sub') || '', box = $('cat');
    Promise.all([load('manifest.json'), load('categories.json'), id === 'news-analysis' ? load('assets/news_covers.json').catch(function () { return null; }) : null]).then(function (r) {
      var man = r[0], c = r[1].categories.filter(function (x) { return x.id === id && x.enabled !== false; })[0], cv = r[2], news = id === 'news-analysis';
      if (!c) { box.innerHTML = '<header class="top"><div><h1>找不到這個分類</h1><p><a href="index.html">回首頁</a></p></div></header>'; return; }
      var all = newsSort(man.entries.filter(function (e) { return e.category === id; }), cv), s = (c.subcategories || []).filter(function (x) { return x.id === sub; })[0], L = s ? all.filter(function (e) { return subMatch(e, s); }) : all;
      var label = catName(c), unit = news ? '篇' : '份';
      document.title = label + (s ? '，' + s.name_zh : '') + '｜charles16888';
      var tabs = (c.subcategories || []).map(function (x) { return [x.id, x.name_zh, all.filter(function (e) { return subMatch(e, x); }).length]; }).filter(function (x) { return x[2]; });
      if (tabs.some(function (t) { return t[2] < all.length; })) tabs.unshift(['', '全部', all.length]); else tabs = [];
      var o = '<header class="top"><div><h1>' + esc(label) + '</h1><p>' + glue(esc(news ? '挑一則新聞，回頭讀官方原文，把真正改變的地方畫成圖。' : c.description || '')) + '</p></div><div class="n"><b>' + L.length + '</b>' + unit + (L.length ? '，最新是 ' + dz(L[0].date) : '') + '</div></header>';
      if (tabs.length) o += '<nav class="tabs" aria-label="次分類">' + tabs.map(function (t) { return '<a href="category.html?cat=' + esc(id) + (t[0] ? '&amp;sub=' + esc(t[0]) : '') + '"' + (t[0] === (s ? sub : '') ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '<small>' + t[2] + '</small></a>'; }).join('') + '</nav>';
      if (!L.length) { box.innerHTML = o + '<p class="none" style="display:block">這個分類還沒有資料。</p>'; return; }
      var ds = Array.from(new Set(L.map(function (e) { return e.date; }))), rest = L;
      if (news && L.length >= 3) {
        var k = 0, n1 = 0; while (n1 < 3 && k < ds.length) { n1 += L.filter(function (e) { return e.date === ds[k]; }).length; k++; }
        var A = L.slice(0, n1), C = function (e, i, b) { return newsCard(e, i, cv, b); };
        o += '<div class="lead">' + C(A[0], 0, true) + '<div class="side">' + A.slice(1, 3).map(function (e, i) { return C(e, i + 1); }).join('') + '</div></div>' + (A.length > 3 ? '<div class="grid">' + A.slice(3).map(function (e, i) { return C(e, i + 3); }).join('') + '</div>' : '');
        rest = L.slice(n1);
        if (ds[k]) { var M = rest.filter(function (e) { return e.date === ds[k]; }); o += '<div class="day"><h2>' + dz(ds[k]) + '</h2><span>星期' + wday(ds[k]) + '，' + M.length + ' 篇</span></div><div class="g5">' + M.map(function (e, i) { return C(e, i); }).join('') + '</div>'; rest = rest.slice(M.length); }
        if (rest.length) o += indexBlock(rest, true, true, '更早的文章');
      } else {
        var top = L.filter(function (e) { return e.date === ds[0]; }).slice(0, 6); if (top.length < L.length && L.length <= 12) top = L.slice(0, 12);
        o += '<div class="rps' + (top.length === 1 ? ' solo' : '') + '">' + top.map(reportCard).join('') + '</div>'; rest = L.filter(function (e) { return top.indexOf(e) < 0; });
        if (rest.length) o += indexBlock(rest, rest.length / new Set(rest.map(function (e) { return e.date; })).size >= 2, news, '更早的');
      }
      box.innerHTML = o; setupIndex();
    }).catch(function (e) {
      console.error('[category]', e); box.innerHTML = '<header class="top"><div><h1>資料暫時讀不到</h1><p>請稍後重新整理這一頁。</p></div></header>';
    }).then(function () { box.classList.remove('wait'); document.body.setAttribute('data-ready', '1'); });
  }

  if (PAGE === 'category') Array.prototype.forEach.call(document.querySelectorAll('.site nav a'), function (a) {
    if (a.getAttribute('href') === 'category.html?cat=' + (new URLSearchParams(location.search).get('cat') || 'sectors')) a.setAttribute('aria-current', 'page');
  });
  setupShellSafe();
  if (PAGE === 'index') home(); else if (PAGE === 'category') category();
  function setupShellSafe() { try { setupShell(); } catch (e) { console.error('[shell]', e); } }
})();
