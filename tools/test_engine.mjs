// node tools/test_engine.mjs
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const M = require('../data.js');
let n = 0, bad = 0;
const near = (a, b, e = 1e-6) => a === b || Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
function eq(name, got, want){ n++; const ok = typeof want === 'number' ? near(got, want) : JSON.stringify(got) === JSON.stringify(want); if(!ok){ bad++; console.log('✗', name, '\n  得到', got, '\n  應為', want); } }
function ok(name, cond, extra){ n++; if(!cond){ bad++; console.log('✗', name, extra === undefined ? '' : extra); } }
const C = M.cfgOf({});
const item = o => M.normalize({items:[o]}).items[0];

// ── ① 設備殘值（手算） ──
// 冰箱 6 萬、用 3 年（堪用 8 年）、狀況好：剩 62.5% → 帳面 3.75 → ×1 ×二手 70% = 2.625
eq('冰箱殘值', M.itemValue(item({cat:'fridge', buy:6, age:3, cond:'good'}), C).v, 2.625);
// 爐具 8 萬、用 10 年（堪用 6 年）超齡：最低殘值 10% → 0.8 → ×普通 0.8 ×0.7 = 0.448
const old = M.itemValue(item({cat:'kitchen', buy:8, age:10, cond:'ok'}), C);
eq('超齡設備用最低殘值', old.v, .448); ok('超齡標記', old.old);
// 裝潢 25 萬、4 年（5 年）、普通、會沿用：25×0.2×0.8 = 4（不打二手折、無最低殘值）
eq('沿用的裝潢', M.itemValue(item({cat:'deco', buy:25, age:4, cond:'ok'}), C).v, 4);
// 不沿用的裝潢：有填拆除費用填的、沒填用購入價 15%
eq('不用的裝潢（填拆除 6 萬）', M.itemValue(item({cat:'deco', buy:30, age:2, use:'no', rm:6}), C).v, -6);
eq('不用的裝潢（預設 15%）', M.itemValue(item({cat:'deco', buy:30, age:2, use:'no'}), C).v, -4.5);
eq('不用的設備算 0', M.itemValue(item({cat:'pos', buy:3, age:1, use:'no'}), C).v, 0);
// 合計：可賣設備 ±15%、裝潢低標 7 成、拆除費照扣
const e = M.equipment(M.normalize({items:[{cat:'fridge', buy:6, age:3, cond:'good'}, {cat:'deco', buy:25, age:4, cond:'ok'}, {cat:'deco', buy:10, age:1, use:'no', rm:2}]}), C);
eq('設備中值', e.mid, 2.625 + 4 - 2);
eq('設備低值', e.lo, 2.625 * .85 + 4 * .7 - 2);
eq('設備高值', e.hi, 2.625 * 1.15 + 4 - 2);
eq('買新設備（只算會用的非裝潢）', e.newEq, 6);
eq('拆除費', e.rm, 2);

// ── ② 租約 ──
// 承接原約，月租 3.5、行情 4.2、剩 30 月：差 0.7×30 = 21 → 算一半 10.5
let l = M.lease(M.normalize({lease:{left:30, rent:3.5, market:4.2, landlord:'keep'}}), C);
eq('租約中值', l.mid, 10.5); eq('租約低值', l.lo, 5.25); eq('租約高值', l.hi, 15.75);
// 剩 60 月，最多只算 36 月
eq('租約上限 36 月', M.lease(M.normalize({lease:{left:60, rent:3, market:4, landlord:'keep'}}), C).mid, 1 * 36 * .5);
l = M.lease(M.normalize({lease:{left:30, rent:6, market:8, landlord:'up', up:15}}), C);
eq('漲租後月租', l.rentAfter, 6.9); eq('漲租→租約價值 0', l.mid, 0);
eq('房東沒表態→0', M.lease(M.normalize({lease:{left:30, rent:3, market:5, landlord:'unk'}}), C).mid, 0);
eq('沒填行情→0', M.lease(M.normalize({lease:{left:30, rent:3, market:'', landlord:'keep'}}), C).mid, 0);

