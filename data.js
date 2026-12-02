/* 店面頂讓評估：計算引擎（瀏覽器 window.STE，node 可 require）
   純函式、不碰 DOM。改了這支檔案跑 node tools/test_engine.mjs
   頂讓金 = ① 設備與裝潢殘值 ＋ ② 剩餘租約價值 ＋ ③ 原店客源價值，各算低／中／高三個數。
   金額單位一律「萬元」（客單價例外，用元）。所有係數都是自訂經驗值，⚙ 可改的放在 CFG。 */
(function(root){
'use strict';

function num(v, d){ if(v === '' || v == null) return d; v = Number(v); return isFinite(v) ? v : d; }
function clamp(v, lo, hi, d){ v = num(v, d); return Math.min(hi, Math.max(lo, v)); }
function r1(v){ return Math.round(v * 10) / 10; }
function r2(v){ return Math.round(v * 100) / 100; }

/* 店型：代碼與開店選址評估、開店前置清單相同（不收網路商店，沒有店面可頂） */
var TYPES = {
  food:   {n:'餐飲／飲料店', ic:'🍜', cogs:35},
  retail: {n:'零售實體店', ic:'🛍', cogs:55},
  beauty: {n:'美容美髮美甲', ic:'💇', cogs:15},
  service:{n:'工作室／服務業', ic:'🛠', cogs:15},
  stall:  {n:'攤販／小吃攤', ic:'⛺', cogs:40}
};

/* 設備類別：life＝實際堪用年數（自訂經驗值，不是稅法年數）；tax＝稅法參考（只寫查證過的）
   deco＝裝潢類：不能拿去賣二手，只對「會沿用的人」有價值；不用還要花錢拆 */
var CATS = {
  fridge: {n:'冷凍冷藏（冰箱、冷凍櫃、展示櫃）', life:8},
  kitchen:{n:'廚房與生財器具（爐具、烤箱、製冰機、封口機）', life:6, tax:'工具、器具（含生財器具）稅法耐用年數 5 年'},
  coffee: {n:'咖啡機、飲料機、磨豆機', life:6, tax:'工具、器具（含生財器具）稅法耐用年數 5 年'},
  pos:    {n:'收銀 POS、電腦、監視器', life:4, tax:'電子計算機及其周邊設備稅法耐用年數 3 年'},
  aircon: {n:'冷氣空調、排油煙', life:8},
  furn:   {n:'桌椅、櫃架、陳列架', life:6},
  beauty: {n:'美髮美容椅、洗頭床、儀器', life:6},
  sign:   {n:'招牌、燈箱', life:5},
  deco:   {n:'裝潢（天花板、地板、隔間、水電管線）', life:5, deco:true},
  other:  {n:'其他', life:5}
};
var COND = {good:{n:'好', f:1}, ok:{n:'普通', f:.8}, poor:{n:'差／要修', f:.5}};

/* 營收查證方式：w＝這個證據的可信度（自訂經驗值） */
var PROOFS = {
  tax401:  {n:'營業稅申報書（401）或統一發票明細', w:.9},
  count:   {n:'我自己到現場數過來客數', w:.8},
  bank:    {n:'銀行入帳、刷卡與行動支付撥款紀錄', w:.7},
  pos:     {n:'POS／收銀機報表', w:.6},
  platform:{n:'外送平台後台（只代表外送那一塊）', w:.5},
  oral:    {n:'只有老闆口頭說', w:.3}
};

/* 房東態度 */
var LANDLORD = {
  keep:  {n:'同意由我承接原租約（租金不變）'},
  renew: {n:'要跟我重簽，租金不變'},
  up:    {n:'要跟我重簽，而且要漲租'},
  unk:   {n:'還沒問房東／房東沒表態'}
};

/* 可在 ⚙ 改的係數（自訂經驗值） */
var CFG = {
  used:70,       // 二手行情：帳面殘值的幾成（%）
  floor:10,      // 還能用的設備，殘值最低算購入價的幾 %
  rmPct:15,      // 不沿用的裝潢，拆除復原費約購入價的幾 %
  leaseShare:50, // 租金比行情便宜的差額，頂讓金只算幾成（%）
  leaseCap:36,   // 租金差額最多算幾個月
  gmHi:6, gmMid:3, gmLo:1  // 客源價值：月淨利 × 幾個月（依營收可信度）
};

var REASONS = {
  move:'搬家、退休、家庭因素', other:'另有事業或要轉行', loss:'生意不好、虧錢', lease:'租約快到期或房東要漲租', unk:'沒說清楚'
};

var BASE = {
  shop:{name:'', type:'food', district:'', ping:15, ask:60, reason:'move'},
  items:[],
  lease:{left:24, rent:4, market:'', deposit:8, landlord:'unk', up:10, renew:false},
  rev:{claim:40, proofs:{oral:true}, cust:'', ticket:'', days:26, cogs:'', staff:6, other:2},
  plus:{fix:5, wc:20},
  diy:{deco:'', ramp:6},
  flags:{},
  cfg:{}
};
var nid = 0;
function itemId(){ return 'i' + Date.now().toString(36) + (nid++).toString(36); }

function cfgOf(x){
  var c = (x && x.cfg) || {}, o = {};
  Object.keys(CFG).forEach(function(k){ o[k] = clamp(c[k], 0, k === 'leaseCap' ? 120 : k.indexOf('gm') === 0 ? 24 : 100, CFG[k]); });
  return o;
}

// 把使用者輸入（可能是空字串、負數、亂打）整理成合法值
function normalize(x){
  x = x || {};
  var s = x.shop || {}, l = x.lease || {}, v = x.rev || {}, p = x.plus || {}, d = x.diy || {};
  var type = TYPES[s.type] ? s.type : 'food';
  var proofs = {};
  Object.keys(PROOFS).forEach(function(k){ if(v.proofs && v.proofs[k]) proofs[k] = true; });
  var flags = {};
  FLAGS.forEach(function(f){ var a = x.flags && x.flags[f.id]; if(a === 'yes' || a === 'no') flags[f.id] = a; });
  return {
    shop:{name:String(s.name || '').slice(0, 40), type:type, district:String(s.district || '').slice(0, 20),
      ping:clamp(s.ping, 0, 9999, 0), ask:clamp(s.ask, 0, 99999, 0), reason:REASONS[s.reason] ? s.reason : 'unk'},
    items:(Array.isArray(x.items) ? x.items : []).slice(0, 80).map(function(it){
      it = it || {};
      return {id:String(it.id || itemId()), n:String(it.n || '').slice(0, 40), cat:CATS[it.cat] ? it.cat : 'other',
        buy:clamp(it.buy, 0, 99999, 0), age:clamp(it.age, 0, 99, 0), cond:COND[it.cond] ? it.cond : 'ok',
        use:it.use === 'no' ? 'no' : 'yes', rm:it.rm === '' || it.rm == null ? '' : clamp(it.rm, 0, 99999, 0)};
    }),
    lease:{left:clamp(l.left, 0, 600, 0), rent:clamp(l.rent, 0, 9999, 0), market:l.market === '' || l.market == null ? '' : clamp(l.market, 0, 9999, 0),
      deposit:clamp(l.deposit, 0, 99999, 0), landlord:LANDLORD[l.landlord] ? l.landlord : 'unk', up:clamp(l.up, 0, 200, 10), renew:!!l.renew},
    rev:{claim:clamp(v.claim, 0, 99999, 0), proofs:proofs,
      cust:v.cust === '' || v.cust == null ? '' : clamp(v.cust, 0, 99999, 0), ticket:v.ticket === '' || v.ticket == null ? '' : clamp(v.ticket, 0, 999999, 0),
      days:clamp(v.days, 1, 31, 26), cogs:v.cogs === '' || v.cogs == null ? '' : clamp(v.cogs, 0, 100, 0),
      staff:clamp(v.staff, 0, 9999, 0), other:clamp(v.other, 0, 9999, 0)},
    plus:{fix:clamp(p.fix, 0, 99999, 0), wc:clamp(p.wc, 0, 99999, 0)},
    diy:{deco:d.deco === '' || d.deco == null ? '' : clamp(d.deco, 0, 99999, 0), ramp:clamp(d.ramp, 0, 36, 6)},
    flags:flags,
    cfg:x.cfg && typeof x.cfg === 'object' ? cfgOf(x) : {}
  };
}

/* ① 單一設備的價值 */
function itemValue(it, c){
  var cat = CATS[it.cat] || CATS.other, life = cat.life, cond = COND[it.cond].f;
  var left = Math.max(0, 1 - it.age / life);          // 直線折舊後剩下的比例
  if(cat.deco){
    if(it.use === 'no'){ var rm = it.rm === '' ? it.buy * c.rmPct / 100 : it.rm; return {v:-rm, left:left, book:0, rm:rm, deco:true, old:left === 0}; }
    return {v:it.buy * left * cond, left:left, book:it.buy * left, rm:0, deco:true, old:left === 0};
  }
  if(it.use === 'no') return {v:0, left:left, book:it.buy * left, rm:0, old:left === 0};
  var keep = Math.max(left, c.floor / 100);            // 還能用就有最低殘值
  var book = it.buy * keep;
  return {v:book * cond * c.used / 100, left:left, book:book, rm:0, old:left === 0};
}
function equipment(p, c){
  var rows = p.items.map(function(it){ var r = itemValue(it, c); r.it = it; return r; });
  var pos = 0, neg = 0, deco = 0, newEq = 0, newDeco = 0;
  rows.forEach(function(r){
    if(r.v < 0) neg += r.v; else if(r.deco) deco += r.v; else pos += r.v;
    if(r.it.use === 'yes'){ if(r.deco) newDeco += r.it.buy; else newEq += r.it.buy; }
  });
  // 可賣二手的設備 ±15%；裝潢只對你有用，再保守一點；拆除費照算
  return {rows:rows, lo:pos * .85 + deco * .7 + neg, mid:pos + deco + neg, hi:pos * 1.15 + deco + neg,
    sell:pos, deco:deco, rm:-neg, newEq:newEq, newDeco:newDeco};
}

/* ② 剩餘租約 */
function lease(p, c){
  var l = p.lease, rentAfter = l.landlord === 'up' ? l.rent * (1 + l.up / 100) : l.rent;
  var gap = 0, why = '';
  var mk = l.market === '' ? 0 : l.market;
  if(l.landlord === 'unk') why = '房東還沒表態，租約價值先算 0';
  else if(l.landlord === 'up') why = '房東要漲租，原租約的便宜租金不會留給你';
  else if(!(mk > 0)) why = '沒填附近行情，無法比較租金便不便宜';
  else if(mk <= rentAfter) why = '原租金沒有比行情便宜';
  else { gap = (mk - rentAfter) * Math.min(l.left, c.leaseCap); why = '原租金比行情便宜 ' + r1(mk - rentAfter) + ' 萬／月，算 ' + Math.min(l.left, c.leaseCap) + ' 個月'; }
  var v = gap * c.leaseShare / 100;
  return {rentAfter:rentAfter, gap:gap, lo:v * .5, mid:v, hi:v * 1.5, why:why, mk:mk};
}

/* ③ 原店營收 → 客源價值 */
function credibility(proofs){
  var ws = Object.keys(proofs).filter(function(k){ return proofs[k] && PROOFS[k]; }).map(function(k){ return PROOFS[k].w; }).sort(function(a, b){ return b - a; });
  if(!ws.length) return .3;
  var hard = ws.filter(function(w){ return w >= .6; }).length;   // 兩種以上「硬」證據互相印證加分
  return r2(Math.min(.95, ws[0] + (hard >= 2 ? .1 : 0)));
}
function credLevel(cr){ return cr >= .85 ? 'hi' : cr >= .6 ? 'mid' : 'lo'; }
var CRED_F = {hi:1, mid:.85, lo:.7};
function revenue(p, c, ls){
  var v = p.rev, cr = credibility(v.proofs), lv = credLevel(cr);
  var disc = v.claim * CRED_F[lv];
  var countRev = v.cust > 0 && v.ticket > 0 ? v.cust * v.ticket * v.days / 10000 : 0;
  var used = countRev > 0 ? Math.min(disc, countRev) : disc;
  var cogs = v.cogs === '' ? TYPES[p.shop.type].cogs : v.cogs;
  var net = used - used * cogs / 100 - ls.rentAfter - v.staff - v.other;
  var gm = {hi:c.gmHi, mid:c.gmMid, lo:c.gmLo}[lv];
  var cap = p.lease.renew ? gm : Math.min(gm, p.lease.left / 6);   // 租期太短，客源接不久
  var good = Math.max(0, net) * cap;
  return {cr:cr, lv:lv, disc:disc, countRev:countRev, used:used, cogs:cogs, net:net, gm:gm, cap:cap,
    gap:countRev > 0 && v.claim > 0 ? Math.round((countRev / v.claim - 1) * 100) : null,
    lo:good * .5, mid:good, hi:good * 1.5};
}

function verdictOf(ask, lo, hi){ return ask <= lo ? 'good' : ask <= hi ? 'mid' : 'bad'; }
var VERDICT = {good:{n:'划算', ic:'🟢', s:'開價低於合理區間下緣'}, mid:{n:'合理，可以議價', ic:'🟡', s:'開價落在合理區間內'}, bad:{n:'偏高', ic:'🔴', s:'開價高於合理區間上緣'}};

function calc(x){
  var p = normalize(x), c = cfgOf(p);
  var eq = equipment(p, c), ls = lease(p, c), rv = revenue(p, c, ls);
  var lo = Math.max(0, eq.lo + ls.lo + rv.lo), mid = Math.max(0, eq.mid + ls.mid + rv.mid), hi = Math.max(0, eq.hi + ls.hi + rv.hi);
  var ask = p.shop.ask, vd = verdictOf(ask, lo, hi);
  var target = Math.min(ask, Math.round(mid * 2) / 2);
  // 拿不回來的錢＝頂讓金＋整修；押金與週轉金之後拿得回來，但開店當下要準備
  var sunk = ask + p.plus.fix, cash = sunk + p.lease.deposit + p.plus.wc;
  var pay = rv.net > 0 ? Math.ceil(sunk / rv.net) : null;
  var payT = rv.net > 0 ? Math.ceil((target + p.plus.fix) / rv.net) : null;
  var L = p.lease.left;
  var payLight = pay === null ? 'bad' : p.lease.renew ? (pay > 36 ? 'warn' : 'ok') : pay > L ? 'bad' : pay > L * .7 ? 'warn' : 'ok';
  // 不頂讓、找空店自己開：買新設備＋自己裝潢＋養客期少賺
  var diyDeco = p.diy.deco === '' ? eq.newDeco : p.diy.deco;
  var ramp = Math.max(0, rv.net) * p.diy.ramp * .5;   // 養客期平均只做到一半
  var diy = eq.newEq + diyDeco + ramp;
  var res = {p:p, c:c, eq:eq, ls:ls, rv:rv, lo:lo, mid:mid, hi:hi, ask:ask, vd:vd, target:target, over:ask - hi,
    sunk:sunk, cash:cash, pay:pay, payT:payT, payLight:payLight,
    diy:{eq:eq.newEq, deco:diyDeco, ramp:ramp, total:diy, save:diy - sunk}};
  res.reasons = reasons(res);
  res.flags = flagSummary(p.flags);
  return res;
}

/* 議價理由：哪一塊被灌水 */
function reasons(r){
  var o = [], p = r.p;
  var olds = r.eq.rows.filter(function(x){ return x.it.use === 'yes' && !x.deco && x.old; });
  if(olds.length) o.push('設備：' + olds.map(function(x){ return x.it.n || CATS[x.it.cat].n; }).slice(0, 4).join('、') + ' 已超過堪用年數，只能算最低殘值');
  var poor = r.eq.rows.filter(function(x){ return x.it.use === 'yes' && x.it.cond === 'poor'; });
  if(poor.length) o.push('設備：' + poor.length + ' 項狀況差、接手要修');
  if(r.eq.rm > 0) o.push('裝潢：有用不到的裝潢，拆除復原約 ' + r1(r.eq.rm) + ' 萬要算在你頭上');
  if(p.lease.landlord === 'unk') o.push('租約：房東還沒同意，頂讓後能不能續租不確定');
  if(p.lease.landlord === 'up') o.push('租約：房東要漲租 ' + p.lease.up + '%，每月成本變高');
  if(!p.lease.renew && p.lease.left < 24) o.push('租約：只剩 ' + p.lease.left + ' 個月，客源接不久');
  if(r.rv.lv === 'lo') o.push('營收：只有口頭或單一證據，宣稱營收打 7 折計算');
  else if(r.rv.lv === 'mid') o.push('營收：證據不夠完整，宣稱營收打 85 折計算');
  if(r.rv.gap !== null && r.rv.gap < -10) o.push('營收：你自己數的來客推算營收比老闆說的少 ' + Math.abs(r.rv.gap) + '%');
  if(r.rv.net <= 0) o.push('獲利：照查證後的營收扣掉成本是虧錢的，客源不值錢');
  if(p.shop.reason === 'loss') o.push('原因：老闆自己說生意不好，客源價值要打折');
  return o;
}

/* 紅旗檢查（自訂清單）：bad＝回答 bad 這個值就亮紅燈；law＝相關法條（只放查證過的） */
var FLAGS = [
  {id:'landlord', q:'房東已經書面同意由你承租（重簽新約或同意轉租）', bad:'no', key:true,
    why:'租約是房東和原店主簽的。沒有房東同意，頂讓金付了也可能拿不到店面。建議先跟房東簽好新約，再簽頂讓合約。',
    law:['民法第 443 條（轉租須經出租人承諾）', 'https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=B0000001&flno=443']},
  {id:'reason', q:'頂讓原因說得清楚，而且和你看到的情況對得上', bad:'no',
    why:'常見真實原因是生意不好、房東要漲租或附近要施工。多問鄰居和附近店家。'},
  {id:'debt', q:'原店沒有欠租、欠水電瓦斯、欠廠商貨款', bad:'no', key:true,
    why:'請原店主出示最近幾期的繳費收據，並在合約寫明交屋前的債務由原店主負責。'},
  {id:'tax', q:'原店主已經或會辦理停業、註銷，沒有欠稅', bad:'no',
    why:'稅籍跟著原店主走，不會轉給你；但原店主沒處理好，容易和你的新登記混在一起。'},
  {id:'eqown', q:'設備都是原店主的，沒有租賃或分期還沒繳完', bad:'no', key:true,
    why:'租來的設備（咖啡機、POS、製冰機常見）或分期沒繳完的，所有權不在原店主手上，付了錢也可能被收回。請看購買發票與合約。'},
  {id:'reg', q:'你知道營業登記不能頂讓，要用自己的名義重新辦', bad:'no',
    why:'商業登記、稅籍、食品業者登錄都是跟著「人」走。接手後要自己重新辦，可以用「開店前置清單」排出要辦的項目。'},
  {id:'zoning', q:'店面用途合法（使用執照可以做這一行、沒有違建、餐飲有消防設備）', bad:'no', key:true,
    why:'原店能開不代表你能重新登記成功。可以先向縣市政府問這個地址能不能登記你要的營業項目。'},
  {id:'noncomp', q:'合約寫原店主不會在附近再開同類的店', bad:'no',
    why:'頂讓金裡有「客源」的部分，原店主在隔壁重開，客人就跟著走了。約定範圍與期間要合理。'},
  {id:'staff', q:'員工要不要留任、舊員工的年資與資遣由誰負責，都講清楚了', bad:'no',
    why:'舊員工跟原店主的勞動契約不會自動轉給你。要留人就跟員工重新約定，年資怎麼算寫清楚。'},
  {id:'member', q:'會員儲值金、禮券、預購由誰負責已經說好', bad:'no',
    why:'客人拿舊儲值卡來消費，你接不接？沒講清楚最容易吵架。'},
  {id:'brand', q:'店名、招牌、粉專、Google 商家能不能一起移轉已經說好', bad:'no',
    why:'沿用舊店名才接得到老客人；店名若有註冊商標，要另外談授權或移轉。'},
  {id:'list', q:'有逐項點交清單（設備型號、數量、庫存），點交時會現場試機', bad:'no',
    why:'清單附在合約後面，點交時每一台都開機試過再簽收。'},
  {id:'pay', q:'頂讓金可以分期，或保留一筆尾款到點交完成後再付', bad:'no',
    why:'一次付清最沒保障。常見做法是簽約付訂金、點交付大部分、營業一段時間沒問題再付尾款。'}
];
function flagSummary(ans){
  var red = [], unk = [], ok = [];
  FLAGS.forEach(function(f){ var a = ans && ans[f.id]; if(a === f.bad) red.push(f); else if(!a) unk.push(f); else ok.push(f); });
  var keyRed = red.filter(function(f){ return f.key; }).length;
  return {red:red, unk:unk, ok:ok, keyRed:keyRed, light:keyRed ? 'bad' : red.length || unk.length > 6 ? 'warn' : 'ok'};
}

/* 虛構範例（店名、數字全部虛構） */
function it(n, cat, buy, age, cond, use, rm){ return {n:n, cat:cat, buy:buy, age:age, cond:cond || 'ok', use:use || 'yes', rm:rm == null ? '' : rm}; }
var PRESETS = [
  {id:'bf', n:'🍳 巷口早餐店（開價 60 萬）', x:{
    shop:{name:'晨光早餐（虛構）', type:'food', district:'', ping:18, ask:60, reason:'move'},
    items:[it('四門冰箱', 'fridge', 6, 3, 'good'), it('平台冷凍櫃', 'fridge', 3, 6, 'ok'), it('煎台與爐具', 'kitchen', 8, 4, 'ok'), it('飲料封口機', 'kitchen', 2, 2, 'good'),
      it('POS 收銀機', 'pos', 2.5, 5, 'ok'), it('桌椅 8 組', 'furn', 4, 4, 'ok'), it('冷氣 2 台', 'aircon', 7, 5, 'ok'), it('招牌燈箱', 'sign', 3, 4, 'poor'), it('裝潢與水電', 'deco', 25, 4, 'ok')],
    lease:{left:30, rent:3.5, market:4.2, deposit:7, landlord:'keep', up:10, renew:true},
    rev:{claim:45, proofs:{pos:true, bank:true}, cust:220, ticket:75, days:28, cogs:'', staff:8, other:2.5},
    plus:{fix:4, wc:15}, diy:{deco:'', ramp:6}, flags:{landlord:'yes', debt:'yes', eqown:'yes', reg:'yes', zoning:'yes'}}},
  {id:'tea', n:'🧋 手搖飲料店（開價 120 萬）', x:{
    shop:{name:'青葉茶飲（虛構）', type:'food', district:'', ping:10, ask:120, reason:'other'},
    items:[it('冷藏工作台', 'fridge', 9, 2, 'good'), it('製冰機', 'kitchen', 12, 2, 'good'), it('果糖機、封口機、茶桶', 'coffee', 6, 2, 'good'),
      it('POS 收銀機', 'pos', 3, 2, 'good'), it('招牌燈箱', 'sign', 5, 2, 'good'), it('裝潢（舊品牌風格）', 'deco', 30, 2, 'good', 'no', 6)],
    lease:{left:14, rent:6, market:6, deposit:12, landlord:'up', up:15, renew:false},
    rev:{claim:80, proofs:{pos:true, platform:true}, cust:300, ticket:65, days:30, cogs:30, staff:14, other:4},
    plus:{fix:3, wc:20}, diy:{deco:15, ramp:6}, flags:{eqown:'no'}}},
  {id:'hair', n:'💇 社區美髮店（開價 35 萬）', x:{
    shop:{name:'剪剪髮藝（虛構）', type:'beauty', district:'', ping:20, ask:35, reason:'move'},
    items:[it('美髮椅 4 張', 'beauty', 8, 7, 'ok'), it('洗頭床 2 張', 'beauty', 4, 7, 'ok'), it('烘罩、儀器', 'beauty', 3, 5, 'poor'),
      it('鏡台櫃架', 'furn', 5, 7, 'ok'), it('冷氣', 'aircon', 6, 7, 'ok'), it('裝潢', 'deco', 20, 7, 'ok')],
    lease:{left:36, rent:2.8, market:3.5, deposit:5.6, landlord:'renew', up:10, renew:true},
    rev:{claim:22, proofs:{tax401:true, pos:true}, cust:'', ticket:'', days:26, cogs:'', staff:4, other:1.5},
    plus:{fix:6, wc:10}, diy:{deco:'', ramp:8}, flags:{landlord:'yes', reason:'yes', debt:'yes', eqown:'yes', reg:'yes', zoning:'yes', noncomp:'yes', list:'yes', pay:'yes'}}},
  {id:'snack', n:'🍢 夜市小吃攤（開價 25 萬）', x:{
    shop:{name:'阿福炸物（虛構）', type:'stall', district:'', ping:3, ask:25, reason:'loss'},
    items:[it('油炸機', 'kitchen', 4, 5, 'ok'), it('冷凍櫃', 'fridge', 2.5, 6, 'poor'), it('攤車', 'other', 6, 5, 'ok')],
    lease:{left:10, rent:1.5, market:'', deposit:3, landlord:'unk', up:10, renew:false},
    rev:{claim:15, proofs:{oral:true}, cust:90, ticket:110, days:24, cogs:45, staff:0, other:1},
    plus:{fix:2, wc:5}, diy:{deco:0, ramp:4}, flags:{}}}
];

/* 帶到開店前置清單：格式照 shop-site-selector 的 checklistUrl() */
function checklistCtx(r){
  var p = r.p, t = p.shop.type;
  var ctx = {name:(p.shop.name || '').slice(0, 30), type:t, org:'sole', sales:Math.round(r.rv.used * 10000),
    staff:t === 'food' || t === 'retail' || t === 'beauty' ? '1-4' : '0', place:t === 'stall' ? 'spot' : 'rent',
    reno:p.plus.fix >= 10 || r.eq.rm > 0, sign:true, music:t === 'food' || t === 'retail' || t === 'beauty', member:false, delivery:false, food:false};
  if(r.ls.rentAfter > 0) ctx.rent = {m:Math.round(r.ls.rentAfter * 10000), src:'site', d:'', nm:(p.shop.name || '').slice(0, 30)};
  return ctx;
}
/* 從開店選址評估帶進來：{from:'site', name, type, district, rent(萬), ping, revenue(萬), mk(萬)} */
function fromSite(o){
  if(!o || typeof o !== 'object') return null;
  var b = JSON.parse(JSON.stringify(BASE));
  b.shop.name = String(o.name || '').slice(0, 40);
  b.shop.type = TYPES[o.type] ? o.type : 'food';
  b.shop.district = String(o.district || '').slice(0, 20);
  if(num(o.ping) > 0) b.shop.ping = num(o.ping);
  if(num(o.rent) > 0) b.lease.rent = num(o.rent);
  if(num(o.mk) > 0) b.lease.market = r1(num(o.mk));
  if(num(o.revenue) > 0) b.rev.claim = r1(num(o.revenue));
  return normalize(b);
}

function money(v){ return isFinite(v) ? (v < 0 ? '−' : '') + 'NT$ ' + Math.round(Math.abs(v)).toLocaleString('en-US') : '—'; }
function wan(v){ if(!isFinite(v)) return '—'; var a = Math.abs(v); return (v < 0 ? '−' : '') + (a >= 100 ? Math.round(a).toLocaleString('en-US') : a.toFixed(1).replace(/\.0$/, '')) + ' 萬'; }
function ym(m){ if(m == null) return '回不了本'; var y = Math.floor(m / 12), r = m % 12; return [y ? y + ' 年' : '', r || !y ? r + ' 個月' : ''].filter(Boolean).join(' '); }

var API = {TYPES:TYPES, CATS:CATS, COND:COND, PROOFS:PROOFS, LANDLORD:LANDLORD, REASONS:REASONS, CFG:CFG, BASE:BASE, FLAGS:FLAGS, PRESETS:PRESETS, VERDICT:VERDICT,
  normalize:normalize, calc:calc, itemValue:itemValue, equipment:equipment, lease:lease, revenue:revenue, credibility:credibility, credLevel:credLevel,
  flagSummary:flagSummary, checklistCtx:checklistCtx, fromSite:fromSite, cfgOf:cfgOf, itemId:itemId, money:money, wan:wan, ym:ym, r1:r1};
if(typeof module !== 'undefined' && module.exports) module.exports = API; else root.STE = API;
})(this);
