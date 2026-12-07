import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildBusiness } from './business.mjs';

let checks = 0;
const test = (label, fn) => { fn(); checks++; console.log(`PASS ${label}`); };
const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'insights-business-'));
const base = 'https://wqs111000.github.io/3d-robotics-insights/';
const siteData = { site: { public_url: base }, items: [{ id: 'unchanged' }] };
const originalData = '<script type="application/json" id="radar-data">{"items":[{"id":"unchanged"}]}</script>';
const homeFixture = `<html><head></head><body><header><nav data-reports-nav aria-label="内容导航"><a class="header-link" href="reports/">深度报告</a><a class="header-link" href="#archive">往期</a></nav></header><main><section class="wrap archive-section" id="archive"></section></main>${originalData}</body></html>`;
const read = relative => fs.readFileSync(path.join(rootDir, 'dist', relative), 'utf8');
const exists = relative => fs.existsSync(path.join(rootDir, 'dist', relative));
const makeIssue = (date, number, title, approved, previewApproved) => ({
  id: `business-${date}`, slug: date, number, title,
  summary: `${title}：核对交付、订单和商业部署的原始证据。`,
  date, period_start: date, period_end: date, research_as_of: date,
  topics: ['商业部署', '机器人'], content_file: `issues/${date}.md`,
  publish_approved: approved, preview_approved: previewApproved,
  owner_reviewed: false, independently_tested: false,
  sources: [{
    label: '公司原始公告', url: `https://example.org/robotics/${date}`,
    publisher: 'Example Robotics', published_at: date, checked_on: date,
    evidence_type: '官方公告'
  }],
  highlights: [{ company: 'Example Robotics', signal: '披露客户试点', stage: '试点', evidence: '公司原始公告' }]
});
const published = makeIssue('2026-11-30', 8, '已发布商业周报', true, false);
const previewDraft = makeIssue('2026-12-07', 9, '预览专用周报', false, true);
const hiddenDraft = makeIssue('2026-12-14', 10, 'HIDDEN_DRAFT_SENTINEL', false, false);
const fixtureIndex = {
  schema_version: 1, title: '具身机器人商业周报',
  description: '追踪真实部署、订单和产业变化。',
  issues: [hiddenDraft, published, previewDraft]
};
const markdown = issue => `## 本期判断 {#judgment}\n\n${issue.title}。[1]\n\n<img src=x onerror=alert(1)>\n\n## 商业信号 {#signals}\n\n| 公司 | 阶段 |\n| --- | --- |\n| Example Robotics | 客户试点 |\n\n## 原始资料 {#references}\n\n1. [公司原始公告](${issue.sources[0].url})\n`;
const writeIndex = index => fs.writeFileSync(path.join(rootDir, 'content/business/index.json'), JSON.stringify(index));
const build = (preview = false) => buildBusiness({ rootDir, siteData, preview });
const allGeneratedText = () => {
  const files = fs.readdirSync(path.join(rootDir, 'dist/business'), { recursive: true });
  return read('index.html') + files.filter(file => /\.(?:html|json|md)$/.test(file)).map(file => read(`business/${file}`)).join('\n');
};
const rejects = (label, mutate) => test(label, () => {
  const index = structuredClone(fixtureIndex);
  mutate(index);
  writeIndex(index);
  assert.throws(() => build());
});