// ── ③ 營收可信度 ──
eq('只有口頭', M.credibility({oral:true}), .3);
eq('什麼都沒勾', M.credibility({}), .3);
eq('POS＋銀行互相印證', M.credibility({pos:true, bank:true}), .8);
eq('401＋POS 上限 .95', M.credibility({tax401:true, pos:true}), .95);
eq('外送平台＋口頭不加分', M.credibility({platform:true, oral:true}), .5);
eq('等級', [M.credLevel(.95), M.credLevel(.8), M.credLevel(.5)], ['hi', 'mid', 'lo']);

// ── 早餐店範例整份手算 ──
const bf = M.calc(M.PRESETS[0].x);
// 營收：宣稱 45，POS＋銀行 = .8 → 中 → ×.85 = 38.25；自己數 220×75×28 = 46.2 萬，比 38.25 高不採用
eq('早餐店採用營收', bf.rv.used, 38.25);
eq('早餐店自己數的營收', bf.rv.countRev, 46.2);
// 淨利 = 38.25×(1−35%) − 3.5 − 8 − 2.5 = 10.8625；可續約 → 3 個月 = 32.5875
eq('早餐店月淨利', bf.rv.net, 10.8625);
eq('早餐店客源價值', bf.rv.mid, 10.8625 * 3);
ok('早餐店三塊相加', near(bf.mid, bf.eq.mid + bf.ls.mid + bf.rv.mid));
ok('低 ≤ 中 ≤ 高', bf.lo <= bf.mid && bf.mid <= bf.hi);
// 回本：(60 + 4) / 10.8625 → 6 個月
eq('早餐店回本月數', bf.pay, Math.ceil(64 / 10.8625));
eq('準備現金 = 頂讓金＋整修＋押金＋週轉', bf.cash, 60 + 4 + 7 + 15);

// 自己數的來客比宣稱少 → 用自己數的
const cnt = M.calc({rev:{claim:50, proofs:{tax401:true}, cust:100, ticket:100, days:25}});
eq('來客推算較低時採用', cnt.rv.used, 25); eq('差距 %', cnt.rv.gap, -50);
ok('理由提到來客', cnt.reasons.some(s => s.indexOf('自己數') >= 0));

// 租期太短：不可續約、剩 6 個月 → 客源最多算 1 個月
const sh = M.calc({lease:{left:6, renew:false, rent:1}, rev:{claim:50, proofs:{tax401:true, pos:true}, staff:0, other:0, cogs:50}});
eq('租期短壓低客源月數', sh.rv.cap, 1);

// ── 燈號 ──
const vd = ask => M.calc(Object.assign({}, M.PRESETS[0].x, {shop:Object.assign({}, M.PRESETS[0].x.shop, {ask})}));
const base = vd(0);
eq('開價 0 → 划算', base.vd, 'good');
eq('開價在區間內 → 合理', vd((base.lo + base.hi) / 2).vd, 'mid');
eq('開價高於上緣 → 偏高', vd(base.hi + 1).vd, 'bad');
ok('議價目標不高於開價', vd(1).target <= 1);
// 虧錢的店：回本算不出來、亮紅燈
const loss = M.calc({rev:{claim:5, proofs:{oral:true}, staff:5, other:2}, lease:{rent:3}});
eq('虧錢回不了本', loss.pay, null); eq('虧錢紅燈', loss.payLight, 'bad'); eq('虧錢客源 0', loss.rv.mid, 0);
// 回本超過剩餘租期
const longp = M.calc({shop:{ask:200}, lease:{left:12, renew:false, rent:1}, rev:{claim:20, proofs:{tax401:true}, staff:0, other:0, cogs:50}, plus:{fix:0}});
eq('回本 > 租期 → 紅燈', longp.payLight, 'bad');

