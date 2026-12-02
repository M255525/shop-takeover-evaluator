# 端對端測試：python tools/e2e_ste.py [截圖資料夾]
# 自己在 port 8938 起靜態伺服器（不佔用正式預覽的 8928）
# 範本產生的部分只驗標準配備；這個工具自己的功能測試加在「主功能」那段。
import sys, io, os, json, subprocess, time, urllib.request
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', line_buffering=True)
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SHOTS = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'tools', '_shots')
os.makedirs(SHOTS, exist_ok=True)
PORT = 8938
BASE = 'http://127.0.0.1:%d/' % PORT
fails = []
def ok(name, cond, extra=''):
    print(('✓ ' if cond else '✗ ') + name + (('  ' + str(extra)) if extra and not cond else ''))
    if not cond: fails.append(name)

srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1', '--directory', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
for _ in range(40):
    try: urllib.request.urlopen(BASE, timeout=1); break
    except Exception: time.sleep(.25)
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 1280, 'height': 900})
        # 擋掉訪客計數器，測試不灌「工具使用分析」的數字
        ctx.route('**/visitor-badge.laobi.icu/**', lambda r: r.abort())
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(BASE); pg.wait_for_timeout(700)

        # ---------- 標準配備 ----------
        ok('首次造訪跳出警語', pg.locator('#modal.show').count() == 1 and '使用警語' in pg.inner_text('#modalBox'))
        pg.click('#modalBox [data-act=close]')
        ok('重新整理不再跳警語', (pg.reload(), pg.wait_for_timeout(500), pg.locator('#modal.show').count() == 0)[2])
        ok('沒有 JS 錯誤', not errs, errs)
        ok('頁面上看得到警語入口', pg.locator('.warn-line [data-act=warn]').count() == 1)
        ok('頁尾有創作者、手冊、計數器', '創作者' in pg.inner_text('.foot') and pg.locator('.foot a[href="manual.html"]').count() == 1 and pg.locator('.foot img[src*="page_id=m255525.shoptakeoverevaluator"]').count() == 1)
        ok('跑馬燈存在且沒有關閉鈕', pg.locator('#marqueeBar #marqueeTrack').count() == 1 and pg.locator('#marqueeBar button').count() == 0)
        css = pg.evaluate("Array.from(document.styleSheets).map(s=>{try{return Array.from(s.cssRules).map(r=>r.cssText).join('\\n')}catch(e){return ''}}).join('\\n')")
        ok('跑馬燈滑鼠移入暫停', 'paused' in css and '#marqueeBar:hover' in css)
        ok('[hidden] 有 !important', '[hidden] { display: none !important; }' in css)

        pg.click('[data-act=settings]')
        ok('⚙ 常用設定是收合式', pg.locator('#modalBox details.set-sec').count() >= 3 and pg.locator('#modalBox details.set-sec[open]').count() == 0)
        ok('設定裡沒有跑馬燈開關', '跑馬燈' not in pg.inner_text('#modalBox'))
        pg.click('#modalBox details[data-sec=about] > summary')
        about = pg.inner_text('#modalBox details[data-sec=about]')
        ok('關於本工具集中五項入口', all(k in about for k in ('創作者', '操作手冊', '使用警語', '加入主畫面', '訪客數')), about)
        pg.click('[data-act=close]'); pg.click('[data-act=settings]')
        ok('記住展開狀態', pg.locator('#modalBox details[data-sec=about][open]').count() == 1)
        pg.click('#modalBox details[data-sec=view] > summary'); pg.click('[data-fontsize=xl]')
        ok('大字', pg.evaluate("document.documentElement.dataset.fsize") == 'xl')
        pg.click('[data-fontsize=m]'); pg.click('[data-act=close]')

        # ---------- 主功能 ----------
        ok('預設載入早餐店範例', pg.locator('.eqt tbody tr[data-row]').count() == 9)
        ok('上方摘要列顯示開價與區間', '60 萬' in pg.inner_text('#strip') and '合理區間' in pg.inner_text('#strip'))
        pg.click('[data-tab=shop]')
        a = pg.locator('[data-f="shop.ask"]'); a.fill(''); a.type('200')
        ok('輸入時焦點還在', pg.evaluate("document.activeElement.dataset.f") == 'shop.ask')
        ok('開價 200 萬 → 偏高', '偏高' in pg.inner_text('#strip'), pg.inner_text('#strip'))
        a.fill('1')
        ok('開價 1 萬 → 划算', '划算' in pg.inner_text('#strip'), pg.inner_text('#strip'))
        a.fill(''); pg.press('[data-f="shop.ask"]', 'Tab')
        a.fill('60')
        # 設備：加一項、改數字即時更新、刪除後 Ctrl+Z 復原
        pg.click('[data-tab=eq]')
        pg.click('[data-act=addItem]')
        ok('加一項後焦點在品名', pg.evaluate("document.activeElement.dataset.k") == 'n')
        pg.keyboard.type('測試冰箱')
        rid = pg.evaluate("document.activeElement.dataset.i")
        pg.select_option('[data-i="%s"][data-k=cat]' % rid, 'fridge')
        pg.fill('[data-i="%s"][data-k=buy]' % rid, '6'); pg.fill('[data-i="%s"][data-k=age]' % rid, '3')
        pg.select_option('[data-i="%s"][data-k=cond]' % rid, 'good')
        ok('單項殘值手算 2.6 萬（6×62.5%×70%）', pg.inner_text('[data-v="%s"]' % rid) == '2.6 萬', pg.inner_text('[data-v="%s"]' % rid))
        pg.select_option('[data-i="%s"][data-k=use]' % rid, 'no')
        ok('不用的設備算 0', pg.inner_text('[data-v="%s"]' % rid) == '0 萬')
        n0 = pg.locator('.eqt tbody tr[data-row]').count()
        pg.click('[data-act=delItem][data-id="%s"]' % rid)
        ok('刪除一項', pg.locator('.eqt tbody tr[data-row]').count() == n0 - 1)
        pg.click('#panel-eq h3'); pg.keyboard.press('Control+z')
        ok('Ctrl+Z 復原', pg.locator('.eqt tbody tr[data-row]').count() == n0)
        pg.click('[data-act=delItem][data-id="%s"]' % rid)
        # 租約：房東要漲租 → 租約價值 0
        pg.click('[data-tab=lease]')
        ok('承接原租約有價值', '5.3 萬～15.8 萬' in pg.inner_text('#leaseTally'), pg.inner_text('#leaseTally'))
        pg.select_option('[data-f="lease.landlord"]', 'up')
        ok('漲租後租約價值 0', '0 萬～0 萬' in pg.inner_text('#leaseTally'), pg.inner_text('#leaseTally'))
        pg.select_option('[data-f="lease.landlord"]', 'keep')
        # 營收：勾 401 → 可信度上升
        pg.click('[data-tab=rev]')
        before = pg.inner_text('#revTally')
        ok('POS＋銀行 → 可信度 80%', '80%' in before, before)
        pg.check('[data-f="rev.proofs.tax401"]')
        ok('再勾 401 → 可信度 95%', '95%' in pg.inner_text('#revTally'), pg.inner_text('#revTally'))
        pg.uncheck('[data-f="rev.proofs.tax401"]')
        # 結果頁
        pg.click('[data-tab=result]')
        res = pg.inner_text('#panel-result')
        ok('結果頁有三塊與合計', all(k in res for k in ('設備與裝潢殘值', '剩餘租約', '原店客源', '合計', '建議議價目標')))
        ok('結果頁有核章', pg.locator('#panel-result .stamp').count() == 1)
        ok('結果頁有回本與自己開對照', '回本期 vs 剩餘租期' in res and '找空店自己開' in res)
        ok('結果數字和引擎一致', pg.evaluate("STE.wan(_tool.calc().mid)") in res)
        # 帶到開店前置清單：解碼比對
        cu = pg.evaluate("_tool.checklistUrl()")
        import base64
        raw = cu.split('#s=')[1]; raw += '=' * (-len(raw) % 4)
        cj = json.loads(base64.urlsafe_b64decode(raw).decode('utf-8'))
        ok('帶到開店清單的格式', cu.startswith('https://m255525.github.io/shop-opening-checklist/#s=') and cj['type'] == 'food' and cj['rent']['m'] == 35000 and cj['org'] == 'sole', cj)
        # 紅旗
        pg.click('[data-tab=flags]')
        pg.click('[data-act=flag][data-id=landlord][data-v=no]')
        ok('房東不同意 → 紅旗', '有關鍵紅旗' in pg.inner_text('#panel-flags'))
        pg.click('[data-act=flag][data-id=landlord][data-v=yes]')
        ok('改回「是」→ 不是紅', '有關鍵紅旗' not in pg.inner_text('#panel-flags'))
        # 範例切換
        pg.click('[data-tab=shop]'); pg.click('[data-act=preset][data-id=tea]')
        ok('載入手搖飲範例', pg.input_value('[data-f="shop.ask"]') == '120' and '偏高' in pg.inner_text('#strip'), pg.inner_text('#strip'))
        pg.reload(); pg.wait_for_timeout(400)
        ok('重新整理後資料還在', pg.input_value('[data-f="shop.ask"]') == '120')
        # 分享連結 → 新分頁打開
        su = pg.evaluate("_tool.shareUrl()")
        sp = ctx.new_page(); sp.goto(su); sp.wait_for_timeout(500)
        ok('分享連結開啟（已有資料時先問）', sp.locator('#modal.show').count() == 1 and '套用' in sp.inner_text('#modalBox'))
        sp.click('[data-act=usePending]')
        ok('套用分享連結', sp.input_value('[data-f="shop.ask"]') == '120')
        sp.close()
        # 從選址評估帶入（全新瀏覽器）
        c2 = b.new_context(); c2.route('**/visitor-badge.laobi.icu/**', lambda r: r.abort())
        p2 = c2.new_page()
        site = base64.urlsafe_b64encode(json.dumps({'from':'site', 'name':'選址測試店', 'type':'beauty', 'ping':20, 'rent':3.2, 'mk':3.8, 'revenue':28}, ensure_ascii=False).encode('utf-8')).decode().rstrip('=')
        p2.goto(BASE + '#s=' + site); p2.wait_for_timeout(600)
        if p2.locator('#modal.show').count(): p2.click('#modalBox [data-act=close]')
        ok('選址帶入：店名與店型', p2.input_value('[data-f="shop.name"]') == '選址測試店' and p2.input_value('[data-f="shop.type"]') == 'beauty')
        p2.click('[data-tab=lease]')
        ok('選址帶入：月租與行情', p2.input_value('[data-f="lease.rent"]') == '3.2' and p2.input_value('[data-f="lease.market"]') == '3.8')
        c2.close()
        # CSV
        pg.click('[data-tab=result]')
        with pg.expect_download() as dl: pg.click('#panel-result [data-act=csv]')
        cp = os.path.join(SHOTS, 'list.csv'); dl.value.save_as(cp)
        ok('點交清單 CSV', '估殘值' in open(cp, encoding='utf-8-sig').read())

        # 備份還原
        pg.click('[data-act=settings]')
        if pg.locator('#modalBox details[data-sec=data][open]').count() == 0: pg.click('#modalBox details[data-sec=data] > summary')
        with pg.expect_download() as dl: pg.click('[data-act=backup]')
        path = os.path.join(SHOTS, 'backup.json'); dl.value.save_as(path)
        j = json.load(open(path, encoding='utf-8'))
        ok('備份檔格式', j.get('app') == 'shop-takeover-evaluator' and j['state']['shop']['ask'] == 120)
        pg.click('[data-act=wipe]'); pg.click('[data-act=wipeYes]')
        ok('清除後回到預設', pg.input_value('[data-f="shop.ask"]') == '60')
        pg.click('[data-act=settings]')
        if pg.locator('#modalBox details[data-sec=data][open]').count() == 0: pg.click('#modalBox details[data-sec=data] > summary')
        pg.set_input_files('#restoreFile', path); pg.wait_for_timeout(300)
        ok('從備份還原', pg.input_value('[data-f="shop.ask"]') == '120')
        # ⚙ 係數
        pg.click('[data-act=settings]')
        if pg.locator('#modalBox details[data-sec=cfg][open]').count() == 0: pg.click('#modalBox details[data-sec=cfg] > summary')
        m1 = pg.evaluate("_tool.calc().eq.mid")
        pg.fill('[data-cfg=used]', '35')
        ok('二手行情係數生效', pg.evaluate("_tool.calc().eq.mid") < m1)
        pg.click('[data-act=cfgReset]'); pg.click('#modalBox [data-act=close]')

        # ---------- AI（不連外，只測設定與複製提示詞） ----------
        ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=BASE.rstrip('/'))
        pg.click('[data-tab=result]')
        pg.click('[data-act=ai][data-id=nego]')
        ok('沒金鑰時提示去設定', '還沒有設定 AI 金鑰' in pg.inner_text('#aiOut'))
        for k in ('nego', 'ask', 'deal'):
            pg.click('[data-act=aiCopy][data-id=%s]' % k); pg.wait_for_timeout(200)
            t = pg.evaluate('navigator.clipboard.readText()')
            ok('複製提示詞 ' + k, '不要更改' in t and '合理區間' in t and '不要冒用' in t)
        pg.click('[data-act=settings]')
        if pg.locator('#modalBox details[data-sec=ai][open]').count() == 0: pg.click('#modalBox details[data-sec=ai] > summary')
        ok('AI 設定有 7 家', pg.locator('#aiProv option').count() == 7)
        pg.fill('#aiKey', 'sample-value-123')
        ok('金鑰只存本機', 'sample-value-123' in (pg.evaluate("localStorage.getItem('ste.ai')") or ''))
        pg.select_option('#aiProv', 'custom'); pg.wait_for_timeout(200)
        ok('切到自訂端點會出現網址欄', pg.locator('#aiBase').count() == 1)
        pg.click('[data-ai-clear]'); pg.click('#modalBox [data-act=close]')
        ok('Gemini 舊模型自動換新', pg.evaluate("TOOL_AI.geminiModelFix('gemini-2.0-flash')") != 'gemini-2.0-flash')

        # ---------- PWA、手冊、列印 ----------
        pg.wait_for_timeout(800)
        ok('service worker 已註冊', pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>!!r)"))
        mf = json.loads(urllib.request.urlopen(BASE + 'manifest.json').read().decode('utf-8'))
        ok('manifest 圖示', len(mf.get('icons', [])) == 3 and all(os.path.exists(os.path.join(ROOT, i['src'])) for i in mf['icons']))
        sw = open(os.path.join(ROOT, 'service-worker.js'), encoding='utf-8').read()
        ok('SW 只刪自己前綴的快取', "k.indexOf(CACHE_NAME.replace(" in sw)
        pg.emulate_media(media='print')
        ok('列印有浮水印', pg.evaluate("getComputedStyle(document.getElementById('pdfWatermark')).display") == 'flex')
        pg.emulate_media(media='screen')
        mp = ctx.new_page(); mp.goto(BASE + 'manual.html')
        ok('手冊有完整版創作者資料', mp.locator('#creator .mk-creator').count() == 1 and len(mp.inner_text('#creator')) > 400)
        ok('手冊有手冊計數器', mp.locator('img[src*="m255525.shoptakeoverevaluator.manual"]').count() == 1)
        mp.close()

        # ---------- 手機寬度 ----------
        pg.set_viewport_size({'width': 390, 'height': 800}); pg.wait_for_timeout(200)
        ok('390px 不橫向捲動', pg.evaluate("document.documentElement.scrollWidth <= 391"))
        pg.screenshot(path=os.path.join(SHOTS, 'mobile.png'), full_page=True)
        pg.set_viewport_size({'width': 1280, 'height': 900}); pg.screenshot(path=os.path.join(SHOTS, 'desktop.png'), full_page=True)
        ok('全程沒有 JS 錯誤', not errs, errs)
        b.close()
finally:
    srv.terminate()

print('\n' + ('全部通過' if not fails else '失敗 %d 項：%s' % (len(fails), '、'.join(fails))))
sys.exit(1 if fails else 0)
