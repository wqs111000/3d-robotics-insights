import json
import os
import shutil
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent.parent
shots = root / 'test-artifacts/business'
shots.mkdir(parents=True, exist_ok=True)
pages = ['','business/','business/2026-12-07/','reports/','observations/arxiv-2612-06124/']
results = []
chrome = os.getenv('BUSINESS_CHROME') or shutil.which('google-chrome') or shutil.which('chromium')
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(root / 'dist')))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=chrome, headless=True, args=['--no-sandbox'])
    context = browser.new_context(viewport={'width':1440,'height':1000}, device_scale_factor=1, permissions=['clipboard-read','clipboard-write'])
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    for width in [1440,768,390,320]:
        page.set_viewport_size({'width':width,'height':1000 if width>540 else 844})
        for route in pages:
            response=page.goto(base+route, wait_until='networkidle')
            assert response.status==200, route
            assert page.locator('h1').count()==1, route
            dimensions=page.evaluate('''() => ({width: innerWidth, doc: document.documentElement.scrollWidth, overflowing: [...document.querySelectorAll('body *')].filter(el => el.scrollWidth > el.clientWidth + 5).slice(0, 20).map(el => ({tag: el.tagName, class: String(el.className.baseVal ?? el.className), left: Math.round(el.getBoundingClientRect().left), right: Math.round(el.getBoundingClientRect().right), scroll: el.scrollWidth, client: el.clientWidth, overflow: getComputedStyle(el).overflowX}))})''')
            assert dimensions['doc']<=width+1, (route,width,dimensions)
            assert page.locator('header a[href$="business/"]').count()==1, (route,'missing business nav')
            results.append({'route':route or '/', 'width':width, 'overflow':False})
            if route=='business/' and width in [1440,390]:
                page.screenshot(path=str(shots / f'business-{width}.png'), full_page=True)
            if route=='business/2026-12-07/' and width in [1440,390]:
                page.screenshot(path=str(shots / f'issue-{width}.png'), full_page=False)
    page.set_viewport_size({'width':1440,'height':1000})
    page.goto(base+'business/', wait_until='networkidle')
    for term in ['海柔','sunrise','DHL','工位']:
        page.get_by_role('searchbox').fill(term)
        assert page.locator('[data-business-issue]:visible').count()==1, term
    page.get_by_role('searchbox').fill('no-result-phrase')
    assert page.locator('[data-business-issue]:visible').count()==0
    assert page.locator('#business-no-result').is_visible()
    assert page.locator('#business-count').inner_text()=='0 期'
    page.get_by_role('searchbox').fill('')
    page.get_by_role('combobox').select_option(label='训练数据')
    assert page.locator('[data-business-issue]:visible').count()==1
    page.get_by_role('link',name='阅读本期').click()
    assert page.url.endswith('/business/2026-12-07/')
    with page.expect_download() as download_info:
        page.get_by_role('link',name='下载 Markdown').click()
    download=download_info.value
    assert download.suggested_filename=='issue.md'
    assert '五项商业进展' in Path(download.path()).read_text()
    page.get_by_role('button',name='复制链接').click()
    page.get_by_role('status').filter(has_text='已复制链接').wait_for()
    assert page.evaluate('navigator.clipboard.readText()')==base+'business/2026-12-07/'
    assert page.get_by_role('status').inner_text()=='已复制链接'
    assert not errors, errors
    browser.close()
(shots / 'ui-results.json').write_text(json.dumps({'viewports':results,'interactions':['company search','empty state','topic filter','article navigation','Markdown download','preview copy link'],'page_errors':errors},ensure_ascii=False,indent=2)+'\n')
print(f'PASS {len(results)} viewport/page checks; search, topic filtering, navigation, Markdown download and preview link copy; no JS errors')

server.shutdown()
