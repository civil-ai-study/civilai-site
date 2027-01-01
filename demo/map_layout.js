/* 地図を使うデモ12ページ共通：地図を画面の主役にする並べ替え（見た目は map_layout.css）。2027-01-01
   題・検索・使い方の切り替えを1行に、案内のリンクは計算書の上、注意書きは下へ、見本のボタンは地図の上に置く */
(() => {
const $ = i => document.getElementById(i), map = $('map'), left = $('left'), right = $('right');
const top = document.createElement('div'); top.id = 'top'; left.prepend(top);
[$('back'), $('bar'), $('mt')].forEach(e => e && top.append(e));
const sf = $('sf');
if (sf) { const b = document.createElement('button'); b.id = 'fbtn'; b.type = 'button'; b.textContent = '地名検索'; b.onclick = () => { if (top.classList.toggle('find')) $('sq').focus() }; $('bar').append(b) }
const foot = document.createElement('div'); foot.id = 'foot'; if ($('nt')) foot.append($('nt')); right.append(foot); if ($('more')) right.prepend($('more'));   // 記事・講習への案内は、計算書の上（2026-12-22 の決まり）
if ($('lg')) map.after($('lg'));
const sp = document.querySelector('#ans span.b');
if (sp) { const a = document.createElement('a'); a.id = 'toSheet'; a.href = '#sheet'; a.textContent = '計算書 ↓'; sp.prepend(a) }
if (!$('ex2') && !$('mk') && $('ex')) { const b = document.createElement('button'); b.id = 'ex2'; b.type = 'button'; b.textContent = '見本で計算する'; b.onclick = () => { const e = $('ex'); if (e) e.click() }; map.append(b); $('cv').addEventListener('pointerup', () => { b.style.display = 'none' }) }
new IntersectionObserver(e => document.body.classList.toggle('past', !e[0].isIntersecting && e[0].boundingClientRect.top < 0)).observe(map);
})();
