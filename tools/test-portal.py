"""Check static paths including the Pages subdirectory, article IDs and guide order."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
import json
import sys

class Links(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.ids, self.paths = set(), []
        self.stories, self.research = [], []
        self.feed(html)
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'a' and a.get('class') == 'digest-story':
            self.stories.append(a['href'])
        if tag == 'a' and a.get('class') == 'digest-report':
            self.research.append(a['href'])
        if 'id' in a:
            self.ids.add(a['id'])
        if tag in ('a', 'link', 'img', 'script', 'source'):
            target = a.get('href') or a.get('src')
            if target:
                self.paths.append(target)

def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))

root = Path('dist')
data = read('content/articles.json')
reports = read('dist/reports/index.json')['reports']
guides = read('content/portal.json')['guides']
docs = read('dist/search/index.json')
ids = {i['id'] for i in data['items'] if i['publish_approved']}
routes = {f"reports/{r['slug']}/" for r in reports} | {f'observations/{i}/' for i in ids}
assert len(docs) == len(routes) and {d['route'] for d in docs} == routes
assert all(len(d['text']) > 400 for d in docs)
pages = {f.relative_to(root).as_posix(): Links(f.read_text()) for f in root.rglob('*.html')}
home = pages['index.html']
latest = max(data['issues'], key=lambda i:i['date'])
assert home.stories == ['observations/'+item+'/' for item in latest['item_ids']]
recent = sorted(reports, key=lambda r:r['updated_at'], reverse=True)[:3]
assert home.research == ['reports/'+r['slug']+'/' for r in recent]
base = 'https://example.test/insights/'
refs = 0
for src, page in pages.items():
    for href in page.paths:
        if urlsplit(href).netloc or urlsplit(href).scheme:
            continue
        dest = urlsplit(urljoin(base+src, href))
        assert dest.path.startswith('/insights/'), (src, href)
        target = unquote(dest.path[len('/insights/'):])
        if not target or target.endswith('/'):
            target += 'index.html'
        if target.endswith('report.pdf') and '--pdf' not in sys.argv:
            continue
        assert (root/target).is_file(), (src, href, target)
        if dest.fragment and target in pages:
            assert unquote(dest.fragment) in pages[target].ids, (src, href)
        refs += 1
links = []
for r in reports:
    slug = r['slug']
    for i in r.get('related_items', []):
        assert '../../observations/'+i+'/' in pages['reports/'+slug+'/index.html'].paths
        assert '../../reports/'+slug+'/' in pages['observations/'+i+'/index.html'].paths
        links.append(i)
for t in data['topics']:
    topic = t['id']
    page = pages['topics/'+topic+'/index.html']
    assert '../../?issue=all&topic='+topic+'#articles' in page.paths
    for i in data['items']:
        if i['topic'] == topic:
            assert '../../observations/'+i['id']+'/' in page.paths
for g in guides:
    path = 'topics/'+g['topic']+'/'
    assert g['id'] in pages[path+'index.html'].ids
    steps = [('observations/' if i in ids else 'reports/')+i+'/' for i,_,_ in g['steps']]
    for n, route in enumerate(steps):
        page = pages[route+'index.html']
        assert '../../'+path+'#'+g['id'] in page.paths
        if n+1 < len(steps):
            assert '../../'+steps[n+1] in page.paths
agent = next(d for d in docs if '2611-26046/' in d['route'])
assert '2026-12-07' in agent['text'] and '已撤回' not in agent['text']
ink = (root/'ink/006-5.html').read_text()
assert '2611.26046v1' in ink and '2611.26046v3' in ink
assert b'2026-12-07' in (root/'ink/Insights-006.mobi').read_bytes()
print(f'Portal passed: {len(pages)} pages, {refs} local references, {len(guides)} guides, '
      f'{len(docs)} search records, {len(links)} reciprocal links covering {len(set(links))}/{len(ids)} observations.')
