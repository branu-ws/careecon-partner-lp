/* ブログ記事の「資料請求」リンクのクリックを GA4 に送る（どの記事から資料請求に進んだかを見るため）。
   - cta_click イベント: article_slug / cta_position（band=ページ下部の帯、body=本文中）
   - 記事のスラッグを sessionStorage('careecon_from') に残し、/thanks/ の generate_lead に lead_source_article として付ける */
(function () {
  'use strict';
  var m = location.pathname.match(/\/blog\/([^\/]*)\/?$/);
  var slug = m ? (m[1] || 'blog_index') : '';
  if (!slug) return;
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href*="#request"]') : null;
    if (!a || a.closest('header, footer')) return;
    var pos = a.closest('.cta-band') ? 'band' : 'body';
    try { sessionStorage.setItem('careecon_from', slug); } catch (err) {}
    try { if (window.gtag) window.gtag('event', 'cta_click', { article_slug: slug, cta_position: pos }); } catch (err) {}
  });
})();
