"""Static previous/next links for the two published article collections.

Observation order matches the homepage archive (latest issue first, then the
same event-date and order keys used by the cards). Repeated IDs appear once,
at their newest published occurrence. Reports follow the generated listing.
No historical source data is changed.
"""
from html import escape
from pathlib import Path
import json
import re

ROOT=Path(__file__).resolve().parent.parent
SLUG=re.compile(r'^[a-z0-9]+(?:-[a-z0-9]+)*$')
NAV=re.compile(r'<nav class="article-neighbors" aria-label="文章快速跳转" data-article-navigation="v1">[\s\S]*?</nav>')
CSS_MARKER='<style id="article-neighbor-styles">'
CSS=CSS_MARKER+'''
.article-neighbors{display:block;white-space:normal;margin:30px 0 16px;border-top:1px solid var(--line,#dce4da);padding-top:20px;min-width:0}
.article-neighbors .neighbor-heading{margin:0 0 12px;font-size:12px;font-weight:600;letter-spacing:.02em;color:var(--muted,#687a70)}
.article-neighbors .neighbor-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.article-neighbors .neighbor-link{display:flex;flex-direction:column;justify-content:flex-start;gap:6px;min-width:0;min-height:84px;padding:13px 15px;border:1px solid var(--line,#dce4da);border-radius:8px;background:#fff;color:var(--ink,#182c29);text-decoration:none;text-align:left;transition:border-color .15s,background .15s}
.article-neighbors .neighbor-link:hover{background:#f4f7f2;border-color:#9fbaa9}
.article-neighbors .neighbor-link:focus-visible{outline:2px solid var(--green,#257f62);outline-offset:3px}
.article-neighbors .neighbor-direction{font-size:12px;line-height:1.4;color:var(--green,#257f62);font-weight:600}
.article-neighbors .neighbor-title{font-size:14px;line-height:1.55;font-weight:600;overflow-wrap:anywhere}
.article-neighbors .neighbor-next{grid-column:2;text-align:right}
.article-neighbors .neighbor-prev{grid-column:1}
.article-neighbors .neighbor-context{font-size:11px;color:var(--muted,#687a70);line-height:1.5}
@media(max-width:600px){.article-neighbors{margin-top:24px;padding-top:16px}.article-neighbors .neighbor-grid{grid-template-columns:1fr;gap:8px}.article-neighbors .neighbor-next,.article-neighbors .neighbor-prev{grid-column:1;text-align:left}.article-neighbors .neighbor-link{min-height:68px;padding:11px 13px}}
@media(prefers-reduced-motion:reduce){.article-neighbors .neighbor-link{transition:none}}
@media print{.article-neighbors{display:none!important}}
</style>'''

def check_slug(value):
    if not isinstance(value,str) or not SLUG.fullmatch(value):
        raise ValueError('Invalid article ID: '+repr(value))
    return value

def card_order(items):
    # Stable two-pass sort mirrors event_date descending, order ascending.
    ordered=sorted(items,key=lambda i:i.get('order') or 0)
    return sorted(ordered,key=lambda i:i.get('event_date') or '',reverse=True)

def observation_order(data):
    current={}
    for item in data['items']:
        if item.get('publish_approved') is True:
            id=check_slug(item['id'])
            if id in current:
                raise ValueError('Duplicate published observation: '+id)
            current[id]=item
    order=[]
    seen=set()
    def add(item,issue=None):
        id=item['id']
        if id not in current or id in seen:
            return
        seen.add(id)
        order.append({'id':id,'title':current[id]['title'],'name':current[id]['name'],
                      'context':('第 '+str(issue.get('number') or issue['id'])+' 期') if issue else '',
                      'path':'observations/'+id+'/'})
    for issue in sorted(data.get('issues',[]),key=lambda i:i.get('date') or '',reverse=True):
        snapshots=issue.get('snapshots')
        if snapshots is None:
            snapshots=[current[x] for x in issue.get('item_ids',[]) if x in current]
        for item in card_order(snapshots):
            if item.get('publish_approved') is True:
                add(item,issue)
    for item in card_order(list(current.values())):
        add(item)
    return order

def report_order(metadata):
    # Use the already-generated public index: this is exactly the listing order.
    order=[]
    seen=set()
    for report in metadata['reports']:
        if report.get('publish_approved') is not True:
            continue
        slug=check_slug(report['slug'])
        if slug in seen:
            raise ValueError('Duplicate published report: '+slug)
        seen.add(slug)
        order.append({'id':slug,'title':report['title'],'name':'',
                      'context':('深度报告 '+str(report['series_number']).zfill(3)) if report.get('series_number') else '深度报告',
                      'path':'reports/'+slug+'/'})
    return order

def navigation_manifest(data,metadata):
    result={'schema_version':1,'collections':{}}
    for collection,articles in [('observations',observation_order(data)),('reports',report_order(metadata))]:
        result['collections'][collection]=[
            {'id':a['id'],'path':a['path'],'previous':articles[i-1] if i else None,
             'next':articles[i+1] if i+1<len(articles) else None}
            for i,a in enumerate(articles)]
    return result

