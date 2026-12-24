// ブログのHTMLテンプレート（一覧・記事・固定ページ）。LPと同じヘッダー・フッター・CSSを使う。
import { extractArticleFaq } from './seo.mjs';
import { GROUP_ORDER, groupAnchor, AGENCY_HUB_LINKS, AGENCY_HUB_CATEGORY } from './linking.mjs';
import { esc, jaDate, jsonForScript, truncate, ymdJst } from './util.mjs';
import { gaTag, clarityTag, JUICER_TAG, articleContentGroup } from './tracking.mjs';

export const SITE_NAME = 'CAREECON Plus 販売パートナープログラム';
// プライバシーポリシー（全ページ・フォーム共通。固定ページ content/pages/privacy.md から /privacy/ に生成される）
export const PRIVACY_URL = 'https://partner.careecon-plus.com/privacy/';
const ORG_ID = 'https://partner.careecon-plus.com/#organization';
const ORG = {
  '@type': 'Organization',
  '@id': ORG_ID,
  name: 'BRANU株式会社',
  alternateName: 'BRANU, Inc.',
  url: 'https://branu.jp/',
  sameAs: ['https://branu.jp/', 'https://careecon-plus.com/'],
};
// SITE_URL が未設定のときの、画像URL用の基準URL（og:image は絶対URLが必要なため）。本番URLにしておく
export const FALLBACK_BASE = 'https://partner.careecon-plus.com';

/** 絶対URL（SITE_URL が無ければ空） */
export function absUrl(site, rel) {
  return site.siteUrl ? `${site.siteUrl}/${rel}` : '';
}
/** OGP画像などに使う絶対URL（SITE_URL が無ければ仮の基準URL） */
export function imageUrl(site, rel) {
  return `${site.siteUrl || FALLBACK_BASE}/${rel}`;
}

const NAV = [
  ['product', 'プロダクト'],
  ['customer-results', '導入事例'],
  ['model', '提携モデル'],
  ['partners', '対象業種'],
  ['partner-guide', '検討ガイド'],
  ['support', 'サポート'],
  ['getting-started', '開始の流れ'],
  ['faq', 'よくある質問'],
];

// ヘッダーは主要な導線だけに絞る（フッターは全項目）
const HEADER_NAV = ['product', 'customer-results', 'partners', 'partner-guide', 'faq'];

function siteHeader(rootRel) {
  const links = () => NAV.filter(([id]) => HEADER_NAV.includes(id)).map(([id, label]) => `<a href="${rootRel}#${id}">${label}</a>`).join('');
  return `<header class="topbar"><div class="wrap nav"><a aria-label="CAREECON Plus 販売パートナープログラム" class="brand" href="${rootRel}#top"><img alt="CAREECON Plus" src="${rootRel}assets/images/careeconplus_logo.webp" width="2048" height="375"><span>販売パートナープログラム</span></a><nav class="nav-right" aria-label="メインナビゲーション">${links()}<a class="btn" href="${rootRel}#request">資料請求 <span aria-hidden="true">↗</span></a></nav><details class="mobile-nav"><summary aria-label="メニューを開閉"><span class="menu-lines" aria-hidden="true">☰</span><span>メニュー</span></summary><nav aria-label="モバイルナビゲーション">${links()}</nav></details></div></header>`;
}

function siteFooter(rootRel) {
  return `<footer class="site-footer"><div class="wrap"><div class="footer-main"><div class="footer-brand"><a class="footer-logo" href="${rootRel}#top" aria-label="CAREECON Plus 販売パートナープログラム トップへ"><img src="${rootRel}assets/images/careeconplus_logo.webp" alt="CAREECON Plus" width="2048" height="375" loading="lazy"><span>販売パートナープログラム</span></a><p class="footer-company">運営会社：<a href="https://branu.jp/" target="_blank" rel="noopener noreferrer">BRANU株式会社<span class="visually-hidden">（新しいタブで開きます）</span></a></p><p class="footer-vision">建設業界をテクノロジーでアップデートする。</p><p class="footer-note">建設会社の方は <a href="https://careecon-plus.com/">CAREECON Plus 製品サイト</a> をご覧ください。</p></div><nav class="footer-nav" aria-label="フッターナビゲーション"><a href="${rootRel}#partner-guide">パートナー検討ガイド</a>${NAV.filter(([id]) => id !== 'partner-guide').map(([id, label]) => `<a href="${rootRel}#${id}">${label}</a>`).join('')}<a href="${rootRel}blog/">ガイド一覧</a></nav><div class="footer-contact"><p>パートナー制度について</p><a class="btn" href="${rootRel}#request">資料を請求する <span aria-hidden="true">→</span></a><small>担当者より個別にご案内します。</small></div></div><div class="footer-bottom"><a href="${PRIVACY_URL}" target="_blank" rel="noopener noreferrer">プライバシーポリシー<span class="visually-hidden">（新しいタブで開きます）</span></a><a class="footer-to-top" href="${rootRel}#top">ページ上部へ <span aria-hidden="true">↑</span></a><small>© BRANU Inc. All Rights Reserved.</small></div></div></footer>`;
}

