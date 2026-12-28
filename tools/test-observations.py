"""Presentation/content regression checks for the observation reader."""
import hashlib
import json
import re
from html.parser import HTMLParser
from pathlib import Path

ROOT=Path(__file__).resolve().parent.parent
class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.ids=set(); self.anchors=[]; self.images=[]; self.text=[]; self.figures=0; self.article=False
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='article': self.article=True
        if 'id' in a:
            if a['id'] in self.ids: raise AssertionError('Duplicate id '+a['id'])
            self.ids.add(a['id'])
        if tag=='a': self.anchors.append(a)
        if tag=='img': self.images.append(a)
        if tag=='figure': self.figures+=1
    def handle_endtag(self,tag):
        if tag=='article': self.article=False
    def handle_data(self,data):
        if self.article: self.text.append(data)

data=json.loads((ROOT/'content/articles.json').read_text())
notes=json.loads((ROOT/'content/observations/reading-notes.json').read_text())['items']
manifest=json.loads((ROOT/'dist/observations/enrichment.json').read_text())
ids={i['id'] for i in data['items']}
expected=ids.intersection(notes)
assert expected=={i['id'] for i in manifest['articles']}
editorial=json.loads((ROOT/'content/observations/editorial-review.json').read_text())
review_ids=set(editorial['legacy'])
assert review_ids.issubset(expected)
checks=0
for item in data['items']:
    if item['id'] not in expected: continue
    file=ROOT/'dist/observations'/item['id']/'index.html'
    raw=file.read_text(); page=Page(); page.feed(raw)
    assert 'data-expanded="true"' in raw
    assert all(k in page.ids for k in ['main','problem','mechanism','difference','evidence','experiment','sources'])
    assert page.figures>=1
    assert '<table>' in raw and 'aria-label="技术方案对照表"' in raw
    assert raw.count('class="step-label"')>=3
    assert 'GPT 辅助整理' not in raw and '<h2>修订记录</h2>' not in raw
    assert not re.search(r'file_[0-9a-f]+|chatgpt.com/share',raw)
    assert all(a['href'][1:] in page.ids for a in page.anchors if a.get('href','').startswith('#'))
    assert all(i.get('alt') and i.get('width') and i.get('height') for i in page.images)
    for image in page.images:
        target=(file.parent/image['src']).resolve()
        assert target.is_relative_to((ROOT/'dist').resolve()) and target.is_file()
    assert len(''.join(page.text))>800, item['id']
    if item['id'] in review_ids:
        assert 'data-reader-layout="v2"' in raw,item['id']
        assert all(k in page.ids for k in ['overview','problem','difference','mechanism','evidence','limitations','experiment','judgment','sources'])
        assert 'article.md" download' in raw and (file.parent/'article.md').is_file()
        assert len(re.findall(r'[\u3400-\u9fff]', (file.parent/'article.md').read_text()))>=800,item['id']
        assert editorial['cards'][item['id']]['summary'] in ''.join(page.text),item['id']
        if editorial['legacy'][item['id']].get('chart'):
            assert 'class="results-figure"' in raw
        if item['id']=='arxiv-2611-07417':
            assert '10/15' in raw and '6/15' in raw and '825' in raw and '夜间' in raw
        if item['id']=='arxiv-2611-26046':
            for output in (raw,(file.parent/'article.md').read_text()):
                assert all(key in output for key in ('2611.26046v1','2611.26046v3','2026-11-24','2026-12-07 11:00:33 UTC','未逐项比较 v3'))
                assert '已撤回' not in output and '论文已于' not in output
        checks+=6
    checks+=10
for fig in manifest['figures']:
    assert hashlib.sha256((ROOT/'dist'/fig['path']).read_bytes()).hexdigest()==fig['sha256']
    checks+=1
# v2 articles use an independent renderer; legacy enrichment is unchanged.
v2=json.loads((ROOT/'dist/observations/v2-manifest.json').read_text())
expected_v2={i['id'] for i in data['items'] if i.get('detail_version')==2}
assert expected_v2=={a['id'] for a in v2['articles']}
assert expected.isdisjoint(expected_v2)
for entry in v2['articles']:
    folder=ROOT/'dist'/entry['path']
    raw=(folder/'index.html').read_text()
    page=Page(); page.feed(raw)
    assert 'data-observation-version="2"' in raw,entry['id']
    assert all(s in page.ids for s in entry['sections']+['references','main'])
    assert len(entry['sections'])==8 and entry['figures']==2
    assert page.figures==2 and 'class="mechanism"' in raw and 'class="results-figure"' in raw
    assert '<table>' in raw and 'class="math-display"' in raw and 'katex.min.css' in raw
    assert all(a['href'][1:] in page.ids for a in page.anchors if a.get('href','').startswith('#'))
    assert all('source-'+str(n) in page.ids for n in range(1,entry['source_count']+1))
    assert entry['han']>=2000,entry['id']
    if entry['id']=='arxiv-2612-12589':
        assert '<p class="eyebrow">仿真与 Real2Sim2Real · 代码更新</p>' in raw and '论文首次提交 2026-12-23' not in raw
        assert '作者仓库更新（12月22–23日） 2026-12-23' in raw
    if entry['id']=='arxiv-2612-26114':
        assert '<p class="eyebrow">仿真与 Real2Sim2Real · 前期补录</p>' in raw and '2026-12-16' in raw
    assert (folder/'article.md').is_file()
    checks+=10

home=(ROOT/'dist/index.html').read_text()
assert '<h1>技术观察</h1>' in home
js=(ROOT/'app.js').read_text()
assert 'location.replace(articleURL(id))' in js
assert 'dialog.showModal' not in js
assert 'href="${articleURL(i.id)}"' in js
checks+=4
print(json.dumps({'status':'passed','articles':len(expected),'historical_reviews':len(review_ids),'v2_articles':len(expected_v2),'figures':len(manifest['figures']),'checks':checks},ensure_ascii=False))