def nav_markup(entry):
    def link(item,direction):
        if item is None:
            return ''
        id=check_slug(item['id'])
        previous=direction=='prev'
        label='← 上一篇' if previous else '下一篇 →'
        # Both targets live in the same collection, one folder up.
        name=item.get('name') or ''
        title=(name+' · ' if name and name not in item['title'] else '')+item['title']
        context=item.get('context') or ''
        return ('<a class="neighbor-link neighbor-'+direction+'" rel="'+direction+'" href="../'+id+'/">'
                '<span class="neighbor-direction">'+label+'</span>'
                '<span class="neighbor-title">'+escape(title)+'</span>'
                +('<span class="neighbor-context">'+escape(context)+'</span>' if context else '')+'</a>')
    cards=link(entry['previous'],'prev')+link(entry['next'],'next')
    if not cards:
        return ''
    return ('<nav class="article-neighbors" aria-label="文章快速跳转" data-article-navigation="v1">'
            '<p class="neighbor-heading">继续阅读</p><div class="neighbor-grid">'+cards+'</div></nav>')

def check_navigation(page,entry):
    expected=nav_markup(entry)
    matches=NAV.findall(page)
    if expected:
        if matches!=[expected] or page.count(CSS_MARKER)!=1:
            raise RuntimeError('Incorrect article neighbors: '+entry['path'])
        if page.index(expected)>page.rindex('</article>'):
            raise RuntimeError('Navigation outside article: '+entry['path'])
    elif matches:
        raise RuntimeError('Unexpected navigation: '+entry['path'])

def insert_navigation(page,entry):
    # Idempotent if run again. Only decorate generated HTML, never Markdown.
    page=NAV.sub('',page)
    page=re.sub(r'<style id="article-neighbor-styles">[\s\S]*?</style>','',page)
    markup=nav_markup(entry)
    if not markup:
        return page
    if '</head>' not in page or '</article>' not in page:
        raise RuntimeError('Article template missing expected insertion points: '+entry['path'])
    page=page.replace('</head>',CSS+'</head>',1)
    # Add after the body/related reading, before the existing final navigation.
    if entry['path'].startswith('reports/') and '<a class="back-top"' in page:
        page=page.replace('<a class="back-top"',markup+'<a class="back-top"',1)
    elif '<footer class="last">' in page:
        page=page.replace('<footer class="last">',markup+'<footer class="last">',1)
    elif '<div class="last">' in page:
        page=page.replace('<div class="last">',markup+'<div class="last">',1)
    else:
        at=page.rindex('</article>')
        page=page[:at]+markup+page[at:]
    check_navigation(page,entry)
    return page

def self_test():
    def ob(id,day,rank=0,approved=True):
        return {'id':id,'name':id,'title':id+' & <测试>','event_date':day,'order':rank,'publish_approved':approved}
    a,b,c,x=ob('a','2026-12-01'),ob('b','2026-12-02',1),ob('c','2026-12-02',0),ob('draft','2026-12-03',approved=False)
    d={'items':[a,b,c,x],'issues':[{'id':'old','date':'2026-12-01','number':'001','snapshots':[a,b]},
                                    {'id':'new','date':'2026-12-02','number':'002','snapshots':[b,c,x]}]}
    reports={'reports':[{'slug':'r2','title':'R2','publish_approved':True},{'slug':'hidden','title':'Hidden','publish_approved':False},{'slug':'r1','title':'R1','publish_approved':True}]}
    m=navigation_manifest(d,reports)['collections']
    assert [i['id'] for i in m['observations']]==['c','b','a']
    assert m['observations'][0]['previous'] is None and m['observations'][-1]['next'] is None
    assert m['observations'][1]['previous']['id']=='c' and m['observations'][1]['next']['id']=='a'
    assert [i['id'] for i in m['reports']]==['r2','r1']
    fixture='<html><head></head><body><article>正文<footer class="last">返回</footer></article></body></html>'
    first=insert_navigation(fixture,m['observations'][0])
    assert 'rel="next" href="../b/"' in first and 'rel="prev"' not in first
    assert '&amp; &lt;测试&gt;' in first
    assert insert_navigation(first,m['observations'][0])==first
    single={'id':'a','path':'observations/a/','previous':None,'next':None}
    assert insert_navigation(fixture,single)==fixture

def build(root=ROOT):
    self_test()
    root=Path(root)
    data=json.loads((root/'content/articles.json').read_text(encoding='utf-8'))
    meta=json.loads((root/'dist/reports/index.json').read_text(encoding='utf-8'))
    manifest=navigation_manifest(data,meta)
    total=0
    for collection,entries in manifest['collections'].items():
        paths={e['path'] for e in entries}
        for entry in entries:
            for key in ('previous','next'):
                target=entry[key]
                if target is not None and (target['path'] not in paths or not (root/'dist'/target['path']/'index.html').is_file()):
                    raise RuntimeError('Missing neighbor page: '+target['path'])
            file=root/'dist'/entry['path']/'index.html'
            page=insert_navigation(file.read_text(encoding='utf-8'),entry)
            file.write_text(page,encoding='utf-8')
            check_navigation(file.read_text(encoding='utf-8'),entry)
            total+=1
        print('Article navigation:',collection,len(entries),'pages; order and endpoints checked',flush=True)
    (root/'dist/article-navigation.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('Verified static previous/next links on',total,'article pages',flush=True)
    return manifest

if __name__=='__main__':
    build()
