import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileToMeta, parseDate, parseFrontMatter, readArticleFiles, selectArticles } from '../lib/articles.mjs';
import { createAssetStore, sniffImage } from '../lib/assets.mjs';
import { firstParagraphText, renderMarkdown } from '../lib/markdown.mjs';
import { buildLandingJsonLd, buildLlmsTxt, buildRobots, extractFaq } from '../lib/seo.mjs';
import { buildSitemap } from '../lib/seo.mjs';
import { gaTag, injectGa, isValidGaId, clarityTag, injectClarity, isValidClarityId, articleContentGroup } from '../lib/tracking.mjs';
import { esc, safeUrl, toSlug } from '../lib/util.mjs';
import { buildBlog, buildPages } from '../build.mjs';
import { thanksPage, webinarPage } from '../lib/templates.mjs';

const FIX = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../fixtures/content/blog');
const NOW = new Date('2026-10-10T00:00:00+09:00');
const quiet = { log() {}, warn() {} };
const mdCtx = (over = {}) => ({ assets: { save: async (ref) => ({ file: 'a.png', width: 10, height: 20, ref }) }, warn() {}, headings: [], ...over });

test('esc: HTMLの特殊文字をエスケープする', () => {
  assert.equal(esc(`<a href="x">&'`), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;');
});

test('safeUrl: 危険なURLを除外する', () => {
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(safeUrl('JaVaScRiPt:alert(1)'), '');
  assert.equal(safeUrl('data:text/html,<script>'), '');
  assert.equal(safeUrl('https://example.com/a'), 'https://example.com/a');
  });

test('toSlug: 半角英数とハイフンだけにする', () => {
  assert.equal(toSlug(' Construction DX_Guide '), 'construction-dx-guide');
  assert.equal(toSlug('建設DX'), 'dx');
  assert.equal(toSlug('建設'), '');
});

test('tracking: GA の形式チェックと差し込み（重複させない）', () => {
  assert.ok(isValidGaId('G-ABC1234567'));
  assert.ok(!isValidGaId('UA-1234-1'));
  assert.ok(!isValidGaId('G-<script>'));
  assert.equal(gaTag('bad'), '');
  const once = injectGa('<head></head>', 'G-ABC1234567');
  assert.match(once, /gtag\/js\?id=G-ABC1234567/);
  assert.equal(injectGa(once, 'G-ABC1234567'), once);
  assert.match(once, /content_group:/);
  assert.equal(articleContentGroup('パートナー営業'), '記事_パートナー営業');
  assert.equal(articleContentGroup(''), '記事_その他');
});

test('tracking: Clarity の形式チェックと差し込み（重複させない）', () => {
  assert.ok(isValidClarityId('zdczd415n3'));
  assert.ok(!isValidClarityId('x"><script>'));
  assert.ok(!isValidClarityId(''));
  assert.equal(clarityTag('bad id'), '');
  const once = injectClarity('<head></head>', 'zdczd415n3');
  assert.match(once, /www\.clarity\.ms\/tag\//);
  assert.match(once, /"clarity","script","zdczd415n3"/);
  assert.equal(injectClarity(once, 'zdczd415n3'), once);
  assert.equal(injectClarity('<head></head>', ''), '<head></head>');
});

test('sniffImage: PNG/JPEG/GIF/WebP の寸法を読む', () => {
  const png = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47]).copy(png);
  png.writeUInt32BE(1200, 16);
  png.writeUInt32BE(630, 20);
  assert.deepEqual(sniffImage(png), { type: 'image/png', width: 1200, height: 630 });
  assert.equal(sniffImage(Buffer.from('hello world, not an image')), null);
  assert.equal(sniffImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')).type, 'image/svg+xml');
});

test('buildSitemap: LP・一覧・記事を含み、記事が無ければ一覧を含めない', () => {
  const xml = buildSitemap({ siteUrl: 'https://x.example', articles: [{ slug: 'a', modified: new Date('2026-10-01T00:00:00Z') }] });
  assert.match(xml, /<loc>https:\/\/x\.example\/<\/loc>/);
  assert.match(xml, /<loc>https:\/\/x\.example\/blog\/a\/<\/loc>/);
  assert.doesNotMatch(buildSitemap({ siteUrl: 'https://x.example', articles: [] }), /\/blog\//);
});

test('parseFrontMatter: 設定と本文を分け、壊れた設定はエラーにする', () => {
  const ok = parseFrontMatter('---\ntitle: A\ntags: [x, y]\n---\n本文\n');
  assert.equal(ok.data.title, 'A');
  assert.deepEqual(ok.data.tags, ['x', 'y']);
  assert.equal(ok.body, '本文\n');
  assert.ok(parseFrontMatter('本文だけ').error);
  assert.ok(parseFrontMatter('---\ntitle: [壊れた\n---\nx').error);
  assert.equal(parseFrontMatter('\uFEFF---\r\ntitle: A\r\n---\r\nx').data.title, 'A', 'BOM・CRLFも可');
});

test('parseDate: 日付のみ・時刻付きは日本時間、タイムゾーン指定はそのまま', () => {
  assert.equal(parseDate('2026-10-15').toISOString(), '2026-10-14T15:00:00.000Z');
  assert.equal(parseDate('2026-10-15 10:30').toISOString(), '2026-10-15T01:30:00.000Z');
  assert.equal(parseDate('2026-10-15T00:00:00Z').toISOString(), '2026-10-15T00:00:00.000Z');
  assert.equal(parseDate('そのうち'), null);
});

const entry = (fm, body = '本文') => ({ file: 'x.md', text: `---\n${fm}\n---\n${body}` });

test('fileToMeta: 公開条件（draft・予約公開・必須項目）', () => {
  assert.ok(fileToMeta(entry('title: A\ndate: 2026-10-01'), { now: NOW }).meta);
  assert.ok(fileToMeta(entry('title: A\ndate: 2026-10-01\ndraft: true'), { now: NOW }).skip);
  assert.ok(fileToMeta(entry('title: A\ndate: 2099-01-01'), { now: NOW }).skip, '未来の公開日は非公開');
  assert.ok(fileToMeta(entry('title: A'), { now: NOW }).problem, 'dateなしは要修正');
  assert.ok(fileToMeta(entry('date: 2026-10-01'), { now: NOW }).problem, 'titleなしは要修正');
  assert.ok(fileToMeta(entry('title: A\ndate: あした'), { now: NOW }).problem);
  const m = fileToMeta(entry('title: A\ndate: 2026-10-01\nupdated: 2026-09-01\ntags: タグ1、タグ2'), { now: NOW }).meta;
  assert.equal(m.slug, 'x');
  assert.equal(fileToMeta(entry('title: A\ndate: 2026-10-01\nseo_title: 検索用タイトル'), { now: NOW }).meta.seoTitle, '検索用タイトル');
  assert.deepEqual(m.tags, ['タグ1', 'タグ2']);
  assert.ok(m.modified >= m.published, '更新日が公開日より前でも公開日に揃える');
});

test('selectArticles: 新しい順・スラッグ重複の解消', () => {
  const mk = (file, fm) => ({ file, text: `---\n${fm}\n---\nb` });
  const out = selectArticles(
    [mk('a.md', 'title: A\ndate: 2026-09-01\nslug: same'), mk('b.md', 'title: B\ndate: 2026-09-05\nslug: same'), mk('c.md', 'title: C\ndate: 2026-09-03')],
    { now: NOW },
  );
  assert.deepEqual(out.map((m) => m.title), ['B', 'C', 'A']);
  assert.deepEqual(out.map((m) => m.slug), ['same', 'c', 'same-2']);
});

test('renderMarkdown: 生HTMLは文字として表示・危険なリンクは除外・外部リンクはnoopener', async () => {
  const html = await renderMarkdown('<script>alert(1)</script>\n\n[x](javascript:alert(1)) [y](https://e.com) <b onclick=1>z</b>', mdCtx());
  assert.doesNotMatch(html, /<script|<b |href="javascript:/i);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /<a href="https:\/\/e\.com" rel="noopener noreferrer" target="_blank">y<\/a>/);
});

test('renderMarkdown: 見出しはh2〜h4に揃え、h2を目次用に記録', async () => {
  const c = mdCtx();
  const html = await renderMarkdown('# 大\n\n## 中\n\n### 小\n\n##### 最小', c);
  assert.match(html, /<h2 id="h-1">大<\/h2>/);
  assert.match(html, /<h2 id="h-2">中<\/h2>/);
  assert.match(html, /<h3 id="h-3">小<\/h3>/);
  assert.match(html, /<h4 id="h-4">最小<\/h4>/);
  assert.deepEqual(c.headings.map((h) => h.text), ['大', '中']);
});

test('renderMarkdown: 画像は取り込み先ファイル名とサイズ付き。使えない参照・失敗は文字に置き換えて警告', async () => {
  const refs = [];
  const warns = [];
  const c = mdCtx({ assets: { save: async (r) => (refs.push(r), { file: 'a.png', width: 10, height: 20 }) }, warn: (m) => warns.push(m) });
  const html = await renderMarkdown('![図1](images/a.png) ![外](https://e.com/b.png) ![bad](http://e.com/c.png) ![abs](/etc/passwd) ![d](data:image/png;base64,AAAA)', c);
  assert.deepEqual(refs, ['local:images/a.png', 'https://e.com/b.png']);
  assert.match(html, /<img src="a\.png" alt="図1" width="10" height="20" loading="lazy"/);
  assert.equal(warns.length, 3);
  const failing = mdCtx({ assets: { save: async () => { throw new Error('boom'); } }, warn: (m) => warns.push(m) });
  assert.doesNotMatch(await renderMarkdown('![代替](x.png)', failing), /<img/);
});

test('renderMarkdown: 表はスクロール用のラッパーで包む／firstParagraphText', async () => {
  const html = await renderMarkdown('導入 **文**\n\n| A | B |\n|---|---|\n| 1 | 2 |', mdCtx());
  assert.match(html, /<div class="table-wrap"><table>/);
  assert.equal(firstParagraphText(html), '導入 文');
});

test('assets: 記事フォルダの外の画像・SVG・巨大でない不正ファイルは拒否', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'blog-'));
  await fs.writeFile(path.join(dir, 'ok.svg'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
  await fs.writeFile(path.join(dir, 'x.png'), 'not an image');
  const store = createAssetStore({ outDir: path.join(dir, 'out'), localDir: dir });
  await assert.rejects(() => store.save('local:../../etc/passwd'), /外にある/);
  await assert.rejects(() => store.save('local:ok.svg'), /SVG/);
  await assert.rejects(() => store.save('local:x.png'), /画像として認識/);
  await assert.rejects(() => store.save('http://e.com/a.png'), /https 以外/);
});

test('buildBlog: サンプル記事から一覧・記事ページを生成し、画像を取り込む', async () => {
  const dist = await fs.mkdtemp(path.join(os.tmpdir(), 'dist-'));
  const site = { siteUrl: 'https://x.example', gaId: '' };
  const articles = await buildBlog({ site, contentDir: FIX, distDir: dist, log: quiet, now: NOW });
  assert.deepEqual(articles.map((a) => a.slug).sort(), ['construction-dx-3-points', 'construction-dx-3-points-2', 'no-slug-summary'].sort());
  const page = await fs.readFile(path.join(dist, 'blog/construction-dx-3-points/index.html'), 'utf8');
  assert.match(page, /BlogPosting/);
  assert.match(page, /rel="canonical" href="https:\/\/x\.example\/blog\/construction-dx-3-points\/"/);
  assert.doesNotMatch(page, /<script>alert|href="javascript:/);
  const files = await fs.readdir(path.join(dist, 'blog/construction-dx-3-points'));
  assert.ok(files.some((f) => f.endsWith('.png')), '画像が記事フォルダに入る');
  const index = await fs.readFile(path.join(dist, 'blog/index.html'), 'utf8');
  assert.doesNotMatch(index, /下書きの記事|予約公開の記事|公開日がない記事|無視される/);
});

test('readArticleFiles: _ で始まるファイルと README は読まない', async () => {
  const names = (await readArticleFiles(FIX)).map((e) => e.file);
  assert.ok(!names.includes('_ignored.md'));
  assert.ok(names.includes('construction-dx-guide.md'));
});

test('renderMarkdown: 日本語の文中でも **強調** が効く', async () => {
  const html = await renderMarkdown('現場の**“当たり前”**を変える。これは**（注意）**です', mdCtx());
  assert.match(html, /<strong>“当たり前”<\/strong>を/);
  assert.match(html, /<strong>（注意）<\/strong>です/);
});

test('buildPages: プライバシーポリシーを /privacy/ に生成し、Juicer条項・フッターリンク・サイトマップを含む', async () => {
  const dist = await fs.mkdtemp(path.join(os.tmpdir(), 'pages-'));
  const quiet = { warn() {}, log() {} };
  const pages = await buildPages({ site: { siteUrl: 'https://x.example', gaId: '' }, pagesDir: path.resolve('content/pages'), distDir: dist, log: quiet });
  assert.deepEqual(pages.map((p) => p.slug), ['privacy']);
  const html = await fs.readFile(path.join(dist, 'privacy/index.html'), 'utf8');
  assert.match(html, /<h1>プライバシーポリシー<\/h1>/);
  assert.match(html, /Juicer/);
  assert.match(html, /href="https:\/\/juicer\.cc\/privacy\/"/);
  assert.match(html, /kitchen\.juicer\.cc/, 'Juicerタグが入る');
  assert.match(html, /rel="canonical" href="https:\/\/x\.example\/privacy\/"/);
  assert.match(html, /<a href="https:\/\/partner\.careecon-plus\.com\/privacy\/"[^>]*>プライバシーポリシー/);
  assert.doesNotMatch(html, /email protected|\[email/);
  assert.match(buildSitemap({ siteUrl: 'https://x.example', articles: [], pages }), /https:\/\/x\.example\/privacy\//);
});

test('thanksPage: noindex・完了文言・GA発火は送信直後の1回だけ・ヘッダーは主要5項目', () => {
  const html = thanksPage({ site: { siteUrl: 'https://x.example', gaId: 'G-ABCDEF1234' }, articles: [] });
  assert.match(html, /<meta name="robots" content="noindex,follow">/);
  assert.match(html, /<h1>お問い合わせありがとうございました<\/h1>/);
  assert.match(html, /担当者より追ってご連絡差し上げます。/);
  assert.match(html, /sessionStorage\.getItem\('careecon_lead'\)/);
  assert.match(html, /gtag\('event','generate_lead'/);
  const header = html.slice(html.indexOf('<header'), html.indexOf('</header>'));
  assert.doesNotMatch(header, /#model|#support|#getting-started/);
  for (const id of ['product', 'customer-results', 'partners', 'partner-guide', 'faq']) assert.match(header, new RegExp(`#${id}"`));
  assert.doesNotMatch(buildSitemap({ siteUrl: 'https://x.example', articles: [], pages: [] }), /thanks/);
});

test('LPのSEO: H1に検索語・FAQの構造化データ・llms.txt・robots', async () => {
  const html = await fs.readFile(new URL('../../index.html', import.meta.url), 'utf8');
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, 'H1は1つ');
  assert.match(html, /<h1 class="hero-label">建設業向けSaaSの代理店・販売パートナー募集<\/h1>/);
  assert.match(html, /<title>建設業向けSaaSの代理店・販売パートナー募集｜CAREECON Plus（キャリコンプラス）<\/title>/);
  assert.match(html, /新しい収益機会/, 'キャッチコピーは残す');
  assert.doesNotMatch(html, /3,000社突破/, '導入社数は「3,000社以上」に統一');
  const faq = extractFaq(html);
  assert.ok(faq.length >= 9);
  assert.ok(faq.some((f) => /上記以外の業種/.test(f.a)), '例以外の業種も受け付ける旨');
  const ld = buildLandingJsonLd({ siteUrl: 'https://x.example', html });
  const types = ld['@graph'].map((n) => n['@type']);
  assert.deepEqual(types, ['Organization', 'WebSite', 'WebPage', 'SoftwareApplication', 'FAQPage']);
  assert.equal(ld['@graph'][4].mainEntity.length, faq.length);
  const txt = buildLlmsTxt({ siteUrl: 'https://x.example', articles: [{ title: 'T', slug: 's', description: 'D' }] });
  assert.match(txt, /\[T\]\(https:\/\/x\.example\/blog\/s\/\): D/);
  assert.match(buildRobots({ siteUrl: 'https://x.example' }), /User-agent: ClaudeBot\nAllow: \//);
});

test('記事の「よくある質問」をFAQの構造化データ用に取り出す', async () => {
  const { extractArticleFaq } = await import('../lib/seo.mjs');
  const html = '<h2 id="a">本文</h2><p>x</p><h2 id="b">よくある質問</h2><h3>Q1</h3><p>A1</p><p>続き</p><h3>Q2</h3><p>A2</p><h2>次</h2><h3>無関係</h3><p>z</p>';
  assert.deepEqual(extractArticleFaq(html), [{ q: 'Q1', a: 'A1 続き' }, { q: 'Q2', a: 'A2' }]);
  assert.deepEqual(extractArticleFaq('<h2>本文</h2><p>x</p>'), []);
});

test('本文の自動リンク: 初出のみ・自分自身と既存リンクは除く・最大3件', async () => {
  const { autoLink, pickRelated } = await import('../lib/linking.mjs');
  const rules = [['原価管理', 'cost'], ['日報', 'daily'], ['工程表', 'sched'], ['稟議', 'draft'], ['見積書', 'est']];
  const published = new Set(['cost', 'daily', 'sched', 'draft', 'est', 'me']);
  const html = '<h2>原価管理</h2><p>原価管理と日報と原価管理。</p><p>工程表と稟議と見積書。</p><p>日報</p>';
  const out = autoLink(html, { selfSlug: 'me', published, rules });
  assert.equal((out.match(/<a /g) || []).length, 3);
  assert.ok(out.includes('<h2>原価管理</h2>'));
  assert.equal((out.match(/href="..\/cost\/"/g) || []).length, 1);
  assert.equal(autoLink('<p>原価管理</p>', { selfSlug: 'cost', published, rules }), '<p>原価管理</p>');
  assert.equal(autoLink('<p><a href="../cost/">原価管理</a>と日報</p>', { selfSlug: 'me', published, rules }), '<p><a href="../cost/">原価管理</a>と日報</p>');
  const all = [1, 2, 3, 4, 5].map((n) => ({ id: `${n}`, slug: `s${n}`, tags: [], category: '', group: n < 4 ? 'g' : 'h' }));
  assert.deepEqual(pickRelated(all[0], all, 2).map((m) => m.group), ['g', 'g']);
});

test('webinarPage: 独立ページ・同意チェック必須・日程設定の有無でフォーム項目が変わる・資料請求フォームと混ざらない', () => {
  const site = { siteUrl: 'https://x.example', gaId: '' };
  const none = webinarPage({ site, config: { title: 'テスト説明会', sessions: [], agenda: [{ title: '概要', text: '説明' }] } });
  assert.match(none, /rel="canonical" href="https:\/\/x\.example\/webinar\/"/);
  assert.doesNotMatch(none, /noindex/);
  assert.match(none, /data-webinar-form/);
  assert.doesNotMatch(none, /class="lead-form"[^>]*>[\s\S]*name="session"/);
  assert.match(none, /name="privacy_consent" required/);
  assert.match(none, /name="position" placeholder="[^"]*" required/);
  assert.doesNotMatch(none, /name="department"[^>]*required/);
  assert.match(none, /assets\/js\/webinar-form\.js/);
  assert.doesNotMatch(none, /form-submit\.js/);
  const some = webinarPage({ site, config: { sessions: [{ label: '2026年12月10日（木）14:00〜' }] } });
  assert.match(some, /<select id="wb-session" name="session" required>[\s\S]*2026年12月10日（木）14:00〜/);
});

test('webinarPage: start を過ぎた日程は表示・選択肢から除かれ、全部過ぎたら日程選択なしになる', () => {
  const site = { siteUrl: 'https://x.example', gaId: '' };
  const sessions = [
    { label: '11月17日（火）18:00〜', start: '2026-11-17T18:00:00+09:00' },
    { label: '11月20日（金）10:00〜', start: '2026-11-20T10:00:00+09:00' },
    { label: '日時未設定の日程' },
  ];
  const page = webinarPage({ site, config: { sessions }, now: new Date('2026-11-17T18:00:00+09:00') });
  assert.doesNotMatch(page, /11月17日（火）18:00〜/);
  assert.match(page, /<option value="11月20日（金）10:00〜" data-start="2026-11-20T10:00:00\+09:00">/);
  assert.match(page, /<span data-start="2026-11-20T10:00:00\+09:00">11月20日（金）10:00〜<\/span>/);
  assert.match(page, /日時未設定の日程/);
  const before = webinarPage({ site, config: { sessions }, now: new Date('2026-11-17T17:59:00+09:00') });
  assert.match(before, /11月17日（火）18:00〜/);
  const allPast = webinarPage({ site, config: { sessions: sessions.slice(0, 2) }, now: new Date('2026-12-01T00:00:00+09:00') });
  assert.doesNotMatch(allPast, /name="session"/);
  assert.match(allPast, /お申し込み後、担当者よりメールでご案内/);
});

test('webinarPage: preferredDates を指定すると、日程選択の代わりに受講希望日の第1〜第3候補（第1候補のみ必須）が出る', () => {
  const site = { siteUrl: 'https://x.example', gaId: '' };
  const page = webinarPage({ site, config: { sessions: [{ label: '2099年1月1日（木）10:00〜', start: '2099-01-01T10:00:00+09:00' }], preferredDates: 3 } });
  assert.doesNotMatch(page, /name="session"/);
  assert.match(page, /name="candidate1" step="1800" data-candidate required/);
  assert.match(page, /name="candidate2" step="1800" data-candidate>/);
  assert.match(page, /name="candidate3" step="1800" data-candidate>/);
  assert.match(page, /第1候補 <span>必須<\/span>/);
  assert.match(page, /第2候補 <em>任意<\/em>/);
  const two = webinarPage({ site, config: { preferredDates: 2 } });
  assert.doesNotMatch(two, /name="candidate3"/);
});
