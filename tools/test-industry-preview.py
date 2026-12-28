"""Check isolation and preview interactions on a local static server."""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
import sys, os, json

base=sys.argv[1].rstrip('/')+'/'
assert urlsplit(base).hostname in ('localhost','127.0.0.1')
shots=Path(sys.argv[2])
shots.mkdir(exist_ok=True,parents=True)
assert not Path('dist/business').exists()
assert 'data-nav="industry"' not in Path('dist/index.html').read_text()
assert not any(d['kind']=='产业洞察' for d in json.loads(Path('dist/search/index.json').read_text()))
route='business/2026-12-07/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('PORTAL_CHROME'))
    for w,h in [(390,844),(1440,960),(320,720),(768,1024)]:
        errors=[]
        ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=w<700,has_touch=w<700,
            permissions=['clipboard-read','clipboard-write'],reduced_motion='reduce')
        p=ctx.new_page()
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
        p.set_default_timeout(6000)
        def check(path,name=None):
            p.wait_for_url(base+path)
            p.wait_for_load_state('load')
            p.evaluate('document.fonts.ready')
            assert p.evaluate('document.documentElement.scrollWidth')<=w+1,(w,path)
            assert p.locator('.portal-head [data-nav=industry]').is_visible()
            assert not errors,errors
            if name and w in (390,1440):
                p.screenshot(path=shots/f'{name}-{w}.png',full_page=name!='article')
        p.goto(base)
        check('','home')
        assert p.locator('#latest section:visible').count()==3
        assert p.locator('.digest-story:visible').count()==6
        assert p.locator('[data-report-feature] .digest-report').count()==3
        p.locator('.industry-front .digest-report').click()
        check(route,'article')
        assert p.locator('.article-body a[href^="https://"]').count()>=7
        assert p.locator('meta[name=robots]').get_attribute('content').startswith('noindex')
        with p.expect_download() as download:
            p.locator('a[download]').first.click()
        assert '样稿，未发布' in download.value.path().read_text()
        p.locator('[data-copy-share]').first.click()
        p.get_by_text('已复制链接').first.wait_for()
        assert p.evaluate('navigator.clipboard.readText()')==base+route
        p.locator('[data-nav=industry]').click()
        check('business/','column')
        assert p.locator('.case-row').count()==5
        for n in range(5):
            target=f'section-{3+n}'
            p.locator('.case-row').nth(n).click()
            check(route+'#'+target)
            assert p.locator('#'+target).is_visible()
            p.go_back()
            check('business/')
        p.locator('.read-issue').click()
        check(route)
        p.locator('.lookup').click()
        check('search/')
        p.locator('[data-kind="产业洞察"]').click()
        p.locator('input[name=q]').fill('Stretch')
        p.locator('#results a').first.wait_for()
        assert p.locator('#results a').count()==1
        p.locator('#results a').first.click()
        check(route)
        p.go_back()
        assert p.locator('input[name=q]').input_value()=='Stretch'
        p.locator('[data-nav=home]').click()
        check('')
        p.locator('[data-report-feature] .digest-report').first.click()
        check('reports/real2sim2real-digital-twin/')
        p.locator('.related a').first.click()
        check('observations/arxiv-2612-12589/')
        p.locator('[data-nav=industry]').click()
        check('business/')
        print('PASS',w,h,'home, all cases, source links, download, local share, search, history, related article and nav',flush=True)
        ctx.close()
    browser.close()
