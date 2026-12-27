"""Check static previews and the actual image bytes at build time or on GitHub Pages."""
from html.parser import HTMLParser
from pathlib import Path
from struct import unpack
from urllib.parse import urljoin
from urllib.request import urlopen
import json, os

class Head(HTMLParser):
    def __init__(self, html):
        super().__init__(convert_charrefs=True)
        self.values, self.links, self.scripts = {}, {}, []
        self.inside = False
        self.feed(html)
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'head':
            self.inside = True
        if not self.inside:
            return
        if tag == 'meta' and 'content' in attrs:
            key = attrs.get('property', attrs.get('name'))
            if key:
                self.values.setdefault(key, []).append(attrs['content'])
        if tag == 'link':
            self.links.setdefault(attrs.get('rel'), []).append(attrs.get('href'))
        if tag == 'script':
            self.scripts.append(attrs.get('src'))
    def handle_endtag(self, tag):
        if tag == 'head':
            self.inside = False

data = json.loads(Path('content/articles.json').read_text(encoding='utf-8'))
reports = json.loads(Path('content/reports/index.json').read_text(encoding='utf-8'))['reports']
base = data['site']['public_url']
paths = {'': 'website', 'reports/': 'website'}
paths.update({f"reports/{r['slug']}/": 'article' for r in reports if r['publish_approved']})
paths.update({f"observations/{r['id']}/": 'article' for r in data['items']})
paths.update({p:'website' for p in ['topics/','search/']+[f"topics/{t['id']}/" for t in data['topics']]})
live = os.getenv('SITE_URL')
square, wide = 'share/icon-512.png', 'share/cover-1200.png'

def read(path, mime=None):
    if live:
        with urlopen(urljoin(live.rstrip('/') + '/', path), timeout=30) as response:
            if mime:
                assert response.headers.get_content_type() == mime, path
            return response.read()
    return (Path('dist') / path).read_bytes()

for path, dims in ((square,(512,512)),(wide,(1200,630)),('share/apple-touch-icon.png',(180,180))):
    png = read(path, 'image/png')
    assert png.startswith(b'\x89PNG\r\n\x1a\n') and unpack('>II', png[16:24]) == dims, path
    assert len(png) < 250_000, path
assert b'<svg' in read('share/icon.svg', 'image/svg+xml')
assert b'navigator.share' in read('share/share.js')
assert b'.action-bar' in read('share/share.css')
for path, kind in paths.items():
    html = read(path if live else path+'index.html', 'text/html').decode('utf-8')
    head = Head(html)
    url = urljoin(base, path)
    m = head.values
    assert m['og:type'] == [kind] and m['og:url'] == [url], path
    assert m['og:title'][0] and m['og:description'][0], path
    assert m['og:image'] == [urljoin(base,square),urljoin(base,wide)], path
    assert m['og:image:width'] == ['512','1200'] and m['og:image:height'] == ['512','630'], path
    assert m['twitter:image'] == [urljoin(base,wide)], path
    assert head.links['canonical'] == [url], path
    assert urljoin(url, head.links['icon'][0]) == urljoin(base,'share/icon.svg'), path
    assert urljoin(url, head.links['apple-touch-icon'][0]) == urljoin(base,'share/apple-touch-icon.png'), path
    assert urljoin(url, head.scripts[0]) == urljoin(base,'share/share.js'), path
    assert html.count('<!--actions:start-->') == (path != 'reports/'), path
    assert 'class="share-panel"' not in html and '在微信里' not in html, path
    if path.startswith('reports/') and kind == 'article':
        assert 'href="report.pdf" download' in html and 'href="report.md" download' in html, path
        if live:
            pdf = read(path+'report.pdf', 'application/pdf')
            assert pdf.startswith(b'%PDF-') and len(pdf) >= 9000, path
print(f'Verified {len(paths)} final share previews, PNG dimensions, assets and canonical URLs ({"public" if live else "local"})')