try {
  fs.mkdirSync(path.join(rootDir, 'content/business/issues'), { recursive: true });
  fs.mkdirSync(path.join(rootDir, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(rootDir, 'dist/index.html'), homeFixture);
  for (const issue of fixtureIndex.issues) fs.writeFileSync(path.join(rootDir, 'content/business', issue.content_file), markdown(issue));
  writeIndex(fixtureIndex);
  const production = build();
  test('production includes only publication-approved issues', () => {
    assert.equal(production.issueCount, 1);
    assert.equal(production.preview, false);
    const index = JSON.parse(read('business/index.json'));
    assert.equal(index.preview, false);
    assert.deepEqual(index.issues.map(issue => issue.id), [published.id]);
    assert.ok(exists(`business/${published.slug}/index.html`));
    assert.ok(!exists(`business/${previewDraft.slug}/index.html`));
    assert.ok(!exists(`business/${hiddenDraft.slug}/index.html`));
    assert.doesNotMatch(allGeneratedText(), /预览专用周报|HIDDEN_DRAFT_SENTINEL/);
  });
  test('production page has no preview or noindex markers', () => {
    for (const relative of ['business/index.html', `business/${published.slug}/index.html`]) {
      assert.doesNotMatch(read(relative), /name="insights-preview"|name="robots" content="noindex/);
    }
  });
  test('home feature and navigation preserve observation data', () => {
    const home = read('index.html');
    assert.ok(home.includes(originalData));
    assert.equal((home.match(/data-business-nav/g) || []).length, 1);
    assert.equal((home.match(/data-business-feature/g) || []).length, 1);
    assert.ok(home.includes(`business/${published.slug}/`));
    assert.ok(home.includes('href="reports/"'));
  });
  test('business pages have one share toolbar and correct canonicals', () => {
    for (const [relative, canonical, kind] of [
      ['business/index.html', `${base}business/`, 'website'],
      [`business/${published.slug}/index.html`, `${base}business/${published.slug}/`, 'article']
    ]) {
      const page = read(relative);
      assert.equal((page.match(/<!--actions:start-->/g) || []).length, 1);
      assert.ok(page.includes(`<link rel="canonical" href="${canonical}">`));
      assert.ok(page.includes(`property="og:type" content="${kind}"`));
      assert.match(page, /data-copy-share/);
      assert.match(page, /data-system-share/);
    }
  });
  test('article escapes raw HTML and retains citations and sources', () => {
    const page = read(`business/${published.slug}/index.html`);
    assert.match(page, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.doesNotMatch(page, /<img src=x/);
    assert.match(page, /href="#ref-1"/);
    assert.match(page, /id="ref-1"/);
    assert.ok(page.includes(published.sources[0].url));
    const ids = new Set([...page.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
    for (const [, anchor] of page.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(anchor), anchor);
  });
  test('Markdown download exists without an unavailable PDF link', () => {
    const page = read(`business/${published.slug}/index.html`);
    assert.match(page, /href="issue.md" download/);
    assert.doesNotMatch(page, /href="(?:report|issue)\.pdf"/);
    const exported = read(`business/${published.slug}/issue.md`);
    assert.ok(exported.startsWith('# '));
    assert.ok(exported.split('\n').includes('# ' + published.title));
    assert.ok(exported.includes(published.sources[0].url));
  });
  const firstHome = read('index.html');
  build();
  test('repeat builds do not duplicate navigation or the featured issue', () => {
    assert.equal(read('index.html'), firstHome);
    assert.equal((read('index.html').match(/data-business-nav/g) || []).length, 1);
    assert.equal((read('index.html').match(/data-business-feature/g) || []).length, 1);
  });
  const preview = build(true);
  test('explicit preview includes preview-approved drafts only', () => {
    assert.equal(preview.issueCount, 2);
    assert.equal(preview.preview, true);
    const index = JSON.parse(read('business/index.json'));
    assert.equal(index.preview, true);
    assert.deepEqual(index.issues.map(issue => issue.id), [previewDraft.id, published.id]);
    assert.doesNotMatch(allGeneratedText(), /HIDDEN_DRAFT_SENTINEL/);
    assert.ok(!exists(`business/${hiddenDraft.slug}/index.html`));
  });
  test('preview pages tell crawlers and share controls that they are previews', () => {
    for (const relative of ['business/index.html', `business/${previewDraft.slug}/index.html`, `business/${published.slug}/index.html`]) {
      const page = read(relative);
      assert.match(page, /<meta name="insights-preview" content="true">/);
      assert.match(page, /<meta name="robots" content="noindex,nofollow">/);
    }
    assert.ok(read('index.html').includes(`business/${previewDraft.slug}/`));
  });
  build();
  test('production rebuild removes previously previewed drafts', () => {
    assert.ok(!exists(`business/${previewDraft.slug}/index.html`));
    assert.doesNotMatch(allGeneratedText(), /预览专用周报|HIDDEN_DRAFT_SENTINEL/);
  });
  const withdrawn = structuredClone(fixtureIndex);
  for (const issue of withdrawn.issues) issue.publish_approved = false;
  writeIndex(withdrawn);
  build();
  test('withdrawal removes stale articles, metadata and the homepage feature', () => {
    assert.equal(JSON.parse(read('business/index.json')).issues.length, 0);
    assert.ok(!exists(`business/${published.slug}/index.html`));
    assert.doesNotMatch(read('index.html'), /data-business-feature/);
    assert.equal((read('index.html').match(/data-business-nav/g) || []).length, 1);
    assert.ok(read('index.html').includes(originalData));
  });

  rejects('path traversal in slugs is rejected', index => { index.issues[1].slug = '../outside'; });
  rejects('absolute content paths are rejected', index => { index.issues[1].content_file = '/tmp/outside.md'; });
  rejects('relative content traversal is rejected', index => { index.issues[1].content_file = '../private.md'; });
  rejects('duplicate issue identity is rejected', index => { index.issues.push(structuredClone(index.issues[1])); });
  rejects('duplicate issue numbers are rejected', index => { index.issues[2].number = index.issues[1].number; });
  rejects('nonexistent calendar dates are rejected', index => { index.issues[1].period_start = '2026-02-30'; });
  rejects('reversed reporting periods are rejected', index => { index.issues[1].period_start = '2026-12-01'; });
  rejects('HTTP sources are rejected', index => { index.issues[1].sources[0].url = 'http://example.org/source'; });
  rejects('script URLs are rejected', index => { index.issues[1].sources[0].url = 'javascript:alert(1)'; });
  rejects('URLs containing credentials are rejected', index => { index.issues[1].sources[0].url = 'https://user:password@example.org/source'; });
  rejects('source attribution cannot be empty', index => { index.issues[1].sources[0].publisher = ''; });
  rejects('string approval flags cannot bypass publication controls', index => { index.issues[1].publish_approved = 'true'; });
  writeIndex(fixtureIndex);
  fs.writeFileSync(path.join(rootDir, 'content/business', published.content_file), '## 判断\n\n[unsafe](javascript:alert)');
  test('unsafe Markdown links are rejected', () => assert.throws(() => build()));
} finally {
  fs.rmSync(rootDir, { recursive: true, force: true });
}
console.log(`${checks} business weekly checks passed`);