// ── 紅旗 ──
let f = M.flagSummary({landlord:'no'});
eq('房東不同意 → 紅', f.light, 'bad'); eq('關鍵紅旗數', f.keyRed, 1);
f = M.flagSummary(Object.fromEntries(M.FLAGS.map(x => [x.id, 'yes'])));
eq('全部確認 → 綠', f.light, 'ok');
eq('一般紅旗 → 黃', M.flagSummary(Object.assign(Object.fromEntries(M.FLAGS.map(x => [x.id, 'yes'])), {member:'no'})).light, 'warn');

// ── 串接 ──
const s = M.fromSite({name:'測試店', type:'beauty', ping:20, rent:3.2, mk:3.8, revenue:28});
eq('選址帶入：店型', s.shop.type, 'beauty'); eq('選址帶入：月租', s.lease.rent, 3.2); eq('選址帶入：行情', s.lease.market, 3.8); eq('選址帶入：營收', s.rev.claim, 28);
eq('選址帶入：亂傳', M.fromSite('x'), null);
const ctx = M.checklistCtx(bf);
eq('帶到清單：店型', ctx.type, 'food'); eq('帶到清單：月租（元）', ctx.rent.m, 35000); eq('帶到清單：營業額（元）', ctx.sales, 382500);

// ── 正規化 ──
const p = M.normalize({shop:{ask:-5, type:'xx'}, lease:{landlord:'zz', left:'abc'}, rev:{days:99}, flags:{landlord:'maybe'}});
eq('負開價變 0', p.shop.ask, 0); eq('亂店型', p.shop.type, 'food'); eq('亂房東', p.lease.landlord, 'unk'); eq('天數上限', p.rev.days, 31); eq('亂紅旗答案丟掉', p.flags, {});
eq('範例數量', M.PRESETS.length, 4);
M.PRESETS.forEach(ps => { const r = M.calc(ps.x); ok('範例 ' + ps.id + ' 算得出來', isFinite(r.mid) && isFinite(r.lo) && isFinite(r.hi)); });

// ── 亂數：不出現 NaN、低 ≤ 中 ≤ 高、不為負 ──
const R = (a) => Math.random() * a, pick = o => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; };
for(let i = 0; i < 2000; i++){
  const x = {shop:{type:pick(M.TYPES), ask:R(300)},
    items:Array.from({length:Math.floor(R(8))}, () => ({cat:pick(M.CATS), buy:R(40), age:R(15), cond:pick(M.COND), use:Math.random() < .3 ? 'no' : 'yes', rm:Math.random() < .5 ? '' : R(5)})),
    lease:{left:R(80), rent:R(10), market:Math.random() < .3 ? '' : R(12), deposit:R(20), landlord:pick(M.LANDLORD), up:R(40), renew:Math.random() < .5},
    rev:{claim:R(150), proofs:Object.fromEntries(Object.keys(M.PROOFS).filter(() => Math.random() < .3).map(k => [k, true])), cust:Math.random() < .5 ? '' : R(400), ticket:R(500), days:R(31), cogs:Math.random() < .5 ? '' : R(80), staff:R(20), other:R(5)},
    plus:{fix:R(20), wc:R(30)}, diy:{ramp:R(12)}};
  const y = M.calc(x);
  ok('亂數 #' + i + ' 數值有限', [y.lo, y.mid, y.hi, y.cash, y.diy.total, y.rv.net].every(isFinite), JSON.stringify(x));
  ok('亂數 #' + i + ' 低≤中≤高', y.lo <= y.mid + 1e-9 && y.mid <= y.hi + 1e-9 && y.lo >= 0, [y.lo, y.mid, y.hi]);
}

console.log((bad ? '✗ ' : '✓ ') + (n - bad) + '/' + n + ' 通過');
process.exit(bad ? 1 : 0);
