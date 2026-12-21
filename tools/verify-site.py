"""Verify published Pages content and attributed image bytes over public HTTPS."""
import hashlib
import html
import json
import os
import re
import time
import urllib.request
from urllib.parse import urljoin, urlsplit
from illustrate import image_info
from article_navigation import navigation_manifest, check_navigation

base = os.environ['SITE_URL'].rstrip('/') + '/'
expected = os.environ['GITHUB_SHA']
if urlsplit(base).scheme != 'https' or not re.fullmatch(r'[0-9a-f]{40}', expected):
    raise ValueError('Expected an HTTPS site and a full commit SHA')


def fetch_bytes(relative):
    url = urljoin(base, relative) + '?v=' + expected
    with urllib.request.urlopen(url, timeout=25) as response:
        if response.status != 200:
            raise RuntimeError(f'{relative}: HTTP {response.status}')
        return response.read()


def fetch(relative):
    return fetch_bytes(relative).decode('utf-8')


for attempt in range(12):
    try:
        marker = json.loads(fetch('build-info.json'))
        if marker.get('commit') != expected:
            raise RuntimeError('CDN still returns an earlier build')
        break
    except Exception as exc:
        if attempt == 11:
            raise RuntimeError('Published build could not be verified') from exc
        print(f'Build marker not ready ({attempt + 1}/12): {exc}', flush=True)
        time.sleep(5)

home = fetch('')
if '<h1>技术观察</h1>' not in home:
    raise RuntimeError('Homepage observation heading is missing')

with open('content/articles.json', 'r', encoding='utf-8') as stream:
    observation_data = json.load(stream)
navigation = json.loads(fetch('article-navigation.json'))
public_reports = json.loads(fetch('reports/index.json'))
if navigation != navigation_manifest(observation_data, public_reports):
    raise RuntimeError('Public article navigation order differs from published archive/listing')
obs_navigation = {e['id']: e for e in navigation['collections']['observations']}
report_navigation = {e['id']: e for e in navigation['collections']['reports']}
for item in observation_data['items']:
    if item.get('publish_approved') is not True:
        raise RuntimeError('Unapproved observation in public build')
    page = fetch('observations/' + item['id'] + '/')
    check_navigation(page, obs_navigation[item['id']])
    if '<h1>' + html.escape(item['title']) + '</h1>' not in page:
        raise RuntimeError('Observation title missing: ' + item['id'])
    if '<figure class="mechanism"' not in page:
        raise RuntimeError('Observation mechanism diagram missing: ' + item['id'])
print('Verified independent observation articles:', len(observation_data['items']), flush=True)

if 'data-reports-nav' not in home or 'href="reports/"' not in home:
    raise RuntimeError('Homepage report entry is missing')
if '<h1>深度报告</h1>' not in fetch('reports/'):
    raise RuntimeError('Report listing is missing')
metadata = public_reports
reports = metadata.get('reports', [])
figures = json.loads(fetch('reports/figures.json'))['figures']
for report in reports:
    slug = report['slug']
    if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', slug):
        raise RuntimeError('Invalid report slug')
    if report.get('publish_approved') is not True:
        raise RuntimeError('Unapproved metadata is public')
    page = fetch('reports/' + slug + '/')
    check_navigation(page, report_navigation[slug])
    if '<h1>' + html.escape(report['title']) + '</h1>' not in page:
        raise RuntimeError('Unexpected report page: ' + slug)
    ids = set(re.findall(r'\bid="([^"]+)"', page))
    if not all(target in ids for target in re.findall(r'href="#([^"]+)"', page)):
        raise RuntimeError('Broken in-page reference in ' + slug)
    markdown = fetch('reports/' + slug + '/report.md')
    if not markdown.startswith('# ' + report['title']):
        raise RuntimeError('Markdown export is missing: ' + slug)
    own = [f for f in figures if f['report_slug'] == slug]
    if len(own) != report.get('figure_count', 0):
        raise RuntimeError('Figure count mismatch: ' + slug)
    for figure in own:
        asset = figure['path']
        if not re.fullmatch(r'reports/assets/[a-z0-9-]+\.(?:png|jpg|gif)', asset):
            raise RuntimeError('Unexpected figure asset path')
        if 'data-report-figure="' + figure['id'] + '"' not in page:
            raise RuntimeError('Figure absent from article')
        data = fetch_bytes(asset)
        if hashlib.sha256(data).hexdigest() != figure['sha256']:
            raise RuntimeError('Published image checksum mismatch: ' + asset)
        _, width, height = image_info(data)
        if [width, height] != [figure['width'], figure['height']]:
            raise RuntimeError('Published image dimensions mismatch')
        if urljoin(base, asset) not in markdown:
            raise RuntimeError('Illustrated Markdown image absent')
    print('Verified report:', slug, 'figures:', len(own), flush=True)
