# shop-takeover-evaluator — 店面頂讓評估

別人開價的頂讓金值不值得？拆成設備殘值、剩餘租約、原店真實營收三塊估合理價，對照開價給議價目標與回本期（2026-12-02 由 tool-scaffold 建立骨架）

- 純靜態：`index.html`（CSS）＋`data.js`（計算引擎 `window.STE`，node 可 require）＋`app.js`（畫面）＋`watermark.js`（`TOOL_WATERMARK` 馬克老師浮水印，列印用）＋`manual.html`＋PWA。
- 本機預覽 port **8928**（`.claude/launch.json` 的 `shop-takeover-evaluator`）。visitor-badge `m255525.shoptakeoverevaluator`（手冊 `.manual`）。
- **2026-12-02 已上線** <https://m255525.github.io/shop-takeover-evaluator/>（`publish.mjs`：建 repo＋push → 開 Pages → 補 master 部署規則 → workflow_dispatch）。程式牆 `REPO_META`、github-dashboard、AI 工具導航已登記。改版後升 `service-worker.js` 的 `CACHE_NAME` 再 push。

## 規則（`data.js`，金額單位萬元）
- 頂讓金＝① 設備裝潢 ＋ ② 租約 ＋ ③ 客源，各算低／中／高；合計負數以 0 計。開價 ≤ 低＝good（划算）、≤ 高＝mid（可議）、> 高＝bad（偏高）；議價目標＝中值（不高於開價，取 0.5 萬）。
- ① `itemValue`：剩餘比例＝1−年數／`CATS[].life`（自訂堪用年數）；一般設備 max(剩餘, floor 10%)×購入價×狀況（好 1／普通 .8／差 .5）×二手 70%；不用＝0。裝潢（`deco`）沿用＝購入價×剩餘×狀況（無最低、不打二手）；不用＝−拆除費（空白＝購入價 15%）。合計：可賣設備 ×.85／1／1.15，裝潢低標 ×.7，拆除照扣。
- ② `lease`：房東 `keep`／`renew` 且行情 > 接手月租才有值：(行情−月租)×min(剩餘月, 36)×50%，低／高 ×.5／×1.5。`up` 漲租、`unk` 沒表態＝0。
- ③ `revenue`：可信度＝勾選證據最高權重（401 .9、現場數 .8、銀行 .7、POS .6、外送平台 .5、口頭 .3），≥ .6 的證據兩種以上 +.1（上限 .95）；高 ≥.85 不打折、中 ≥.6 ×.85、低 ×.7。有填來客×客單價×天數，比打折後少就用它。月淨利＝營收×(1−原料%)−接手月租−人事−雜支；客源＝max(0,淨利)×月數（高 6／中 3／低 1），不可續約時月數 ≤ 剩餘月／6。
- 回本＝(頂讓金＋整修)／月淨利（押金、週轉金拿得回來不算）；> 剩餘租期紅、> 70% 黃（可續約改看 36 個月）。自己開＝會用設備購入價＋裝潢＋淨利×養客月×.5。
- `CFG` 係數都可在 ⚙「估價係數」改，存在 `state.cfg`。**都是自訂經驗值**；稅法只引用查證過的：財政部《固定資產耐用年數表》（106-02-03）工具器具（含生財器具）5 年、電子計算機及其周邊設備 3 年（2026-12-02 查）。
- 紅旗 `FLAGS` 13 項（key＝關鍵 4 項）自己整理；法條連結只放民法 §443。
- 範例 `PRESETS` 4 個，店名數字全部虛構。改了 `data.js` 跑 `node tools/test_engine.mjs`。

## 串接
- 上游：開店選址評估店面卡片「➜ 帶到頂讓評估」→ `#s=` base64url JSON `{from:'site', name, type, district, ping, rent(萬), mk(萬，實價每坪×坪數，沒有就區中位數，竹東等筆數不足的區沒有), revenue(萬)}` → `fromSite()`。已有資料時先跳窗問。
- 下游：「➜ 帶到開店前置清單」ctx 格式照選址評估的 `checklistUrl()`（`sales`、`rent.m` 單位元）。
- 自己的分享連結 `#s=` 是整份 state（不含 item id）。

## 架構
- localStorage 前綴 `ste.`：`state`、`tab`、`fold`、`fsize`、`warnSeen`、`marquee`。
- 輸入只呼叫 `refresh()`，不重繪表單（焦點才不會跑掉）；欄位 change 時**只有數值真的被修正才重繪**，否則會吃掉使用者的下一次點擊。
- 備份 JSON `app:'shop-takeover-evaluator'`。測試掛鉤 `window._tool`。
- 畫風：牛皮紙公文夾＋粉黃二聯複寫估價單（藍色複寫字、橫線、左側打孔、紅色圓形核章「划算／可議／偏高」），上方深藍摘要列 sticky。圖示由 `tools/make_icons.py` 產生（估價單＋紅章「頂」）。
- 分頁：shop／eq／lease／rev 有輸入欄位（只 refresh）；result、flags 每次 refresh 整個重畫（AI 輸出會保留）。設備刪除可 Ctrl+Z 復原。

## AI（BYOK）
- 結果頁三個任務 `AI_TASKS`：議價說帖、要問原店主的問題、頂讓合約條款；提示詞只放 `aiFacts()` 規則算好的事實。
- `ai.js`：7 家 `callLLM`＋`geminiModelFix` 複製自 `政府補助認證產生器/shop-opening-checklist/ai.js`（正本改了這裡也要改）。金鑰存 `ste.ai`，只在這台瀏覽器。⚙「🤖 AI 設定」。
- 原則：AI 只做解說與文字，數字與判斷一律由 `data.js` 規則決定；每個 AI 功能都要有「📋 複製提示詞」（沒金鑰也能用）。

## 標準配備
跑馬燈（工作區公告 GAS，滑鼠移入暫停，不可關）、⚙ 常用設定（收合式：資料／顯示／關於本工具）、首訪警語＋頁面入口、`manual.html#creator` 完整版（改 `tools/manual_body.html` 後跑 `python tools/build_manual.py`，創作者區塊從賞鳥地圖範本複製）、PWA、訪客計數器、列印浮水印。

## 測試
- `node tools/test_engine.mjs`：設備／租約／可信度／早餐店整份手算、燈號、回本、紅旗、串接格式＋2000 組亂數（低≤中≤高、不為負）。
- `python tools/e2e_ste.py [截圖資料夾]`（Playwright，自己在 port 8938 起伺服器）：標準配備（警語、跑馬燈、收合設定、關於本工具、大字、備份還原、SW、manifest、手冊創作者、列印浮水印、390px）＋主功能（範例、輸入焦點、單項殘值、刪除復原、租約、可信度、結果與引擎一致、帶出清單解碼、紅旗、分享連結、選址帶入、CSV、係數、AI 複製提示詞）。選址評估那邊的 `tools/e2e_site.py` 也驗了「帶到頂讓評估」。
