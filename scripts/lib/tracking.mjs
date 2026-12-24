// 計測タグ（全ページ共通）。LPにはすでに Juicer が直接書かれているため、ブログ側とGAはここから入れる。

/** Juicer（index.html に書かれているものと同一） */
export const JUICER_TAG = '<script src="//kitchen.juicer.cc/?color=kjhwScsDgFI=" async></script>';

/** GA4 の測定ID（G- で始まる）として正しい形か */
export function isValidGaId(id) {
  return /^G-[A-Z0-9]{6,14}$/.test(String(id ?? ''));
}

/**
 * GA4 のコンテンツグループ（content_group）を決める式（ブラウザで評価する）。
 * 記事ページは <meta name="ga-content-group"> の値（記事_パートナー営業 / 記事_建設DX）、それ以外はパスから決める。
 * 週次レポートで「代理店向け記事 → 資料請求」を、建設会社向けの記事と分けて見るために使う。
 */
export const CONTENT_GROUP_JS = `(function(){try{var m=document.querySelector('meta[name="ga-content-group"]');if(m&&m.content)return m.content;var p=location.pathname;if(p==='/'||p==='/index.html')return 'LP';if(/^\\/blog\\/?$/.test(p))return 'ブログ一覧';if(p.indexOf('/webinar')===0)return '説明会';if(p.indexOf('/thanks')===0)return '資料請求完了';}catch(e){}return 'その他';})()`;

/** 記事のカテゴリから、コンテンツグループ名を作る（例: 記事_パートナー営業） */
export function articleContentGroup(category) {
  const c = String(category ?? '').trim();
  return c ? `記事_${c}` : '記事_その他';
}

/** GA4 のタグ。測定IDが未設定・不正なら空文字 */
export function gaTag(id) {
  if (!isValidGaId(id)) return '';
  return `<script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}',{content_group:${CONTENT_GROUP_JS}});</script>`;
}

/** <head> の末尾に計測タグを差し込む（すでに入っているものは重複させない） */
export function injectGa(html, id) {
  const tag = gaTag(id);
  if (!tag) return html;
  if (html.includes('googletagmanager.com/gtag/js')) return html;
  return html.replace('</head>', `<!-- Google Analytics -->\n${tag}\n</head>`);
}

/** Microsoft Clarity のプロジェクトID（英小文字と数字のみ）として正しい形か */
export function isValidClarityId(id) {
  return /^[a-z0-9]{6,16}$/.test(String(id ?? ''));
}

/** Microsoft Clarity のタグ。プロジェクトIDが未設定・不正なら空文字 */
export function clarityTag(id) {
  if (!isValidClarityId(id)) return '';
  return `<script>(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${id}");</script>`;
}

/** <head> の末尾に Clarity を差し込む（すでに入っているものは重複させない） */
export function injectClarity(html, id) {
  const tag = clarityTag(id);
  if (!tag) return html;
  if (html.includes('clarity.ms/tag/')) return html;
  return html.replace('</head>', `<!-- Microsoft Clarity -->\n${tag}\n</head>`);
}