for asset in ['reports/reports.css', 'reports/reports.js']:
    if not fetch(asset).strip():
        raise RuntimeError('Empty report asset: ' + asset)

with open('content/business/index.json', 'r', encoding='utf-8') as stream:
    business_source = json.load(stream)
expected_issues = {issue['slug']: issue for issue in business_source['issues'] if issue.get('publish_approved') is True}
if 'data-business-nav' not in home or 'href="business/"' not in home:
    raise RuntimeError('Homepage business weekly entry is missing')
business_listing = fetch('business/')
if '<h1>' + html.escape(business_source['title']) + '</h1>' not in business_listing:
    raise RuntimeError('Business weekly listing is missing')
business_metadata = json.loads(fetch('business/index.json'))
business_issues = business_metadata.get('issues', [])
if business_metadata.get('preview') is True:
    raise RuntimeError('Preview business metadata was deployed publicly')
if len(business_issues) != len(expected_issues) or {issue['slug'] for issue in business_issues} != set(expected_issues):
    raise RuntimeError('Public business issue set does not match publication approvals')
for page_name, page in [('home', home), ('business listing', business_listing)]:
    if re.search(r'<meta\b[^>]*name="insights-preview"', page):
        raise RuntimeError('Preview page was deployed publicly: ' + page_name)
if bool(expected_issues) != ('data-business-feature' in home):
    raise RuntimeError('Homepage business feature is stale or missing')
for issue in business_issues:
    slug = issue['slug']
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', slug):
        raise RuntimeError('Invalid business issue slug')
    if issue.get('publish_approved') is not True or issue != expected_issues[slug]:
        raise RuntimeError('Unapproved or changed business metadata is public: ' + slug)
    page = fetch('business/' + slug + '/')
    if '<h1>' + html.escape(issue['title']) + '</h1>' not in page:
        raise RuntimeError('Business issue title missing: ' + slug)
    if re.search(r'<meta\b[^>]*name="insights-preview"', page):
        raise RuntimeError('Preview business issue was deployed publicly: ' + slug)
    ids = set(re.findall(r'\bid="([^"]+)"', page))
    if not all(target in ids for target in re.findall(r'href="#([^"]+)"', page)):
        raise RuntimeError('Broken in-page reference in business issue: ' + slug)
    if 'href="issue.md" download' not in page or 'href="report.pdf"' in page:
        raise RuntimeError('Unexpected business issue downloads: ' + slug)
    markdown = fetch('business/' + slug + '/issue.md')
    if not markdown.startswith('# ') or '# ' + issue['title'] not in markdown.splitlines():
        raise RuntimeError('Business Markdown export is missing: ' + slug)
    for source in issue['sources']:
        if source['url'] not in html.unescape(page):
            raise RuntimeError('Business source link missing: ' + source['url'])
    print('Verified business issue:', slug, flush=True)
result = {'status': 'verified', 'commit': expected, 'site': base,
          'report_count': len(reports), 'observation_count': len(observation_data['items']), 'figure_count': len(figures), 'article_navigation_count': len(obs_navigation)+len(report_navigation),
          'business_issue_count': len(business_issues),
          'verified_at_utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}
print(json.dumps(result, ensure_ascii=False), flush=True)
if os.environ.get('GITHUB_STEP_SUMMARY'):
    with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as stream:
        stream.write('## Public site verification\n\n```json\n' + json.dumps(result, ensure_ascii=False, indent=2) + '\n```\n')