const TOP_SCRIPT = `<style>body:not(.page-home){scroll-behavior:auto}html{scroll-behavior:auto}</style>
<script>(function(){try{var n=performance.getEntriesByType('navigation')[0];if(n&&n.type==='back_forward')return;if('scrollRestoration' in history)history.scrollRestoration='manual';function top(){if(!location.hash)window.scrollTo({top:0,left:0,behavior:'instant'})}top();document.addEventListener('DOMContentLoaded',top);window.addEventListener('load',top)}catch(e){}})();</script>`;

function layout({ site, rootRel, title, description, canonicalRel, ogImage, ogType = 'website', jsonld = [], noindex = false, body, bodyClass = '', scripts = '', extraCss = [], headMeta = '' }) {
  const canonical = canonicalRel !== undefined ? absUrl(site, canonicalRel) : '';
  const ld = jsonld.length ? `<script type="application/ld+json">\n${jsonForScript(jsonld.length === 1 ? jsonld[0] : { '@context': 'https://schema.org', '@graph': jsonld.map((j) => { const { '@context': _c, ...rest } = j; return rest; }) })}\n</script>` : '';
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${headMeta}<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#244EFF">
${noindex ? '<meta name="robots" content="noindex,follow">\n' : ''}${canonical ? `<link rel="canonical" href="${esc(canonical)}">\n<link rel="alternate" type="application/rss+xml" title="${esc(SITE_NAME)} ガイド" href="${esc(absUrl(site, 'feed.xml'))}">\n` : ''}<link rel="icon" href="${rootRel}assets/images/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="${rootRel}assets/images/favicon-32.png">
<link rel="apple-touch-icon" href="${rootRel}assets/images/apple-touch-icon.png">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${esc(SITE_NAME)}">
<meta property="og:locale" content="ja_JP">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
${canonical ? `<meta property="og:url" content="${esc(canonical)}">\n` : ''}<meta property="og:image" content="${esc(ogImage)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(ogImage)}">
${ld}
<link rel="stylesheet" href="${rootRel}assets/css/style.css">
<link rel="stylesheet" href="${rootRel}assets/css/guide.css">
<link rel="stylesheet" href="${rootRel}assets/css/fonts.css">
${extraCss.map((f) => `<link rel="stylesheet" href="${rootRel}assets/css/${f}">`).join('\n')}
${JUICER_TAG}
${gaTag(site.gaId)}
${clarityTag(site.clarityId)}
${TOP_SCRIPT}
</head>
<body class="${bodyClass}">
${siteHeader(rootRel)}
${body}
${siteFooter(rootRel)}
<script src="${rootRel}assets/js/main.js" defer></script>
${scripts}
</body>
</html>
`;
}

function ctaBand(rootRel) {
  return `<section class="cta-band" aria-labelledby="cta-title">
  <p class="cta-title" id="cta-title">CAREECON Plus の販売パートナーを募集しています</p>
  <p class="cta-lead">建設業界の知識がなくても大丈夫。本部が営業から導入まで伴走します。</p>
  <a class="btn btn-primary btn-lg" href="${rootRel}#request">パートナー資料を請求する</a>
</section>`;
}

function tagList(meta, max = Infinity) {
  const items = [...(meta.category ? [`<li class="chip chip-cat">${esc(meta.category)}</li>`] : []), ...meta.tags.filter((t) => t !== meta.category).map((t) => `<li class="chip">${esc(t)}</li>`)].slice(0, max);
  return items.length ? `<ul class="chips">${items.join('')}</ul>` : '';
}

function card(meta, rootRel, level = 2, { compact = false } = {}) {
  const href = `${rootRel}blog/${meta.slug}/`;
  const thumb = meta.coverFile ? `<a class="card-thumb" href="${href}" tabindex="-1" aria-hidden="true"><img src="${rootRel}blog/${meta.slug}/${esc(meta.coverFile)}" alt="" loading="lazy" decoding="async"${meta.coverW && meta.coverH ? ` width="${meta.coverW}" height="${meta.coverH}"` : ''}></a>` : '';
  return `<li class="card">
  ${thumb}
  <div class="card-body">
    <p class="meta">${compact && meta.modified && ymdJst(meta.modified) !== ymdJst(meta.published) ? `<time datetime="${ymdJst(meta.modified)}">更新 ${jaDate(meta.modified)}</time>` : `<time datetime="${ymdJst(meta.published)}">${jaDate(meta.published)}</time>`}</p>
    <h${level} class="card-title"><a href="${href}">${esc(meta.title)}</a></h${level}>
    <p class="card-desc">${esc(meta.description)}</p>
    ${tagList(meta, compact ? 2 : Infinity)}
  </div>
</li>`;
}

export function blogIndexPage({ site, articles }) {
  const rootRel = '../';
  const title = `パートナー検討ガイド｜${SITE_NAME}`;
  const description = '提案の進め方や提携前の確認事項など、販売パートナーを検討するための情報をご紹介します。CAREECON Plus 販売パートナープログラムのガイドです。';
  const known = new Set(GROUP_ORDER.map(([g]) => g));
  const groups = GROUP_ORDER.map(([name, lead]) => ({ name, lead, items: articles.filter((a) => a.group === name) }));
  const rest = articles.filter((a) => !known.has(a.group));
  if (rest.length) groups.push({ name: 'その他', lead: '', items: rest });
  const shown = groups.filter((g) => g.items.length);
  const nav = shown.length > 1
    ? `<nav class="guide-jump" aria-label="テーマ別に探す"><p class="guide-jump-title">テーマ別に探す</p><ul>${shown.map((g, i) => `<li><a href="#${groupAnchor(g.name)}"><span class="gj-num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><span class="gj-body"><span class="gj-name">${esc(g.name)}</span>${g.lead ? `<span class="gj-lead">${esc(g.lead)}</span>` : ''}</span><span class="gj-count">${g.items.length}<small>本</small></span></a></li>`).join('')}</ul></nav>`
    : '';
  const INITIAL = 6; // 各テーマで最初に見せる記事数。残りは折りたたみ（HTMLには全件を残す）
  const cardsOf = (items) => items.map((a) => card(a, rootRel, 3, { compact: true })).join('\n');
  const section = (g) => {
    const head = g.items.slice(0, INITIAL);
    const more = g.items.slice(INITIAL);
    return `<section class="guide-section" aria-labelledby="${groupAnchor(g.name)}"><h2 class="guide-section-title" id="${groupAnchor(g.name)}">${esc(g.name)}<span class="guide-section-count">${g.items.length}本</span></h2>${g.lead ? `<p class="guide-section-lead">${esc(g.lead)}</p>` : ''}<ul class="cards">\n${cardsOf(head)}\n</ul>${more.length ? `<details class="guide-more"><summary><span class="gm-open">このテーマの記事をすべて見る（残り${more.length}本）</span><span class="gm-close">閉じる</span></summary><ul class="cards">\n${cardsOf(more)}\n</ul></details>` : ''}</section>`;
  };
  // 新着・更新: 公開日・更新日のうち新しい方で並べた上位5件
  const latestAt = (a) => (a.modified && a.modified > a.published ? a.modified : a.published);
  const latest = [...articles].sort((a, b) => latestAt(b) - latestAt(a)).slice(0, 5);
  const latestHtml = latest.length
    ? `<section class="guide-latest" aria-labelledby="guide-latest-title"><h2 id="guide-latest-title" class="guide-latest-title">新着・更新の記事</h2><ul>${latest.map((a) => `<li><time datetime="${ymdJst(latestAt(a))}">${jaDate(latestAt(a))}${a.modified && a.modified > a.published ? '<span class="gl-tag">更新</span>' : '<span class="gl-tag gl-new">新着</span>'}</time><a href="${rootRel}blog/${a.slug}/">${esc(a.title)}</a></li>`).join('')}</ul></section>`
    : '';
  const list = articles.length
    ? latestHtml + nav + shown.map(section).join('\n')
    : '<p class="empty">記事を準備中です。公開までしばらくお待ちください。</p>';
  const body = `<main class="container">
  <nav class="breadcrumb" aria-label="パンくずリスト"><a href="${rootRel}">ホーム</a><span aria-hidden="true">›</span><span aria-current="page">パートナー検討ガイド</span></nav>
  <h1 class="page-title">パートナー検討ガイド</h1>
  <p class="page-lead">提案の進め方や提携前の確認事項など、販売パートナーを検討するための情報をご紹介します。</p>
  ${list}
</main>
${ctaBand(rootRel)}`;
  const jsonld = [
    {
      '@context': 'https://schema.org',
      '@type': 'Blog',
      name: title,
      description,
      inLanguage: 'ja',
      publisher: ORG,
      ...(site.siteUrl ? { url: absUrl(site, 'blog/') } : {}),
      blogPost: articles.slice(0, 20).map((a) => ({
        '@type': 'BlogPosting',
        headline: a.title,
        datePublished: a.published.toISOString(),
        ...(site.siteUrl ? { url: absUrl(site, `blog/${a.slug}/`) } : {}),
      })),
    },
  ];
  return layout({ site, rootRel, title, description, canonicalRel: 'blog/', ogImage: imageUrl(site, 'assets/images/og-image.jpg'), jsonld, noindex: articles.length === 0, body, bodyClass: 'page-blog', scripts: `<script src="${rootRel}assets/js/cta-track.js" defer></script>` });
}

export function articlePage({ site, article, html, headings, related }) {
  const rootRel = '../../';
  const title = article.seoTitle || `${article.title}｜${SITE_NAME}`;
  const description = truncate(article.description || article.fallbackDescription || article.title, 120);
  const rel = `blog/${article.slug}/`;
  const ogImage = article.coverFile ? imageUrl(site, `${rel}${article.coverFile}`) : article.ogFile ? imageUrl(site, `${rel}${article.ogFile}`) : imageUrl(site, 'assets/images/og-image.jpg');

  const toc = headings.filter((h) => h.level === 2);
  const tocHtml = toc.length >= 3
    ? `<nav class="toc" aria-label="目次"><p class="toc-title">目次</p><ol>${toc.map((h) => `<li><a href="#${h.id}">${esc(h.text)}</a></li>`).join('')}</ol></nav>`
    : '';
  const cover = article.coverFile
    ? `<figure class="cover"><img src="${esc(article.coverFile)}" alt=""${article.coverW && article.coverH ? ` width="${article.coverW}" height="${article.coverH}"` : ''} decoding="async" fetchpriority="high"></figure>`
    : '';
  const relatedHtml = related.length
    ? `<section class="related" aria-labelledby="related-title"><h2 id="related-title">あわせて読みたい記事</h2><ul class="cards">\n${related.map((a) => card(a, rootRel)).join('\n')}\n</ul><p class="related-more">${article.group ? `<a href="${rootRel}blog/#${groupAnchor(article.group)}">「${esc(article.group)}」の記事をすべて見る <span aria-hidden="true">→</span></a>` : ''}<a href="${rootRel}blog/">パートナー検討ガイドの記事一覧 <span aria-hidden="true">→</span></a></p></section>`
    : '';

  const hubs = article.category === AGENCY_HUB_CATEGORY ? AGENCY_HUB_LINKS.filter(([slug]) => slug !== article.slug) : [];
  const hubHtml = hubs.length
    ? `<aside class="hub-links" aria-labelledby="hub-links-title"><p class="hub-links-title" id="hub-links-title">代理店・販売パートナーを比べて検討している方へ</p><ul>${hubs.map(([slug, label]) => `<li><a href="../${slug}/">${esc(label)}</a></li>`).join('')}</ul></aside>`
    : '';

  const body = `<main class="container">
  <nav class="breadcrumb" aria-label="パンくずリスト"><a href="${rootRel}">ホーム</a><span aria-hidden="true">›</span><a href="../">パートナー検討ガイド</a><span aria-hidden="true">›</span><span aria-current="page">${esc(truncate(article.title, 40))}</span></nav>
  <article class="article">
    <header class="article-header">
      <p class="meta"><time datetime="${ymdJst(article.published)}">${jaDate(article.published)}</time>${ymdJst(article.modified) !== ymdJst(article.published) ? `<span class="meta-sep">・</span>更新 <time datetime="${ymdJst(article.modified)}">${jaDate(article.modified)}</time>` : ''}</p>
      <h1>${esc(article.title)}</h1>
      ${tagList(article)}
    </header>
    ${cover}
    ${tocHtml}
    <div class="prose">
${html}
    </div>
    ${hubHtml}
  </article>
  ${relatedHtml}
</main>
${ctaBand(rootRel)}`;

  const posting = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    description,
    inLanguage: 'ja',
    datePublished: article.published.toISOString(),
    dateModified: article.modified.toISOString(),
    image: [ogImage],
    author: ORG,
    publisher: ORG,
    ...(article.tags.length ? { keywords: article.tags.join(', ') } : {}),
    ...(article.category ? { articleSection: article.category } : {}),
    ...(site.siteUrl ? { mainEntityOfPage: { '@type': 'WebPage', '@id': absUrl(site, rel) } } : {}),
  };
  const faq = extractArticleFaq(html);
  const faqLd = faq.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : [];
  const crumbs = site.siteUrl
    ? [{
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${site.siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'パートナー検討ガイド', item: absUrl(site, 'blog/') },
          { '@type': 'ListItem', position: 3, name: article.title, item: absUrl(site, rel) },
        ],
      }]
    : [];
  return layout({ site, rootRel, title, description, canonicalRel: rel, ogImage, ogType: 'article', jsonld: [posting, ...crumbs, ...faqLd], body, bodyClass: 'page-article', headMeta: `<meta name="ga-content-group" content="${esc(articleContentGroup(article.category))}">\n`, scripts: `<script src="${rootRel}assets/js/cta-track.js" defer></script>` });
}

/** 固定ページ（プライバシーポリシーなど）。content/pages/*.md から生成 */
export function staticPage({ site, page, html }) {
  const rootRel = '../';
  const title = page.seoTitle || `${page.title}｜${SITE_NAME}`;
  const description = truncate(page.description || page.fallbackDescription || page.title, 120);
  const updated = page.updated ? `<p class="meta">最終改訂：<time datetime="${ymdJst(page.updated)}">${jaDate(page.updated)}</time></p>` : '';
  const body = `<main class="container">
  <nav class="breadcrumb" aria-label="パンくずリスト"><a href="${rootRel}">ホーム</a><span aria-hidden="true">›</span><span aria-current="page">${esc(page.title)}</span></nav>
  <article class="article">
    <header class="article-header">
      <h1>${esc(page.title)}</h1>
      ${updated}
    </header>
    <div class="prose">
${html}
    </div>
  </article>
</main>`;
  return layout({ site, rootRel, title, description, canonicalRel: `${page.slug}/`, ogImage: imageUrl(site, 'assets/images/og-image.jpg'), body, bodyClass: 'page-static' });
}

/** 送信完了ページ（/thanks/）。検索には載せず、フォーム送信後にだけ表示して計測に使う */
export function thanksPage({ site, articles = [] }) {
  const rootRel = '../';
  const title = `お問い合わせありがとうございました｜${SITE_NAME}`;
  const description = 'お問い合わせありがとうございました。担当者より追ってご連絡差し上げます。';
  const latest = articles.slice(0, 3).map((a) => `<li><a href="${rootRel}blog/${a.slug}/">${esc(a.title)}</a></li>`).join('\n');
  const body = `<main class="container thanks">
  <div class="thanks-card" role="status">
    <span class="thanks-mark" aria-hidden="true">✓</span>
    <h1>お問い合わせありがとうございました</h1>
    <p class="thanks-lead">担当者より追ってご連絡差し上げます。</p>
    <div class="thanks-actions"><a class="btn" href="${rootRel}">トップページへ戻る</a></div>
    ${latest ? `<div class="thanks-guide"><p class="thanks-guide-title">連絡を待つ間に読めるガイド</p><ul>\n${latest}\n</ul><p><a href="${rootRel}blog/">ガイド記事の一覧を見る →</a></p></div>` : ''}
  </div>
</main>`;
  // フォーム送信直後の1回だけ、GA4に generate_lead を送る（直接アクセス・再読み込みでは送らない）
  const scripts = `<script>(function(){try{var t=sessionStorage.getItem('careecon_lead');if(!t)return;sessionStorage.removeItem('careecon_lead');var f=null;try{f=sessionStorage.getItem('careecon_from');sessionStorage.removeItem('careecon_from');}catch(e){}var p={form_type:t};if(f)p.lead_source_article=f;if(window.gtag)window.gtag('event','generate_lead',p);}catch(e){}})();</script>`;
  return layout({ site, rootRel, title, description, canonicalRel: 'thanks/', ogImage: imageUrl(site, 'assets/images/og-image.jpg'), noindex: true, body, bodyClass: 'page-thanks', scripts });
}

/** オンライン説明会の申込ページ（/webinar/）。content/webinar.json の内容から生成する */
export function webinarPage({ site, config = {}, now = new Date() }) {
  const rootRel = '../';
  const name = config.title || 'CAREECON Plus 販売パートナー オンライン説明会';
  const title = `${name}｜申込フォーム｜${SITE_NAME}`;
  const lead = config.lead || 'CAREECON Plus の販売パートナー制度について、オンラインでご説明します。';
  const description = truncate(`${name}の申込ページです。提携モデルや本部の支援内容、開始までの流れをオンラインでご説明します。加盟金・初期費用不要。`, 120);
  // start（ISO日時・+09:00付き）がある日程は、開始時刻を過ぎたら除く（ビルド時。表示時にも webinar-form.js が同じ判定をする）
  const sessions = (config.sessions || [])
    .map((s) => ({ label: String(s.label ?? '').trim(), start: s.start ? String(s.start).trim() : '' }))
    .filter((s) => s.label && !(Date.parse(s.start) <= now.getTime()));
  const startAttr = (s) => (Number.isNaN(Date.parse(s.start)) ? '' : ` data-start="${esc(s.start)}"`);
  const agenda = (config.agenda || []).filter((a) => a && a.title);
  // preferredDates（候補日の数。1〜3）を設定すると、日程選択の代わりに「受講希望日 第1〜第3候補」の入力欄を出す（第1候補のみ必須）
  const preferredCount = Math.min(3, Math.max(0, Number(config.preferredDates) || 0));
  const preferredField = preferredCount
    ? `<fieldset class="field wb-preferred"><legend>受講希望日 <span>第1候補は必須</span></legend><p class="wb-preferred-note">ご都合のよい日時を、第${preferredCount}候補までご入力ください。ご希望をもとに、担当者よりメールで開催日時をご案内します。</p>${Array.from({ length: preferredCount }, (_, i) => `<div class="wb-preferred-row"><label for="wb-candidate${i + 1}">第${i + 1}候補${i === 0 ? ' <span>必須</span>' : ' <em>任意</em>'}</label><input type="datetime-local" id="wb-candidate${i + 1}" name="candidate${i + 1}" step="1800" data-candidate${i === 0 ? ' required' : ''}></div>`).join('')}</fieldset>`
    : '';
  const sessionField = preferredCount ? preferredField : sessions.length
    ? `<div class="field"><label for="wb-session">参加希望日程 <span>必須</span></label><select id="wb-session" name="session" required><option value="" selected disabled>選択してください</option>${sessions.map((s) => `<option value="${esc(s.label)}"${startAttr(s)}>${esc(s.label)}</option>`).join('')}</select></div>`
    : '';
  const dateHtml = preferredCount ? '<span>ご希望の日時をお伺いし、担当者よりメールでご案内</span>' : sessions.length ? sessions.map((s) => `<span${startAttr(s)}>${esc(s.label)}</span>`).join('') : '<span>お申し込み後、担当者よりメールでご案内</span>';
  const agendaHtml = agenda.length
    ? `<section class="wb-agenda" aria-labelledby="wb-agenda"><h2 id="wb-agenda"><span>AGENDA</span>説明会の内容</h2><ol>${agenda.map((a) => `<li><b>${esc(a.title)}</b>${a.text ? `<p>${esc(a.text)}</p>` : ''}</li>`).join('')}</ol></section>`
    : '';
  const body = `<main class="page-webinar-main">
  <div class="wb-split">
    <div class="wb-left"><div class="wb-left-in">
      <nav class="wb-crumb" aria-label="パンくずリスト"><a href="${rootRel}">ホーム</a><span aria-hidden="true">/</span><span aria-current="page">オンライン説明会</span></nav>
      <p class="wb-label">ONLINE SEMINAR</p>
      <h1>${esc(name).replace(' オンライン説明会', '<br><em>オンライン説明会</em>')}</h1>
      <p class="wb-lead">${esc(lead)}</p>
      <dl class="wb-spec">
        <div><dt><small>FORMAT</small>開催形式</dt><dd><span>オンライン</span></dd></div>
        <div><dt><small>DATE</small>開催日程</dt><dd data-wb-dates>${dateHtml}</dd></div>
        ${config.duration ? `<div><dt><small>TIME</small>所要時間</dt><dd><span>${esc(config.duration)}</span></dd></div>` : ''}
        <div><dt><small>FOR</small>対象</dt><dd><span>販売パートナーをご検討の企業様</span></dd></div>
      </dl>
      ${agendaHtml}
    </div></div>
    <div class="wb-right"><div class="wb-right-in">
      <div class="form-card webinar-form-card" id="apply">
        <div class="form-tag"><i aria-hidden="true"></i>ENTRY FORM</div>
        <h2>説明会に申し込む</h2>
        <p>必要事項をご入力のうえ、お申し込みください。</p>
        <form class="lead-form" data-webinar-form aria-label="オンライン説明会 申込フォーム" method="post" action="#apply" novalidate>
          <noscript><p>お申し込みにはJavaScriptを有効にしてください。</p></noscript>
          ${sessionField}
          <div class="field"><label for="wb-company">会社名 <span>必須</span></label><input autocomplete="organization" id="wb-company" name="company" placeholder="例）株式会社〇〇商事" required></div>
          <div class="field"><label for="wb-department">部署名 <em>任意</em></label><input autocomplete="organization-title" id="wb-department" name="department" placeholder="例）営業部"></div>
          <div class="field"><label for="wb-position">役職 <span>必須</span></label><input id="wb-position" name="position" placeholder="例）部長" required></div>
          <div class="field"><label for="wb-name">お名前 <span>必須</span></label><input autocomplete="name" id="wb-name" name="name" placeholder="例）山田 太郎" required></div>
          <div class="field"><label for="wb-email">メールアドレス <span>必須</span></label><input autocomplete="email" id="wb-email" name="email" placeholder="example@company.co.jp" required type="email"></div>
          <div class="field"><label for="wb-phone">電話番号 <span>必須</span></label><input autocomplete="tel" id="wb-phone" name="phone" placeholder="例）03-0000-0000" required inputmode="tel" type="tel"></div>
          <div class="field"><label for="wb-question">ご質問・ご要望 <em>任意</em></label><textarea id="wb-question" name="question" rows="3" maxlength="500" placeholder="事前に聞きたいことがあればご記入ください"></textarea></div>
          <label class="consent"><input type="checkbox" name="privacy_consent" required><span><a href="${PRIVACY_URL}" target="_blank" rel="noopener noreferrer">プライバシーポリシー</a>に同意のうえ送信</span></label>
          <button class="btn" type="submit">説明会に申し込む <span class="arrow">→</span></button>
          <p data-form-msg role="alert" hidden></p>
        </form>
      </div>
    </div></div>
  </div>
</main>`;
  const crumbs = site.siteUrl
    ? [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${site.siteUrl}/` },
        { '@type': 'ListItem', position: 2, name, item: absUrl(site, 'webinar/') },
      ] }]
    : [];
  return layout({ site, rootRel, title, description, canonicalRel: 'webinar/', ogImage: imageUrl(site, 'assets/images/og-image.jpg'), jsonld: crumbs, body, bodyClass: 'page-webinar', extraCss: ['webinar.css'], scripts: `<script src="${rootRel}assets/js/webinar-form.js" defer></script>` });
}
