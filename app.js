/* 店面頂讓評估：畫面
   範本產生的骨架：跑馬燈、⚙ 常用設定（收合式）、首訪警語、手冊／創作者／加入主畫面／訪客數、
   備份還原、大字、列印浮水印都已接好。數字與燈號一律由 data.js 算，這裡只負責顯示。 */
(function(){
'use strict';
var D = window.STE, PFX = 'ste.';
function lsGet(k){ try{ return localStorage.getItem(PFX + k); }catch(e){ return null; } }
function lsSet(k, v){ try{ localStorage.setItem(PFX + k, v); }catch(e){} }
function lsDel(k){ try{ localStorage.removeItem(PFX + k); }catch(e){} }
function lsJson(k, d){ try{ var v = JSON.parse(lsGet(k)); return v == null ? d : v; }catch(e){ return d; } }
function $(id){ return document.getElementById(id); }
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]; }); }
function today(){ var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function clone(o){ return JSON.parse(JSON.stringify(o)); }
var W = D.wan;

var COUNTER = 'https://visitor-badge.laobi.icu/badge?page_id=m255525.shoptakeoverevaluator';
var SOC_URL = 'https://m255525.github.io/shop-opening-checklist/';
var SSS_URL = 'https://m255525.github.io/shop-site-selector/';
var standalone = window.matchMedia && matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
var TABS = [['shop', '① 店與開價'], ['eq', '② 設備點交'], ['lease', '③ 租約'], ['rev', '④ 營收查證'], ['result', '⑤ 估價結果'], ['flags', '⑥ 紅旗檢查'], ['about', '說明']];
var V = {tab:lsGet('tab') || 'shop'};
if(!TABS.some(function(t){ return t[0] === V.tab; })) V.tab = 'shop';

/* ---------- 資料 ---------- */
function defaults(){ var x = clone(D.PRESETS[0].x); x.items.forEach(function(it){ it.id = D.itemId(); }); return x; }
function load(){ var s = lsJson('state', null); return s && s.shop && s.lease ? D.normalize(s) : defaults(); }
var S = load();
function save(){ lsSet('state', JSON.stringify(S)); }
function R(){ return D.calc(S); }

/* ---------- 畫面 ---------- */
function render(){
  var h = '<div class="print-head"><h1>店面頂讓估價單</h1><div class="small">' + esc(S.shop.name || '（未命名店面）') + '・列印日期 ' + today() + '・規則式參考，不是鑑價或法律意見</div></div>' +
    '<div class="bar"><h1><span class="seal">頂</span>店面頂讓評估<small>別人開價的頂讓金值不值得？拆成設備殘值、剩餘租約、原店真實營收三塊估合理價</small></h1>' +
    '<a class="ibtn noprint" href="manual.html">📖 操作手冊</a><button class="ibtn" data-act="print">🖨 列印</button><button class="ibtn" data-act="settings" aria-label="常用設定">⚙</button></div>' +
    '<p class="warn-line">估價為規則式參考，不是鑑價、會計或法律意見；營收與設備狀況請自己查證<button data-act="warn">⚠ 使用警語</button></p>' +
    '<div class="strip" id="strip"></div>' +
    '<nav class="tabs" role="tablist">' + TABS.map(function(t){ return '<button role="tab" data-tab="' + t[0] + '" aria-selected="' + (V.tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</nav>' +
    TABS.map(function(t){ return '<section class="panel" data-p="' + t[0] + '" id="panel-' + t[0] + '"' + (V.tab === t[0] ? '' : ' hidden') + '></section>'; }).join('') +
    '<footer class="foot">👤 創作者 Mark Tsai（蔡豐全）・<a href="manual.html">📖 操作手冊</a>・<a href="#" data-act="warn">⚠ 使用警語</a>' + (standalone ? '' : '・<a href="#" data-act="install">📲 加入主畫面</a>') +
    '<br><img src="' + COUNTER + '" alt="訪客次數" height="20" loading="lazy" style="vertical-align:middle;margin-top:.4rem"></footer>';
  $('app').innerHTML = h;
  $('panel-shop').innerHTML = shopHTML();
  $('panel-eq').innerHTML = eqHTML();
  $('panel-lease').innerHTML = leaseHTML();
  $('panel-rev').innerHTML = revHTML();
  $('panel-about').innerHTML = aboutHTML();
  refresh();
}
function get(path){ var a = path.split('.'), o = S; for(var i = 0; i < a.length; i++){ if(o == null) return ''; o = o[a[i]]; } return o == null ? '' : o; }
function set(path, v){ var a = path.split('.'), o = S; for(var i = 0; i < a.length - 1; i++){ if(o[a[i]] == null || typeof o[a[i]] !== 'object') o[a[i]] = {}; o = o[a[i]]; } o[a[a.length - 1]] = v; }
function fld(k, label, hint, step){
  return '<label class="fld">' + label + '<input type="number" inputmode="decimal" step="' + (step || 'any') + '" data-f="' + k + '" value="' + esc(get(k)) + '">' + (hint ? '<small>' + hint + '</small>' : '') + '</label>';
}
function txt(k, label, hint){ return '<label class="fld">' + label + '<input type="text" data-f="' + k + '" value="' + esc(get(k)) + '">' + (hint ? '<small>' + hint + '</small>' : '') + '</label>'; }
function sel(k, label, opts, hint){
  var v = get(k);
  return '<label class="fld">' + label + '<select data-f="' + k + '">' + Object.keys(opts).map(function(o){ var n = typeof opts[o] === 'string' ? opts[o] : (opts[o].ic ? opts[o].ic + ' ' : '') + opts[o].n; return '<option value="' + o + '"' + (o === v ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select>' + (hint ? '<small>' + hint + '</small>' : '') + '</label>';
}
function chk(k, label){ return '<label class="chk"><input type="checkbox" data-f="' + k + '"' + (get(k) ? ' checked' : '') + '> ' + label + '</label>'; }
function next(tab, label){ return '<div class="btns"><button class="btn" data-tab="' + tab + '">' + label + ' →</button></div>'; }

function shopHTML(){
  return '<div class="sheet"><div class="sheet-no">第一聯・基本資料</div><h3>這間店與開價</h3>' +
    '<p class="small">從開店選址評估帶過來的話，店型、坪數、月租、行情與估計營業額會自動填好。也可以先載入範例看看怎麼用。</p>' +
    '<div class="row">' + txt('shop.name', '店名或地址（自己認得就好）') + sel('shop.type', '店型', D.TYPES) + txt('shop.district', '所在區', '例：臺北市大安區') + fld('shop.ping', '坪數（坪）') + '</div>' +
    '<div class="row" style="margin-top:.6rem">' + fld('shop.ask', '原店主開價的頂讓金（萬元）', '不含押金；押金另外在「③ 租約」填') + sel('shop.reason', '原店主說的頂讓原因', D.REASONS) + '</div>' +
    '<div class="btns"><span class="small" style="align-self:center">載入虛構範例：</span>' + D.PRESETS.map(function(p){ return '<button class="btn alt sm" data-act="preset" data-id="' + p.id + '">' + esc(p.n) + '</button>'; }).join('') + '</div>' +
    '<p class="small">還沒選好地點？先到 <a href="' + SSS_URL + '" target="_blank" rel="noopener">開店選址評估</a> 比較地段，店面卡片上的「➜ 帶到頂讓評估」會把資料帶過來。</p>' +
    next('eq', '下一步：設備點交') + '</div>';
}

function eqHTML(){
  var h = '<div class="sheet"><div class="sheet-no">第二聯・點交清單</div><h3>設備與裝潢逐項估殘值</h3>' +
    '<p class="small">一項一列：購入價（萬元）、用了幾年、狀況、你接手後會不會用。殘值＝依堪用年數直線折舊 × 狀況 × 二手行情 ' + D.cfgOf(S).used + '%；裝潢不能賣二手，只對會沿用的人有價值，<b>用不到還要花錢拆</b>。</p>' +
    '<div class="tbl-wrap"><table class="eqt"><thead><tr><th>品名</th><th>類別</th><th>購入價（萬）</th><th>用了幾年</th><th>狀況</th><th>會沿用？</th><th>拆除費（萬）</th><th>估殘值</th><th></th></tr></thead><tbody>';
  S.items.forEach(function(it){
    var cat = D.CATS[it.cat] || D.CATS.other;
    h += '<tr data-row="' + esc(it.id) + '">' +
      '<td data-l="品名"><input type="text" data-i="' + esc(it.id) + '" data-k="n" value="' + esc(it.n) + '" placeholder="例：四門冰箱"></td>' +
      '<td data-l="類別"><select data-i="' + esc(it.id) + '" data-k="cat">' + Object.keys(D.CATS).map(function(c){ return '<option value="' + c + '"' + (c === it.cat ? ' selected' : '') + '>' + esc(D.CATS[c].n) + '</option>'; }).join('') + '</select><small class="life">堪用約 ' + cat.life + ' 年</small></td>' +
      '<td data-l="購入價（萬）"><input type="number" step="any" inputmode="decimal" data-i="' + esc(it.id) + '" data-k="buy" value="' + esc(it.buy) + '"></td>' +
      '<td data-l="用了幾年"><input type="number" step="any" inputmode="decimal" data-i="' + esc(it.id) + '" data-k="age" value="' + esc(it.age) + '"></td>' +
      '<td data-l="狀況"><select data-i="' + esc(it.id) + '" data-k="cond">' + Object.keys(D.COND).map(function(c){ return '<option value="' + c + '"' + (c === it.cond ? ' selected' : '') + '>' + D.COND[c].n + '</option>'; }).join('') + '</select></td>' +
      '<td data-l="會沿用？"><select data-i="' + esc(it.id) + '" data-k="use"><option value="yes"' + (it.use === 'yes' ? ' selected' : '') + '>會用</option><option value="no"' + (it.use === 'no' ? ' selected' : '') + '>用不到</option></select></td>' +
      '<td data-l="拆除費（萬）"><input type="number" step="any" inputmode="decimal" data-i="' + esc(it.id) + '" data-k="rm" value="' + esc(it.rm) + '" placeholder="' + (cat.deco ? '空白＝購入價 ' + D.cfgOf(S).rmPct + '%' : '—') + '"' + (cat.deco ? '' : ' disabled') + '></td>' +
      '<td data-l="估殘值" class="val num" data-v="' + esc(it.id) + '"></td>' +
      '<td><button class="xbtn" data-act="delItem" data-id="' + esc(it.id) + '" aria-label="刪除這一項">✕</button></td></tr>';
  });
  if(!S.items.length) h += '<tr><td colspan="9" class="small" style="text-align:center;padding:1rem">還沒有設備。按下面「＋ 加一項」，或到「① 店與開價」載入範例。</td></tr>';
  h += '</tbody></table></div><div class="btns"><button class="btn alt" data-act="addItem">＋ 加一項</button></div>' +
    '<div class="tally" id="eqTally"></div>' +
    '<details class="more"><summary>各類別的堪用年數怎麼來的？</summary><p class="small">堪用年數是本工具自訂的經驗值（⚙ 可改二手行情與拆除比例）。稅法上的耐用年數是報稅折舊用的最短年限，不等於還能用多久，例如財政部《固定資產耐用年數表》（民國 106 年修正）的「工具、器具（含生財器具）」是 5 年、「電子計算機及其周邊設備」是 3 年。超過堪用年數、但還能用的設備，殘值最低仍算購入價的 ' + D.cfgOf(S).floor + '%。</p></details>' +
    next('lease', '下一步：租約') + '</div>';
  return h;
}

function leaseHTML(){
  return '<div class="sheet"><div class="sheet-no">第三聯・租約</div><h3>剩餘租約值多少</h3>' +
    '<p class="small">頂讓金裡如果有「這個租金很便宜」的價值，前提是房東讓你沿用原租金。房東要重簽漲租、或還沒表態，這一塊就算 0。</p>' +
    '<div class="row">' + fld('lease.left', '原租約還剩幾個月') + fld('lease.rent', '原租約月租（萬元）') + fld('lease.market', '附近同類店面行情月租（萬元）', '可從開店選址評估的實價登錄中位數帶入；不知道就空白') + fld('lease.deposit', '你要付給房東的押金（萬元）', '押金之後拿得回來，但開店時要準備') + '</div>' +
    '<div class="row" style="margin-top:.6rem">' + sel('lease.landlord', '房東的態度', D.LANDLORD) + fld('lease.up', '漲租幅度（%）', '房東要漲租時才用得到') + '<div class="fld">續約<div style="margin-top:.4rem">' + chk('lease.renew', '租約到期後確定可以續租') + '</div><small>不確定就不要勾。不能續約時，客源價值最多算到剩餘租期</small></div></div>' +
    '<div class="tally" id="leaseTally"></div>' + next('rev', '下一步：營收查證') + '</div>';
}

function revHTML(){
  return '<div class="sheet"><div class="sheet-no">第四聯・營收查證</div><h3>原店真實營收</h3>' +
    '<p class="small">老闆說的營收要打幾折，看你拿到什麼證據。兩種以上的「硬」證據互相對得上會加分。自己到現場數來客最實在：<b>你數出來的比老闆說的少，就用你數的</b>。</p>' +
    '<div class="row">' + fld('rev.claim', '老闆說的月營業額（萬元）') + '</div>' +
    '<div class="proofs"><b>你看過哪些證據？</b>' + Object.keys(D.PROOFS).map(function(k){ return chk('rev.proofs.' + k, D.PROOFS[k].n); }).join('') + '</div>' +
    '<div class="row" style="margin-top:.6rem">' + fld('rev.cust', '我數到的一天來客數（人）', '建議平日、假日各去一次取平均') + fld('rev.ticket', '平均客單價（元）') + fld('rev.days', '一個月營業幾天') + '</div>' +
    '<h4>接手後每個月的成本</h4><div class="row">' + fld('rev.cogs', '原料／進貨占營收（%）', '空白＝依店型預設') + fld('rev.staff', '人事（萬元／月，含你自己的薪水）') + fld('rev.other', '水電瓦斯雜支（萬元／月）') + '</div>' +
    '<h4>其他要準備的錢</h4><div class="row">' + fld('plus.fix', '接手後整修、換招牌（萬元）') + fld('plus.wc', '週轉金（萬元）', '建議至少 3 個月的固定開銷') + fld('diy.ramp', '自己開新店要養客幾個月', '用來比較「不頂讓、找空店自己開」') + fld('diy.deco', '自己開要花多少裝潢（萬元）', '空白＝用點交清單裡會沿用的裝潢購入價') + '</div>' +
    '<div class="tally" id="revTally"></div>' + next('result', '看估價結果') + '</div>';
}

/* 估價結果（沒有輸入欄位，每次整個重畫） */
function resultHTML(r){
  var vd = D.VERDICT[r.vd], p = r.p, max = Math.max(r.hi, r.ask, 1) * 1.12;
  function pct(v){ return Math.max(0, Math.min(100, v / max * 100)).toFixed(2) + '%'; }
  var segs = [['eq', '設備裝潢', Math.max(0, r.eq.mid)], ['ls', '租約', r.ls.mid], ['rv', '客源', r.rv.mid]];
  var h = '<div class="sheet invoice"><div class="sheet-no">估價單</div>' +
    '<div class="stamp ' + r.vd + '" aria-label="結論：' + vd.n + '">' + vd.n.replace('，可以議價', '') + '</div>' +
    '<h3>' + esc(p.shop.name || '這間店') + ' 的頂讓金估價</h3>' +
    '<div class="big"><div><span>原店主開價</span><b class="num">' + W(r.ask) + '</b></div><div><span>合理區間</span><b class="num">' + W(r.lo) + ' ～ ' + W(r.hi) + '</b></div><div><span>建議議價目標</span><b class="num tgt">' + W(r.target) + '</b></div></div>' +
    '<p class="verdict ' + r.vd + '">' + vd.ic + ' <b>' + vd.n + '</b>：' + vd.s + (r.vd === 'bad' ? '，高出約 ' + W(r.over) + '。' : '。') + '</p>' +
    '<div class="gauge" role="img" aria-label="合理區間與開價位置"><div class="g-band" style="left:' + pct(r.lo) + ';width:calc(' + pct(r.hi) + ' - ' + pct(r.lo) + ')"></div>' +
      '<div class="g-stack">' + segs.map(function(s){ return '<i class="seg ' + s[0] + '" style="width:' + pct(s[2]) + '" title="' + s[1] + ' ' + W(s[2]) + '"></i>'; }).join('') + '</div>' +
      '<div class="g-ask" style="left:' + pct(r.ask) + '"><span>開價</span></div></div>' +
    '<div class="legend">' + segs.map(function(s){ return '<span><i class="seg ' + s[0] + '"></i>' + s[1] + ' ' + W(s[2]) + '</span>'; }).join('') + '<span><i class="band"></i>合理區間</span></div>' +
    '<div class="tblx"><table class="sum split"><thead><tr><th>項目</th><th>低</th><th>中</th><th>高</th><th>怎麼算的</th></tr></thead><tbody>' +
      '<tr><td>① 設備與裝潢殘值</td><td class="num">' + W(r.eq.lo) + '</td><td class="num">' + W(r.eq.mid) + '</td><td class="num">' + W(r.eq.hi) + '</td><td class="small">' + p.items.length + ' 項；可賣二手 ' + W(r.eq.sell) + '、沿用裝潢 ' + W(r.eq.deco) + (r.eq.rm > 0 ? '、拆除 −' + W(r.eq.rm) : '') + '</td></tr>' +
      '<tr><td>② 剩餘租約</td><td class="num">' + W(r.ls.lo) + '</td><td class="num">' + W(r.ls.mid) + '</td><td class="num">' + W(r.ls.hi) + '</td><td class="small">' + esc(r.ls.why) + '</td></tr>' +
      '<tr><td>③ 原店客源</td><td class="num">' + W(r.rv.lo) + '</td><td class="num">' + W(r.rv.mid) + '</td><td class="num">' + W(r.rv.hi) + '</td><td class="small">月淨利 ' + W(r.rv.net) + ' × ' + D.r1(r.rv.cap) + ' 個月（營收可信度 ' + Math.round(r.rv.cr * 100) + '%）</td></tr>' +
      '<tr class="tot"><td>合計</td><td class="num">' + W(r.lo) + '</td><td class="num">' + W(r.mid) + '</td><td class="num">' + W(r.hi) + '</td><td class="small">負數以 0 計</td></tr></tbody></table></div>';
  if(r.reasons.length) h += '<h4>議價時可以提的理由</h4><ul class="reasons">' + r.reasons.map(function(s){ return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>';
  h += '</div>';
  // 回本與租期
  var L = p.lease.left, span = Math.max(L, r.pay || 0, 12) * 1.08;
  function mp(m){ return Math.min(100, m / span * 100).toFixed(2) + '%'; }
  var pl = {ok:'🟢', warn:'🟡', bad:'🔴'}[r.payLight];
  h += '<div class="sheet"><div class="sheet-no">回本</div><h3>' + pl + ' 回本期 vs 剩餘租期</h3>' +
    '<div class="row3"><div class="kpi"><span>開店要準備的現金</span><b class="num">' + W(r.cash) + '</b><small>頂讓金 ' + W(r.ask) + '＋整修 ' + W(p.plus.fix) + '＋押金 ' + W(p.lease.deposit) + '＋週轉金 ' + W(p.plus.wc) + '</small></div>' +
    '<div class="kpi"><span>拿不回來的錢</span><b class="num">' + W(r.sunk) + '</b><small>頂讓金＋整修（押金、週轉金之後拿得回來）</small></div>' +
    '<div class="kpi"><span>照開價幾個月回本</span><b class="num">' + D.ym(r.pay) + '</b><small>' + (r.payT !== null && r.target < r.ask ? '議價到目標價：' + D.ym(r.payT) : '月淨利 ' + W(r.rv.net)) + '</small></div></div>' +
    '<div class="timeline" role="img" aria-label="回本期與剩餘租期"><div class="tl-lease" style="width:' + mp(L) + '"><span>剩餘租約 ' + L + ' 個月' + (p.lease.renew ? '（可續約）' : '') + '</span></div>' +
      (r.pay !== null ? '<div class="tl-pay ' + r.payLight + '" style="width:' + mp(r.pay) + '"><span>回本 ' + r.pay + ' 個月</span></div>' : '<div class="tl-pay bad" style="width:100%"><span>照目前營收扣成本是虧錢的，回不了本</span></div>') + '</div>' +
    '<p class="small">' + (r.payLight === 'bad' ? '⚠ 回本期比剩餘租期還長（或回不了本）：租約到了錢還沒賺回來，除非先跟房東談好續約。' : r.payLight === 'warn' ? '回本期占掉大半租期，議價空間要爭取，或先談好續約。' : '回本期在租期內，風險相對可控。') + '</p></div>';
  // 自己開
  var d = r.diy;
  h += '<div class="sheet"><div class="sheet-no">對照</div><h3>不頂讓、找空店自己開要多少？</h3>' +
    '<table class="sum"><tbody><tr><td>買新的設備（點交清單裡會用的購入價）</td><td class="num">' + W(d.eq) + '</td></tr><tr><td>自己裝潢</td><td class="num">' + W(d.deco) + '</td></tr><tr><td>養客 ' + p.diy.ramp + ' 個月少賺的錢（平均只做到一半）</td><td class="num">' + W(d.ramp) + '</td></tr>' +
    '<tr class="tot"><td>自己開的代價</td><td class="num">' + W(d.total) + '</td></tr><tr><td>頂讓的代價（頂讓金＋整修）</td><td class="num">' + W(r.sunk) + '</td></tr></tbody></table>' +
    '<p class="verdict ' + (d.save >= 0 ? 'good' : 'bad') + '">' + (d.save >= 0 ? '頂讓大約省下 ' + W(d.save) + '。' : '頂讓反而多花 ' + W(-d.save) + '，找空店自己開可能比較划算。') + '</p>' +
    '<p class="small">設備用當年購入價估新品價，沒有算物價上漲；自己開的地點與這間店不同，客源要重新經營。</p></div>';
  // 動作
  h += '<div class="sheet noprint"><div class="sheet-no">下一步</div><h3>帶走這份估價</h3><div class="btns">' +
    '<button class="btn" data-act="toChecklist">➜ 帶到開店前置清單</button><button class="btn alt" data-act="share">🔗 複製分享連結</button><button class="btn alt" data-act="md">📋 複製 Markdown 報告</button><button class="btn alt" data-act="csv">⬇ 點交清單 CSV</button><button class="btn alt" data-act="print">🖨 列印／存 PDF</button></div>' +
    '<p class="small">頂讓後營業登記、稅籍、食品業者登錄都要用你自己的名義重新辦，開店前置清單會排出要辦的項目。</p></div>';
  h += aiHTML();
  return h;
}

function flagsHTML(r){
  var f = r.flags, L = {ok:'🟢 目前沒看到大問題', warn:'🟡 還有項目沒確認或有一般紅旗', bad:'🔴 有關鍵紅旗，先別付錢'}[f.light];
  return '<div class="sheet"><div class="sheet-no">紅旗檢查</div><h3>' + L + '</h3>' +
    '<p class="small">付訂金前逐項確認。標「關鍵」的只要一項是「否」，頂讓金再便宜都要先停下來。這份清單是本工具自己整理的經驗清單，不是法律意見；簽約前可以請代書或律師看合約。</p>' +
    '<p class="tallyline">已確認 ' + f.ok.length + '・紅旗 ' + f.red.length + '・還沒問 ' + f.unk.length + '</p>' +
    '<ol class="flags">' + D.FLAGS.map(function(x){
      var a = r.p.flags[x.id] || '';
      return '<li class="' + (a === x.bad ? 'red' : a ? 'okk' : '') + '"><div class="fq">' + (x.key ? '<em>關鍵</em>' : '') + esc(x.q) + '</div>' +
        '<div class="yn" role="group" aria-label="' + esc(x.q) + '">' + [['yes', '是'], ['no', '否'], ['', '還沒問']].map(function(o){ return '<button data-act="flag" data-id="' + x.id + '" data-v="' + o[0] + '" aria-pressed="' + (a === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        '<p class="small">' + esc(x.why) + (x.law ? ' <a href="' + x.law[1] + '" target="_blank" rel="noopener">' + esc(x.law[0]) + '</a>' : '') + (x.id === 'reg' ? ' <a href="#" data-act="toChecklist">➜ 開店前置清單</a>' : '') + '</p></li>';
    }).join('') + '</ol></div>';
}

/* 輸入時只更新數字與結果，不重繪表單（焦點才不會跑掉） */
function refresh(){
  var r = R();
  var vd = D.VERDICT[r.vd];
  $('strip').innerHTML = '<span class="st-l">開價</span><b class="num">' + W(r.ask) + '</b><span class="st-l">合理區間</span><b class="num">' + W(r.lo) + '～' + W(r.hi) + '</b><span class="pill ' + r.vd + '">' + vd.ic + ' ' + vd.n + '</span><span class="st-l">議價目標</span><b class="num">' + W(r.target) + '</b>';
  r.eq.rows.forEach(function(x){ var el = document.querySelector('[data-v="' + x.it.id + '"]'); if(el){ el.textContent = W(x.v); el.className = 'val num' + (x.v < 0 ? ' neg' : '') + (x.old && !x.deco && x.it.use === 'yes' ? ' old' : ''); el.title = x.old ? '已超過堪用年數' : ''; } });
  var t = $('eqTally');
  if(t) t.innerHTML = '<span>可賣二手的設備 <b class="num">' + W(r.eq.sell) + '</b></span><span>沿用的裝潢 <b class="num">' + W(r.eq.deco) + '</b></span>' + (r.eq.rm > 0 ? '<span>拆除復原 <b class="num neg">−' + W(r.eq.rm) + '</b></span>' : '') + '<span class="tt">設備裝潢合計 <b class="num">' + W(r.eq.lo) + '～' + W(r.eq.hi) + '</b></span><span>這些東西買新的約 <b class="num">' + W(r.eq.newEq + r.eq.newDeco) + '</b></span>';
  t = $('leaseTally');
  if(t) t.innerHTML = '<span>接手後月租 <b class="num">' + W(r.ls.rentAfter) + '</b></span>' + (r.ls.mk > 0 && r.p.shop.ping > 0 ? '<span>每坪 <b class="num">' + Math.round(r.ls.rentAfter * 10000 / r.p.shop.ping).toLocaleString('en-US') + ' 元</b>（行情 ' + Math.round(r.ls.mk * 10000 / r.p.shop.ping).toLocaleString('en-US') + ' 元）</span>' : '') +
    '<span class="tt">租約價值 <b class="num">' + W(r.ls.lo) + '～' + W(r.ls.hi) + '</b></span><span class="small" style="flex-basis:100%">' + esc(r.ls.why) + '</span>';
  t = $('revTally');
  if(t){ var lv = {hi:'高', mid:'中', lo:'低'}[r.rv.lv];
    t.innerHTML = '<span>營收可信度 <b class="num">' + Math.round(r.rv.cr * 100) + '%</b>（' + lv + '）</span><span>打折後 <b class="num">' + W(r.rv.disc) + '</b></span>' +
      (r.rv.countRev > 0 ? '<span>你數的推算 <b class="num">' + W(r.rv.countRev) + '</b>' + (r.rv.gap !== null ? '（' + (r.rv.gap > 0 ? '+' : '') + r.rv.gap + '%）' : '') + '</span>' : '') +
      '<span>採用營收 <b class="num">' + W(r.rv.used) + '</b></span><span>原料 ' + r.rv.cogs + '%</span><span class="tt">接手後月淨利 <b class="num' + (r.rv.net < 0 ? ' neg' : '') + '">' + W(r.rv.net) + '</b></span><span class="tt">客源價值 <b class="num">' + W(r.rv.lo) + '～' + W(r.rv.hi) + '</b></span>'; }
  var keepAi = $('aiOut') ? $('aiOut').innerHTML : '';
  $('panel-result').innerHTML = resultHTML(r);
  if(keepAi) $('aiOut').innerHTML = keepAi;
  $('panel-flags').innerHTML = flagsHTML(r);
}

/* ---------- AI（只寫文字，數字照規則） ---------- */
var AI_TASKS = {
  nego:{n:'💬 議價說帖', ask:'幫我寫一段跟原店主議價時可以講的話（300 字內），語氣客氣但有根據，引用下面的理由與數字，最後提出議價目標價。'},
  ask:{n:'❓ 要問原店主的問題', ask:'列出 12 個簽約前要問原店主或房東的具體問題，依「營收、設備、租約、債務與登記、交接」分組，每題一行。'},
  deal:{n:'📝 頂讓合約要寫的條款', ask:'列出頂讓合約建議寫進去的條款重點（點交清單、付款分期與尾款、債務切割、房東同意、競業、員工、會員儲值金、違約處理），每點一兩句白話說明。最後提醒這不是法律意見，簽約前請代書或律師看過。'}
};
function aiFacts(){
  var r = R(), p = r.p;
  return '【店】' + (p.shop.name || '未命名') + '・' + D.TYPES[p.shop.type].n + '・' + p.shop.ping + ' 坪・頂讓原因：' + D.REASONS[p.shop.reason] + '\n' +
    '【開價】' + W(r.ask) + '；本工具規則算的合理區間 ' + W(r.lo) + '～' + W(r.hi) + '，議價目標 ' + W(r.target) + '（' + D.VERDICT[r.vd].n + '）\n' +
    '【設備】' + p.items.map(function(x){ return (x.n || D.CATS[x.cat].n) + '（購入 ' + x.buy + ' 萬、' + x.age + ' 年、' + D.COND[x.cond].n + (x.use === 'no' ? '、用不到' : '') + '）'; }).join('、') + '；估殘值 ' + W(r.eq.mid) + '\n' +
    '【租約】剩 ' + p.lease.left + ' 個月、月租 ' + W(p.lease.rent) + '、房東：' + D.LANDLORD[p.lease.landlord].n + '；租約價值 ' + W(r.ls.mid) + '（' + r.ls.why + '）\n' +
    '【營收】老闆說 ' + W(p.rev.claim) + '／月，證據：' + (Object.keys(p.rev.proofs).map(function(k){ return D.PROOFS[k].n; }).join('、') || '無') + '；採用 ' + W(r.rv.used) + '，接手後月淨利 ' + W(r.rv.net) + '；回本 ' + D.ym(r.pay) + '\n' +
    '【議價理由】' + (r.reasons.join('；') || '無') + '\n' +
    '【紅旗】' + (r.flags.red.map(function(f){ return f.q; }).join('；') || '目前沒有') + '；還沒確認 ' + r.flags.unk.length + ' 項';
}
function aiPrompt(task){
  return '你是協助台灣小店創業者評估店面頂讓的助理。請用繁體中文（台灣用語）回答。' + AI_TASKS[task].ask + '\n\n' +
    '規則：下面的數字都是工具依規則算好的，不要更改、不要自己重算或編造新的數字；不確定的地方標示【請查證】；不要冒用任何真實人物、品牌或機關的名義；這不是法律或會計意見。\n\n' + aiFacts();
}
function aiHTML(){
  return '<div class="sheet noprint"><div class="sheet-no">AI 助手</div><h3>🤖 請 AI 幫忙寫</h3><p class="small">AI 只寫文字，數字與燈號一律用上面規則算的結果。沒有金鑰也能按「📋 複製提示詞」貼到任何 AI。內容由 AI 產生，使用前請自己看過。</p>' +
    Object.keys(AI_TASKS).map(function(k){ return '<div class="btns"><button class="btn" data-act="ai" data-id="' + k + '">' + AI_TASKS[k].n + '</button><button class="btn alt" data-act="aiCopy" data-id="' + k + '">📋 複製提示詞</button></div>'; }).join('') +
    '<div id="aiOut" class="aiout"></div></div>';
}
function copyText(text, msg){
  function fb(){ var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try{ document.execCommand('copy'); toast(msg); }catch(e){ toast('複製失敗，請手動選取'); } ta.remove(); }
  if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function(){ toast(msg); }, fb); else fb();
}
function aboutHTML(){
  return '<div class="sheet"><div class="sheet-no">說明</div><h3>這是什麼</h3><p>別人開價「頂讓金 60 萬」，通常是一口價，說不清楚錢付在哪裡。這個工具把頂讓金拆成三塊，各估一個合理區間：</p>' +
    '<ol><li><b>設備與裝潢殘值</b>：逐項點交，依堪用年數折舊、看狀況、打二手行情；用不到的裝潢還要扣拆除費。</li><li><b>剩餘租約</b>：原租金比行情便宜、房東又肯讓你沿用，才有價值。</li><li><b>原店客源</b>：老闆說的營收依證據打折，扣掉成本後的月淨利乘上幾個月。</li></ol>' +
    '<p>再對照開價給燈號與議價目標，算回本期是不是比剩餘租期短，並和「找空店自己開」比較。</p>' +
    '<p class="small">建議順序：<a href="' + SSS_URL + '" target="_blank" rel="noopener">開店選址評估</a>（地段）→ 本工具（這間店值多少）→ <a href="' + SOC_URL + '" target="_blank" rel="noopener">開店前置清單</a>（登記與開幕）。詳細步驟請看 <a href="manual.html">📖 操作手冊</a>。</p>' +
    '<p class="small">所有係數（堪用年數、二手行情、可信度權重、客源月數）都是本工具自訂的經驗值，不是鑑價標準；資料只存在這台裝置。範例店名與數字全部虛構。</p></div>';
}

/* ---------- 彈窗、警語、設定 ---------- */
function openModal(h){ $('modalBox').innerHTML = h; $('modal').classList.add('show'); $('modalBox').scrollTop = 0; var f = $('modalBox').querySelector('button,a,input'); if(f) f.focus(); }
function closeModal(){ $('modal').classList.remove('show'); }
var toastT;
function toast(m){ var o = document.querySelector('.toast'); if(o) o.remove(); var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = m; document.body.appendChild(t); clearTimeout(toastT); toastT = setTimeout(function(){ t.remove(); }, 3000); }
// 使用警語：頁面上看得到（warn-line、頁尾、⚙），首次造訪自動跳出一次
var WARN_HTML = '<h2>⚠ 使用警語</h2><ul>' +
  '<li>估價為規則式參考，<b>不是鑑價、會計或法律意見</b>；營收與設備狀況請自己查證。</li>' +
  '<li>堪用年數、二手行情、營收可信度、客源月數等係數都是本工具自訂的經驗值，不是任何官方或公會的標準。</li>' +
  '<li>紅旗清單是自己整理的檢查項目，不保證涵蓋所有風險；簽約前建議請代書或律師看合約，並先取得房東書面同意。</li>' +
  '<li>範例店名與數字全部虛構。AI 產生的文字可能有錯，使用前請自己看過。</li>' +
  '<li>本工具為個人製作的非官方工具，與財政部、內政部及任何頂讓媒合平台沒有隸屬或合作關係。</li>' +
  '<li>資料只存在這台裝置的瀏覽器，不會上傳；換裝置前請先在 ⚙ 下載備份檔。分享連結會包含你填的全部內容。</li></ul>';
function showWarn(){ openModal(WARN_HTML + '<div class="vstack"><button class="btn" data-act="close">我知道了</button></div>'); }
function sec(id, title, val, body){ return '<details class="set-sec" data-sec="' + id + '"><summary><span class="sst">' + title + '</span><span class="ssv">' + esc(val) + '</span></summary><div class="set-body">' + body + '</div></details>'; }
function cfgHTML(){
  var c = D.cfgOf(S), L = {used:'二手行情：帳面殘值的幾成（%）', floor:'超齡但能用的設備，最低殘值（購入價 %）', rmPct:'用不到的裝潢，拆除費（購入價 %）', leaseShare:'租金比行情便宜的差額，算幾成（%）', leaseCap:'租金差額最多算幾個月', gmHi:'客源月數：營收可信度高', gmMid:'客源月數：可信度中', gmLo:'客源月數：可信度低'};
  return '<p class="small">都是自訂經驗值，依你的行業與地區調整。</p><div class="row">' + Object.keys(L).map(function(k){ return '<label class="fld">' + L[k] + '<input type="number" step="any" data-cfg="' + k + '" value="' + c[k] + '"></label>'; }).join('') + '</div><div class="vstack"><button class="btn alt" data-act="cfgReset">恢復預設係數</button></div>';
}
function openSettings(){
  var xl = lsGet('fsize') === 'xl';
  openModal('<div class="bar"><h2 style="flex:1 1 0">⚙ 常用設定</h2><button class="ibtn" data-act="foldall">全部展開／收合</button></div>' +
    sec('cfg', '估價係數', '二手 ' + D.cfgOf(S).used + '%', cfgHTML()) +
    sec('data', '資料', '只存在這台裝置', '<p class="small">換電腦或手機前先下載備份檔，再到新裝置還原。</p><div class="vstack"><button class="btn" data-act="backup">下載備份檔</button><button class="btn alt" data-act="restore">從備份檔還原</button><button class="btn red" data-act="wipe">清除全部資料</button></div><input type="file" id="restoreFile" accept=".json,application/json" hidden>') +
    sec('ai', '🤖 AI 設定', window.TOOL_AI ? TOOL_AI.status() : '', window.TOOL_AI ? TOOL_AI.settingsHTML() : '') +
    sec('view', '顯示', xl ? '大字' : '標準字', '<div class="vstack"><button class="btn' + (xl ? ' alt' : '') + '" data-fontsize="m">標準字</button><button class="btn' + (xl ? '' : ' alt') + '" data-fontsize="xl">大字</button></div>') +
    sec('about', '關於本工具', '', '<p>👤 創作者 Mark Tsai（蔡豐全）<br><a href="manual.html#creator">創作者資料與聯絡方式</a></p><div class="vstack"><a class="btn alt" href="manual.html">📖 操作手冊</a><button class="btn alt" data-act="warn">⚠ 使用警語</button>' +
      (standalone ? '' : '<button class="btn alt" data-act="install">📲 加入主畫面</button>') + '</div><p class="small" style="margin-top:.5rem">訪客數 <img src="' + COUNTER + '" alt="訪客次數" height="20" loading="lazy" style="vertical-align:middle"></p>') +
    '<div class="vstack"><button class="btn" data-act="close">關閉</button></div>');
  var open = lsJson('fold', []);
  document.querySelectorAll('.set-sec').forEach(function(d){ d.open = open.indexOf(d.dataset.sec) >= 0; d.addEventListener('toggle', saveFold); });
  $('restoreFile').addEventListener('change', restoreFile);
  if(window.TOOL_AI) TOOL_AI.bind(function(){ openSettings(); var d = document.querySelector('.set-sec[data-sec="ai"]'); if(d) d.open = true; });
}
function saveFold(){ var o = []; document.querySelectorAll('.set-sec').forEach(function(d){ if(d.open) o.push(d.dataset.sec); }); lsSet('fold', JSON.stringify(o)); }
function applyView(){ document.documentElement.dataset.fsize = lsGet('fsize') === 'xl' ? 'xl' : 'm'; }

/* ---------- 檔案、分享 ---------- */
function download(name, text, type){ var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type:type})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function restoreFile(ev){
  var f = ev.target.files[0]; if(!f) return;
  var rd = new FileReader();
  rd.onload = function(){
    try{ var j = JSON.parse(rd.result); if(j.app !== 'shop-takeover-evaluator' || !j.state || !j.state.shop) throw 0; S = D.normalize(j.state); save(); closeModal(); render(); toast('已還原備份'); }
    catch(e){ toast('這不是店面頂讓評估的備份檔'); }
  };
  rd.readAsText(f);
}
function b64e(s){ return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function b64d(s){ s = s.replace(/-/g, '+').replace(/_/g, '/'); while(s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); }
function shareUrl(){ var x = clone(S); x.items.forEach(function(it){ delete it.id; }); return location.origin + location.pathname + '#s=' + b64e(JSON.stringify(x)); }
function checklistUrl(){ return SOC_URL + '#s=' + b64e(JSON.stringify(D.checklistCtx(R()))); }
function csv(){
  var r = R(), rows = [['品名', '類別', '購入價（萬）', '用了幾年', '狀況', '會沿用', '拆除費（萬）', '估殘值（萬）']];
  r.eq.rows.forEach(function(x){ var it = x.it; rows.push([it.n, D.CATS[it.cat].n, it.buy, it.age, D.COND[it.cond].n, it.use === 'yes' ? '會' : '不會', x.rm || '', D.r1(x.v)]); });
  return '﻿' + rows.map(function(rw){ return rw.map(function(v){ v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n');
}
function markdown(){
  var r = R(), p = r.p;
  return '# ' + (p.shop.name || '店面') + ' 頂讓估價\n\n- 開價：' + W(r.ask) + '\n- 合理區間：' + W(r.lo) + '～' + W(r.hi) + '（' + D.VERDICT[r.vd].n + '）\n- 議價目標：' + W(r.target) + '\n\n' +
    '| 項目 | 低 | 中 | 高 |\n|---|---|---|---|\n| 設備與裝潢殘值 | ' + W(r.eq.lo) + ' | ' + W(r.eq.mid) + ' | ' + W(r.eq.hi) + ' |\n| 剩餘租約 | ' + W(r.ls.lo) + ' | ' + W(r.ls.mid) + ' | ' + W(r.ls.hi) + ' |\n| 原店客源 | ' + W(r.rv.lo) + ' | ' + W(r.rv.mid) + ' | ' + W(r.rv.hi) + ' |\n\n' +
    '- 開店要準備現金 ' + W(r.cash) + '；照開價回本 ' + D.ym(r.pay) + '；剩餘租約 ' + p.lease.left + ' 個月\n' +
    (r.reasons.length ? '\n## 議價理由\n' + r.reasons.map(function(s){ return '- ' + s; }).join('\n') + '\n' : '') +
    (r.flags.red.length ? '\n## 紅旗\n' + r.flags.red.map(function(f){ return '- ' + f.q; }).join('\n') + '\n' : '') +
    '\n> 店面頂讓評估（規則式參考，不是鑑價或法律意見）・' + today();
}
function readHash(){
  var m = /#s=([\w-]+)/.exec(location.hash); if(!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  var raw, x; try{ raw = JSON.parse(b64d(m[1])); x = raw && raw.from === 'site' ? D.fromSite(raw) : raw && raw.shop ? D.normalize(raw) : null; }catch(e){ x = null; }
  if(!x){ setTimeout(function(){ toast('連結格式不對，已略過'); }, 0); return; }
  x.items.forEach(function(it){ it.id = D.itemId(); });
  var fromSite = raw.from === 'site';
  if(!lsGet('state')){ S = x; save(); setTimeout(function(){ toast(fromSite ? '已帶入選址評估的店面，請補上開價與設備' : '已套用連結裡的估價'); }, 0); return; }
  V.pending = x;
  setTimeout(function(){ openModal('<h2>🔗 要套用連結裡的店面嗎？</h2><p>' + (fromSite ? '從開店選址評估帶來「' + esc(x.shop.name || '店面') + '」：店型、坪數、月租、行情與估計營業額。' : '連結裡是一份完整的頂讓估價「' + esc(x.shop.name || '店面') + '」。') + '</p><p class="small">套用後會取代目前這一份（建議先在 ⚙ 下載備份檔）。</p><div class="vstack"><button class="btn" data-act="usePending">套用</button><button class="btn alt" data-act="close">不要，維持目前的</button></div>'); }, 0);
}

/* ---------- 事件 ---------- */
var ACT = {
  settings:openSettings, close:closeModal, warn:showWarn, print:function(){ window.print(); },
  foldall:function(){ var d = document.querySelectorAll('.set-sec'), any = Array.prototype.some.call(d, function(x){ return !x.open; }); d.forEach(function(x){ x.open = any; }); saveFold(); },
  preset:function(el){ var p = D.PRESETS.filter(function(x){ return x.id === el.dataset.id; })[0]; if(!p) return; S = D.normalize(clone(p.x)); S.items.forEach(function(it){ it.id = D.itemId(); }); save(); render(); toast('已載入範例：' + p.n.replace(/^\S+\s/, '')); },
  addItem:function(){ S.items.push({id:D.itemId(), n:'', cat:'kitchen', buy:'', age:'', cond:'ok', use:'yes', rm:''}); save(); $('panel-eq').innerHTML = eqHTML(); refresh(); var ins = document.querySelectorAll('.eqt input[data-k="n"]'); if(ins.length) ins[ins.length - 1].focus(); },
  delItem:function(el){ var i = S.items.findIndex(function(x){ return x.id === el.dataset.id; }); if(i < 0) return; var gone = S.items.splice(i, 1)[0]; V.undo = {it:gone, i:i}; save(); $('panel-eq').innerHTML = eqHTML(); refresh(); toast('已刪除「' + (gone.n || '這一項') + '」，按 Ctrl+Z 可復原'); },
  flag:function(el){ var v = el.dataset.v; if(v) S.flags[el.dataset.id] = v; else delete S.flags[el.dataset.id]; save(); refresh(); },
  toChecklist:function(){ window.open(checklistUrl(), '_blank', 'noopener'); toast('已開啟開店前置清單（登記型態、員工數請在那邊再調整）'); },
  share:function(){ copyText(shareUrl(), '已複製分享連結（含你填的全部內容）'); },
  md:function(){ copyText(markdown(), '已複製 Markdown 報告'); },
  csv:function(){ download('點交清單-' + (S.shop.name || '店面') + '-' + today() + '.csv', csv(), 'text/csv'); },
  aiCopy:function(el){ copyText(aiPrompt(el.dataset.id), '已複製提示詞，可以貼到任何 AI'); },
  ai:function(el){
    var out = $('aiOut'), k = el.dataset.id;
    if(!window.TOOL_AI || !TOOL_AI.ready()){ out.textContent = '還沒有設定 AI 金鑰：到 ⚙ 常用設定 →「🤖 AI 設定」填入，或按「📋 複製提示詞」貼到任何 AI。'; return; }
    out.textContent = 'AI 思考中…';
    TOOL_AI.callLLM(aiPrompt(k), null, false, function(m){ out.textContent = m; }).then(function(t){ out.textContent = AI_TASKS[k].n + '（AI 產生，請自己看過）\n\n' + t; }, function(e){ out.textContent = '❌ ' + e.message; });
  },
  usePending:function(){ if(V.pending){ S = V.pending; V.pending = null; save(); } closeModal(); render(); toast('已套用'); },
  cfgReset:function(){ S.cfg = {}; save(); openSettings(); render(); toast('已恢復預設係數'); },
  backup:function(){ download('店面頂讓評估備份-' + today() + '.json', JSON.stringify({app:'shop-takeover-evaluator', v:1, saved:new Date().toISOString(), state:S}, null, 1), 'application/json'); },
  restore:function(){ $('restoreFile').click(); },
  wipe:function(){ openModal('<h2>清除全部資料？</h2><p>這台裝置上的資料都會刪掉，無法復原。建議先下載備份檔。</p><div class="vstack"><button class="btn red" data-act="wipeYes">確定清除</button><button class="btn alt" data-act="close">取消</button></div>'); },
  wipeYes:function(){ lsDel('state'); S = defaults(); closeModal(); render(); toast('已清除'); },
  install:function(){
    var m = ios ? '請按 Safari 下方的「分享」圖示，選「加入主畫面」。' : '請按瀏覽器網址列右側的安裝圖示，或右上角選單的「安裝應用程式／加到主畫面」。';
    if(window._dp){ window._dp.prompt(); window._dp.userChoice.then(function(){ window._dp = null; }); }
    else openModal('<h2>📲 加入主畫面</h2><p>' + m + '</p><div class="vstack"><button class="btn" data-act="close">知道了</button></div>');
  }
};
function showTab(t){ V.tab = t; lsSet('tab', V.tab); document.querySelectorAll('.tabs button').forEach(function(b){ b.setAttribute('aria-selected', b.dataset.tab === V.tab); }); document.querySelectorAll('.panel').forEach(function(s){ s.hidden = s.dataset.p !== V.tab; }); }
document.addEventListener('click', function(ev){
  var el = ev.target.closest('[data-act],[data-tab],[data-fontsize]');
  if(!el){ if(ev.target.id === 'modal') closeModal(); return; }
  var ds = el.dataset;
  if(ds.act){ if(el.tagName === 'A') ev.preventDefault(); if(ACT[ds.act]) ACT[ds.act](el); return; }
  if(ds.tab){ showTab(ds.tab); if(!el.closest('.tabs')) window.scrollTo(0, $('strip').offsetTop - 40); return; }
  if(ds.fontsize){ lsSet('fsize', ds.fontsize); applyView(); openSettings(); return; }
});
function val(t){ return t.type === 'checkbox' ? t.checked : t.type === 'number' ? (t.value === '' ? '' : Number(t.value)) : t.value; }
document.addEventListener('input', function(ev){
  var t = ev.target, ds = t.dataset;
  if(ds.f){ set(ds.f, val(t)); save(); refresh(); return; }
  if(ds.i){ var it = S.items.filter(function(x){ return x.id === ds.i; })[0]; if(it){ it[ds.k] = val(t); save(); if(ds.k === 'cat'){ var y = window.scrollY; $('panel-eq').innerHTML = eqHTML(); window.scrollTo(0, y); } refresh(); } return; }
  if(ds.cfg){ S.cfg = S.cfg || {}; S.cfg[ds.cfg] = val(t); save(); refresh(); }
});
// 離開欄位時把空白或超出範圍的數字整理回合法值（只有真的被修正才動，避免吃掉使用者的下一次點擊）
document.addEventListener('change', function(ev){
  var t = ev.target;
  if(t.type !== 'number') return;
  var n = D.normalize(S), cur, fix;
  if(t.dataset.f){ cur = get(t.dataset.f); fix = (function(){ var a = t.dataset.f.split('.'), o = n; for(var i = 0; i < a.length; i++) o = o[a[i]]; return o; })(); if(cur !== '' && cur !== fix){ set(t.dataset.f, fix); t.value = fix; save(); refresh(); } }
  else if(t.dataset.i){ var it = S.items.filter(function(x){ return x.id === t.dataset.i; })[0], ni = n.items.filter(function(x){ return x.id === t.dataset.i; })[0]; if(it && ni && it[t.dataset.k] !== '' && it[t.dataset.k] !== ni[t.dataset.k]){ it[t.dataset.k] = ni[t.dataset.k]; t.value = ni[t.dataset.k]; save(); refresh(); } }
});
document.addEventListener('keydown', function(e){
  if(e.key === 'Escape' && $('modal').classList.contains('show')) closeModal();
  if((e.ctrlKey || e.metaKey) && e.key === 'z' && V.undo && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName)){ S.items.splice(V.undo.i, 0, V.undo.it); V.undo = null; save(); $('panel-eq').innerHTML = eqHTML(); refresh(); toast('已復原'); }
});

/* ---------- 跑馬燈（工作區共用公告，不可關） ---------- */
function initMarquee(){
  var URL_ = "https://script.google.com/macros/s/AKfycbwKX0DNNbY8y4nf90BFTHtxgfqJcHHcZasRrgycl4QAe52_hkjMWSkYk4xOsqU-JPCROw/exec";
  var REFRESH = 20 * 60 * 1000, bar = $('marqueeBar'), track = $('marqueeTrack'), lastKey = null;
  function appendText(c, text){ var re = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, li = 0, m; while((m = re.exec(text))){ if(m.index > li) c.appendChild(document.createTextNode(text.slice(li, m.index))); var a = document.createElement('a'); a.href = m[2]; a.textContent = m[1]; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.style.color = 'inherit'; a.style.textDecoration = 'underline'; c.appendChild(a); li = re.lastIndex; } if(li < text.length) c.appendChild(document.createTextNode(text.slice(li))); }
  function renderM(items){
    if(!items || !items.length) return;
    var k = JSON.stringify(items); if(k === lastKey) return; lastKey = k; track.innerHTML = '';
    var fr = document.createDocumentFragment();
    function pass(){ items.forEach(function(it, i){ if(i > 0) fr.appendChild(document.createTextNode('　★　')); appendText(fr, String(it)); }); }
    pass(); fr.appendChild(document.createTextNode('　★　')); pass(); track.appendChild(fr);
    bar.classList.add('show'); document.body.classList.add('has-marquee');
    track.style.animationDuration = Math.max(track.scrollWidth / 2 / 60, 12) + 's';
  }
  function fetchM(){ fetch(URL_, {method:'POST', body:JSON.stringify({serial:''})}).then(function(r){ return r.json(); }).then(function(d){ if(d && Array.isArray(d.marquee) && d.marquee.length){ lsSet('marquee', JSON.stringify(d.marquee)); renderM(d.marquee); } }).catch(function(){}); }
  renderM(lsJson('marquee', [])); fetchM(); setInterval(fetchM, REFRESH);
}

/* ---------- 啟動 ---------- */
window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); window._dp = e; });
if('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('service-worker.js').catch(function(){});
(function(){ if(!window.TOOL_WATERMARK) return; var w = document.createElement('div'); w.id = 'pdfWatermark'; w.setAttribute('aria-hidden', 'true'); w.innerHTML = '<img alt="" src="' + window.TOOL_WATERMARK + '">'; document.body.appendChild(w); })();
readHash();
applyView(); render(); initMarquee();
window.addEventListener('hashchange', function(){ if(/#s=/.test(location.hash)){ readHash(); render(); } });
if(!lsGet('warnSeen')){ lsSet('warnSeen', '1'); if(!V.pending) showWarn(); }
// 測試掛鉤
window._tool = {render:render, refresh:refresh, get S(){ return S; }, get V(){ return V; }, calc:R, shareUrl:shareUrl, checklistUrl:checklistUrl, aiPrompt:aiPrompt, markdown:markdown, csv:csv};
})();
