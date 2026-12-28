"""Optional Playwright checks. Serve dist first. Pass a localhost base URL and optional screenshot directory."""
import json
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

base = sys.argv[1].rstrip('/')+'/'
assert urlsplit(base).hostname in ('127.0.0.1', 'localhost')
shots = Path(sys.argv[2]) if len(sys.argv)>2 else None
if shots:
    shots.mkdir(exist_ok=True, parents=True)
data = json.load(open('content/articles.json'))
portal = json.load(open('content/portal.json'))
guides = portal['guides']

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('PORTAL_CHROME'))
    print(browser.version)
    for w, h in [(1440,960), (390,844), (768,1024), (320,720)]:
        errors = []
        ctx = browser.new_context(viewport={'width':w,'height':h}, is_mobile=w<700, has_touch=w<700,
                                  permissions=['clipboard-read','clipboard-write'], reduced_motion='reduce')
        page = ctx.new_page()
        page.set_default_timeout(6500)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('response', lambda r: errors.append((r.url,r.status)) if r.status>=400 else None)
        def visit(route=''):
            response = page.goto(base+route)
            assert response is None or response.status==200
        def check(route, label=None):
            page.wait_for_url(base+route)
            page.wait_for_load_state('load')
            page.evaluate('document.fonts.ready')
            width=page.evaluate('document.documentElement.scrollWidth')
            assert width<=w+1,(w,route,width)
            assert not errors, errors
            if shots and label and w in (1440,390):
                page.screenshot(path=shots/f'{label}-{w}.png', full_page=label=='home')
        def click(selector):
            page.locator(selector).first.click()
        def contains(selector, word):
            page.locator(selector).filter(has_text=word).first.wait_for()
        visit()
        check('','home')
        assert page.locator('.digest-story:visible').count()==len(data['issues'][-1]['snapshots'])
        assert page.locator('.digest-report:visible').count()==3
        assert page.locator('#archive:visible,#articles:visible,.tracks:visible,.questions:visible,.spotlight:visible').count()==0
        assert not page.evaluate("performance.getEntriesByType('resource').some(e=>e.name.endsWith('search/index.json'))")
        first=page.locator('.digest-story').first.get_attribute('href')
        click('.digest-story')
        check(first)
        page.go_back()
        check('')
        report=page.locator('.digest-report').first.get_attribute('href')
        click('.digest-report')
        check(report)
        if page.locator('.related a').count():
            related=page.locator('.related a').first.get_attribute('href').removeprefix('../../')
            click('.related a')
            check(related)
        visit()
        click('#latest a[href="reports/"]')
        check('reports/','research')
        click('.report-guides summary')
        click('.questions a[href$="#map-trust"]')
        check('topics/slam/#map-trust')
        click('#map-trust li a')
        check('reports/dynamic-map-updates/','report')
        click('.path-line a:last-child')
        check('observations/arxiv-2612-23926/','cross')
        assert page.locator('.katex').count()>0
        click('.path-line a:last-child')
        check('observations/arxiv-2611-34915/')
        page.go_back()
        check('observations/arxiv-2612-23926/')
        visit()
        click('.portal-head a[href="reports/"]')
        click('.report-guides summary')
        click('.questions a[href$="#detour"]')
        check('topics/navigation/#detour','guide')
        click('#detour li a')
        check('reports/interactive-navigation/')
        click('.path-line a:last-child')
        check('observations/arxiv-2611-07417/','messy')
        click('.path-line a:last-child')
        check('reports/mobile-manipulation/')
        visit('topics/')
        check('topics/','topics')
        for g in guides[2:]:
            visit('topics/')
            click(f'.questions a[href$="#{g["id"]}"]')
            check(f'topics/{g["topic"]}/#{g["id"]}')
            click(f'#{g["id"]} li a')
            for n,(slug,_,_) in enumerate(g['steps']):
                if n:
                    click('.path-line a:last-child')
                check(('observations/' if slug in {i['id'] for i in data['items']} else 'reports/')+slug+'/')
        for t in data['topics']:
            topic=t['id']
            visit('topics/')
            click(f'.tracks a[href="../topics/{topic}/"]')
            check('topics/'+topic+'/',topic)
            click('.all-topic')
            check('?issue=all&topic='+topic+'#articles')
            assert page.locator('.topic.active').get_attribute('data-topic')==topic
            assert page.locator('#cards .card').count()==sum(i['topic']==topic for i in data['items'])
        for f in portal['filters']:
            visit('?issue=all')
            click(f'[data-topic="{f["id"]}"]')
            assert set(page.locator('#cards .card').evaluate_all('els=>els.map(e=>e.dataset.cardId)'))==set(f['items'])
            visit('reports/')
            page.locator('#report-topic').select_option(f['id'])
            assert page.locator('.report-card:visible').count()==len(f['reports'])
            page.locator('#report-search').fill('DALIO')
            assert page.locator('.report-card:visible').count()==0
            page.locator('#report-topic').select_option('')
            assert page.locator('.report-card:visible').count()==1
        visit('?topic=navigation#articles')
        contains('#cards','MessyNav')
        visit('topics/real2sim2real/#twin')
        check('topics/simulation/#twin')
        visit('?topic=real2sim2real#articles')
        assert page.locator('.topic.active').get_attribute('data-topic')=='simulation'
        contains('#cards','RoboRAS')
        visit('?issue=baseline-001&topic=real2sim2real&q=RoboRAS#articles')
        assert page.locator('#empty').is_visible()
        click('#show-all')
        contains('#cards','RoboRAS')
        visit()
        click('.portal-head [data-nav="observations"]')
        check('?issue=all','observations')
        click('#articles a[href="#archive"]')
        check('?issue=all#archive')
        click('#archives [data-issue="issue-2026-11-11"]')
        check('?issue=issue-2026-11-11#articles')
        page.locator('#search').fill('MessyNav')
        assert page.locator('#cards .card').count()==1
        click('#cards .card-read')
        check('observations/arxiv-2611-07417/')
        page.go_back()
        assert page.locator('#search').input_value()=='MessyNav'
        assert page.locator('#cards .card').count()==1
        click('[data-copy-share]')
        contains('.action-feedback','已复制链接')
        copied=page.evaluate('navigator.clipboard.readText()')
        assert copied==data['site']['public_url']+'?issue=issue-2026-11-11&q=MessyNav#articles',copied
        page.go_back()
        check('?issue=all#archive')
        page.goto(base+'#item/arxiv-2611-26046')
        check('observations/arxiv-2611-26046/','status')
        contains('.review-warning','11:00:33 UTC')
        assert page.locator('a[href$="26046v1"]').count()>=1
        click('.portal-head .lookup')
        check('search/')
        page.locator('input[name=q]').fill('地图')
        contains('#results','地图')
        click('[data-kind="深度报告"]')
        contains('#results','动态环境检测')
        assert '技术观察 ·' not in page.locator('#results').inner_text()
        if shots and w in (1440,390):
            page.screenshot(path=shots/f'search-{w}.png')
        click('#results a[href="../reports/dynamic-map-updates/"]')
        check('reports/dynamic-map-updates/')
        page.go_back()
        contains('#results','动态环境检测')
        assert page.locator('input[name=q]').input_value()=='地图'
        click('[data-kind=""]')
        page.locator('input[name=q]').fill('AgenticTask RoboCasa')
        contains('#results','保存成功')
        page.locator('input[name=q]').fill('<no-match>')
        contains('#matches','没有匹配')
        visit('reports/')
        page.locator('#report-search').fill('DALIO')
        assert page.locator('.report-card:visible').count()==1
        click('.report-card:visible h2 a')
        check('reports/dalio-degeneracy-aware-lio/')
        assert page.locator('.katex').count()>0
        assert not errors,errors
        print(f'PASS {w}x{h} home, guides, topic archive, back, share clipboard, legacy redirect, version, full search, reports, math',flush=True)
        ctx.close()
    browser.close()
