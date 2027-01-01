/* 計算デモ8本の共通部品（2027-01-01）。各ページの <script> のあとに読み込む。
   ・距離だけ／面積だけの計測（地図をタップ。計算の入力とは別に動く）
   ・図の画像保存（出典の帯つきPNG）／表のコピー（Excelに貼り付け）／Excel用データ（ページ側の window.EXDATA()）
   ページ側の約束：cv, V, at, toW, latOf, TS, demのタイル名は地理院。window.EXDATA=()=>[{name,head:[],rows:[[]]}] を定義すると
   「Excel用のデータ」に並ぶ。結果が変わったら window.toolsRefresh() を呼ぶ（計算書 #sheet の書き換えは自動で検知）。 */
(() => {
'use strict';
const SLUG = location.pathname.split('/').filter(Boolean).filter(x => x !== 'index.html').pop() || 'demo';
const el = (t, a = {}, ...c) => { const e = document.createElement(t); for (const k in a) k === 'on' ? e.onclick = a[k] : k in e && k !== 'style' ? e[k] = a[k] : e.setAttribute(k, a[k]); e.append(...c); return e };
const hit = n => { try { window.goatcounter && window.goatcounter.count({ path: 'demo-' + SLUG + '-' + n, title: n, event: true }) } catch (_) { } };
const F = (v, d = 1) => Number.isFinite(v) ? v.toLocaleString('ja-JP', { minimumFractionDigits: d, maximumFractionDigits: d }) : '－';
const CREDIT = '地理院タイル（国土地理院）を加工して作成';

document.head.append(el('style', { textContent: `
#mt{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 14px 0;color:#fff;font-size:13px}
#mt button,#mres button,.tb button{font:700 13px "Yu Gothic UI","Meiryo",sans-serif;min-height:36px;padding:5px 12px;border:1px solid #9fb4c7;border-radius:8px;background:#fff;color:#17324d;cursor:pointer}
#mt button[aria-pressed=true]{background:#ffc400;border-color:#ffc400}
#mres{margin:8px 14px 0;padding:10px 12px;border-radius:10px;background:#fff;color:#17324d;font-size:14px;line-height:1.6}
#mres[hidden]{display:none}#mres .v{font-size:22px;font-weight:700}#mres .r{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;align-items:center}
#mres input{width:72px;font-size:16px;min-height:34px}#mres img{width:100%;margin-top:8px;border:1px solid #d5dee6}
#tcv{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1}
.tb{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;margin:6px 0}
#xd{margin:12px 0 14px;font-family:"Yu Gothic UI","Meiryo",sans-serif;padding:10px 12px;border:1px solid #b9c8d5;border-radius:10px;background:#f4f8fb}#xd summary{font-size:15px;font-weight:700;cursor:pointer;min-height:28px;line-height:28px}#xd[open] summary{margin-bottom:4px}
#xd div{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between;padding:6px 0;border-top:1px solid #dbe4eb}#xd summary+div{border-top:0}#xd span.tb{margin:0}
body.measuring #ex2,body.measuring #msg,body.measuring #lg,body.measuring #cond,body.measuring #cond2,body.measuring #threshBar,body.measuring #hctrl,body.measuring #ans,body.measuring #nt{display:none!important}body.measuring #cv{cursor:crosshair}
@media screen and (max-width:700px){#mt button,#mres button,.tb button{min-height:44px;font-size:15px}#mt{font-size:14px}}
@media print{#mt,#mres,.tb,#xd,#tcv{display:none!important}}` }));

/* ---- 持ち出し（コピー・CSV・画像） ---- */
const rowsOf = d => typeof d.rows === 'function' ? d.rows() : d.rows, cnt = d => d.n ?? d.rows.length;
const safe = v => { v = v == null ? '' : typeof v === 'number' ? (Number.isFinite(v) ? String(v) : '') : String(v).replace(/\s+/g, ' ').trim(); return /^\d+\/[\d,]+$/.test(v) ? '="' + v + '"' : v };  // 1/60 が日付になるのを防ぐ
const tsv = d => [...(d.head ? [d.head] : []), ...rowsOf(d)].map(r => r.map(safe).join('\t')).join('\r\n');
const csv = d => '\ufeff' + [...(d.head ? [d.head] : []), ...rowsOf(d)].map(r => r.map(v => { v = safe(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v }).join(',')).join('\r\n');
const save = (blob, name) => { const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) };
const flash = (b, t) => { const o = b.dataset.t || (b.dataset.t = b.textContent); b.textContent = t; clearTimeout(b._t); b._t = setTimeout(() => b.textContent = o, 1800) };
async function copy(d, b) {
  const t = tsv(d); let ok = true;
  try { await navigator.clipboard.writeText(t) } catch (_) { const a = el('textarea', { value: t }); a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove() }
  flash(b, ok ? 'コピーしました' : 'コピーできません'); if (ok) hit('copy');
}
const saveCsv = (d, name) => { save(new Blob([csv(d)], { type: 'text/csv' }), name + '.csv'); hit('csv') };
const fname = s => (SLUG + '_' + s).replace(/[\\/:*?"<>|\s・]+/g, '_').slice(0, 60);
function saveImg(src, w, h, name) {   // 下に出典の帯を足す
  const k = Math.max(1, w / 960), bar = Math.round(26 * k), c = el('canvas', { width: w, height: h + bar }), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h + bar); (Array.isArray(src) ? src : [src]).forEach(s => g.drawImage(s, 0, 0, w, h));
  g.fillStyle = '#44586a'; g.font = Math.round(14 * k) + 'px "Yu Gothic UI","Meiryo",sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText('出典：' + CREDIT, w - 8 * k, h + bar / 2);
  return new Promise(r => c.toBlob(b => { save(b, name + '.png'); hit('png'); r(b.size) }, 'image/png'));
}
const outBtns = (d, name) => { const s = el('span', { className: 'tb' }); const b = el('button', { type: 'button', textContent: 'Excelへコピー' }); b.onclick = () => copy(typeof d === 'function' ? d() : d, b); s.append(b, el('button', { type: 'button', textContent: 'CSV', on: () => saveCsv(typeof d === 'function' ? d() : d, fname(name)) })); return s };

/* ---- 計算書の図と表にボタンを付ける ---- */
function grid(t) {   // rowspan・colspan を展開して、Excelの列をそろえる
  const R = []; [...t.rows].forEach((tr, y) => { R[y] = R[y] || []; let x = 0; [...tr.cells].forEach(c => { while (R[y][x] !== undefined) x++; const i = c.querySelector('input,select'), v = i ? i.value : c.innerText; for (let a = 0; a < c.rowSpan; a++)for (let b = 0; b < c.colSpan; b++) { (R[y + a] = R[y + a] || [])[x + b] = a || b ? '' : v } x += c.colSpan }) });
  const T = R.map(r => Array.from(r, v => v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim())), re = /^([+-]?\d[\d,]*(?:\.\d+)?)\s*(千m³|m³\/s|m³|km²|m²|ha|km|kW|m|%|°|台|本|点)?$/;
  for (let x = 0; x < (T[0] || []).length; x++) {   // 1列の単位がそろっていれば見出しに移し、数値だけにする
    const c = T.slice(1).map(r => re.exec(r[x] || '')), u = [...new Set(c.filter(Boolean).map(m => m[2] || ''))]; if (u.length !== 1) { T.slice(1).forEach((r, i) => { if (c[i] && !c[i][2]) r[x] = +c[i][1].replace(/,/g, '') }); continue }
    if (u[0] && T[0][x] && !/[（(]/.test(T[0][x])) T[0][x] += `（${u[0]}）`; T.slice(1).forEach((r, i) => { if (c[i]) r[x] = +c[i][1].replace(/,/g, '') });
  } return { rows: T };
}
const sheet = document.getElementById('sheet');
function decorate() {
  sheet.querySelectorAll('img,canvas').forEach(im => { if (im._tb || im.closest('.tb,#mres')) return; im._tb = 1; const nm = im.alt || '図'; im.after(el('div', { className: 'tb' }, el('button', { type: 'button', textContent: '図を画像で保存', on: () => saveImg(im, im.naturalWidth || im.width, im.naturalHeight || im.height, fname(nm)) }))) });
  sheet.querySelectorAll('table').forEach(t => { if (t._tb) return; t._tb = 1; const b = el('button', { type: 'button', textContent: '表をExcelへコピー' }); b.onclick = () => copy(grid(t), b); t.before(el('div', { className: 'tb' }, b)) });
  let xs = []; try { xs = (window.EXDATA && window.EXDATA()) || [] } catch (_) { }
  xs = xs.filter(d => d && d.rows && cnt(d)); const key = xs.map(d => d.name + cnt(d)).join('|');
  const ex2 = document.getElementById('ex2'), ex = document.getElementById('ex'); if (ex !== lastEx) { lastEx = ex; tapped = false } if (ex2) ex2.style.display = ex && !tapped ? '' : 'none';
  let x = document.getElementById('xd'); const on = sheet.querySelector('table');
  if (!xs.length || !on) { x && x.remove(); return }
  if (x && x.dataset.k === key && x.parentNode === sheet) return; x && x.remove();
  const open = x ? x.open : xdOpen ?? innerWidth > 1180; x = el('details', { id: 'xd', open }, el('summary', { textContent: 'Excel用のデータ（自社の計算書に貼り付け）' })); x.ontoggle = e => { xdOpen = e.target.open }; x.dataset.k = key;
  xs.forEach((d, i) => x.append(el('div', {}, el('span', { textContent: `${d.name}（${cnt(d).toLocaleString()}行）` }), outBtns(() => (window.EXDATA() || []).filter(q => q && q.rows && cnt(q))[i], d.name))));
  const h = sheet.querySelector('.big') || sheet.querySelector('h2'); h && h.parentNode === sheet ? h.after(x) : sheet.prepend(x);
}
let dt = 0, lastEx = null, tapped = false, xdOpen; const refresh = () => { clearTimeout(dt); dt = setTimeout(decorate, 60) };
if (sheet) { new MutationObserver(refresh).observe(sheet, { childList: true, subtree: true }); refresh() }
window.toolsRefresh = refresh;

/* ---- 距離・面積の計測 ---- */
const lonlat = p => [p[0] * 360 - 180, latOf(p[1])], A = 6378137, E2 = 0.00669438002290;
const MN = lat => { const r = lat * Math.PI / 180, w = Math.sqrt(1 - E2 * Math.sin(r) ** 2); return [A * (1 - E2) / w ** 3 * Math.PI / 180, A / w * Math.cos(r) * Math.PI / 180] };  // 緯度1度・経度1度の長さ（GRS80）
const dist = (p, q) => { const a = lonlat(p), b = lonlat(q), m = MN((a[1] + b[1]) / 2); return Math.hypot((b[1] - a[1]) * m[0], (b[0] - a[0]) * m[1]) };
const plen = (P, close) => { let s = 0; for (let i = 1; i < P.length; i++)s += dist(P[i - 1], P[i]); return close && P.length > 2 ? s + dist(P[P.length - 1], P[0]) : s };
const parea = P => { if (P.length < 3) return 0; const L = P.map(lonlat), m = MN(L.reduce((s, q) => s + q[1], 0) / L.length), o = L[0]; const Q = L.map(q => [(q[0] - o[0]) * m[1], (q[1] - o[1]) * m[0]]); let s = 0; Q.forEach((q, i) => { const n = Q[(i + 1) % Q.length]; s += q[0] * n[1] - n[0] * q[1] }); return Math.abs(s) / 2 };
const cross = P => { const n = P.length, o = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); for (let i = 0; i < n; i++)for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const a = P[i], b = P[(i + 1) % n], c = P[j], d = P[(j + 1) % n]; if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return true } return false };

const LAYERS = [['dem1a_png', 17, '約1m'], ['dem5a_png', 15, '約5m'], ['dem_png', 14, '約10m']], tc = new Map();
const dtile = (l, z, x, y) => { const k = l + z + '/' + x + '/' + y; if (!tc.has(k)) tc.set(k, (async () => { const r = await fetch(`https://cyberjapandata.gsi.go.jp/xyz/${l}/${z}/${x}/${y}.png`).catch(() => null); if (!r || !r.ok) return null; const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), g = new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); return g.getImageData(0, 0, 256, 256).data })()); return tc.get(k) };
async function elevs(W, span) {   // 範囲に合う細かさから順に、9割以上の点で標高がある層を使う
  let best = null; const st = span > 12000 ? 2 : span > 1500 ? 1 : 0;
  for (let i = st; i < 3; i++) {
    const [l, z, nm] = LAYERS[i], S = 256 * 2 ** z; const px = W.map(p => [Math.floor(p[0] * S), Math.floor(p[1] * S)]); const need = new Map(); px.forEach(([x, y]) => need.set((x >> 8) + ',' + (y >> 8), 0));
    const T = new Map(await Promise.all([...need.keys()].map(async k => { const [x, y] = k.split(',').map(Number); return [k, await dtile(l, z, x, y)] })));
    const Z = px.map(([x, y]) => { const d = T.get((x >> 8) + ',' + (y >> 8)); if (!d) return NaN; const p = ((y & 255) * 256 + (x & 255)) * 4, v = d[p] * 65536 + d[p + 1] * 256 + d[p + 2]; return v === 8388608 ? NaN : (v < 8388608 ? v : v - 16777216) * .01 });
    const n = Z.filter(Number.isFinite).length; if (!best || n > best.n) best = { Z, n, nm }; if (n >= W.length * .9) return { Z, n, nm };
  } return best;
}

let mode = '', P = [], prof = null, areaZ = null, drag = -1, tp = null, job = 0, pitch = 0;
const map = document.getElementById('map'), left = document.getElementById('left'); if (!map || !left || typeof cv === 'undefined') return;
if (getComputedStyle(map).position === 'static') map.style.position = 'relative';
const tcv = el('canvas', { id: 'tcv' }); cv.after(tcv);
const bt = (m, t) => el('button', { type: 'button', textContent: t, 'aria-pressed': 'false', 'data-m': m, on: () => setMode(m) });
const mapBtn = el('button', { type: 'button', textContent: '地図を画像で保存', on: () => saveImg([cv, tcv], cv.width, cv.height, fname('地図')) });
const bar = el('div', { id: 'mt', role: 'group' }, bt('', 'この画面の計算'), bt('len', '距離だけ'), bt('area', '面積だけ'), mapBtn), res = el('div', { id: 'mres', hidden: true });
bar.setAttribute('aria-label', '使い方の切り替え');
const anchor = document.getElementById('bar'); anchor ? anchor.after(bar) : left.prepend(bar); map.after(res);

function setMode(m) { mode = m; P = []; prof = areaZ = null; job++; document.body.classList.toggle('measuring', !!m); bar.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === m))); if (m) hit('measure-' + m); show() }
const change = () => { prof = areaZ = null; job++; show() };
function show() {
  res.hidden = !mode; res.textContent = ''; last = ''; if (!mode) return;
  const isA = mode === 'area', n = P.length;
  if (n < (isA ? 3 : 2)) res.append(el('div', { textContent: isA ? `範囲の角を順にタップします（3点以上。いま${n}点）` : `始点から順にタップします（2点以上。いま${n}点）` }));
  else if (isA) { const a = parea(P); res.append(el('div', { className: 'v', textContent: `${F(a, a < 1000 ? 1 : 0)} m²（${F(a / 1e4, 3)} ha）` }), el('div', { textContent: `周長 ${F(plen(P, true))} m／${n}点` + (areaZ ? `／標高 最低${F(areaZ.lo)} m・最高${F(areaZ.hi)} m・平均${F(areaZ.av)} m` : '') })); if (cross(P)) res.append(el('div', { textContent: '範囲の線が交差しています。点を動かすと、面積を正しく計算できます。' })) }
  else { const L = plen(P); res.append(el('div', { className: 'v', textContent: `${F(L)} m` + (L >= 1000 ? `（${F(L / 1000, 3)} km）` : '') }), el('div', { textContent: '水平距離' + (prof ? `／始点 ${F(prof.z0)} m・終点 ${F(prof.z1)} m・高低差 ${F(prof.z1 - prof.z0)} m・平均勾配 ${F((prof.z1 - prof.z0) / prof.L * 100)}%` : `／${n}点`) })) }
  const r = el('div', { className: 'r' }); res.append(r);
  if (n) r.append(el('button', { type: 'button', textContent: '1点戻す', on: () => { P.pop(); change() } }), el('button', { type: 'button', textContent: '消去', on: () => { P = []; change() } }));
  if (n >= (isA ? 3 : 2)) {
    const i = el('input', { type: 'number', min: '1', step: '1', value: String(pitch || auto()) }); i.onchange = () => { pitch = Math.max(1, +i.value || 0); if (prof || areaZ) run() };
    const b = el('button', { type: 'button', textContent: isA ? '標高も取得' : '縦断図を作成', on: () => run() }); r.append(b, el('label', {}, '間隔 ', i, ' m'));
    res.append(el('div', { className: 'r' }, el('span', { textContent: '座標と値' }), outBtns(ptsData, isA ? '面積' : '距離')));
  }
  if (prof) { const im = el('img', { src: prof.url, alt: '計測した線の縦断図' }); res.append(im, el('div', { className: 'r' }, el('button', { type: 'button', textContent: '図を画像で保存', on: () => saveImg(im, im.naturalWidth, im.naturalHeight, fname('縦断図')) }), el('span', { textContent: `距離と標高（${prof.rows.length}点・${prof.nm}の標高データ）` }), outBtns(() => ({ head: ['距離_m', '標高_m', '緯度', '経度'], rows: prof.rows }), '距離と標高'))) }
  if (areaZ) res.append(el('div', { className: 'r' }, el('span', { textContent: `格子の標高（${areaZ.rows.length}点・${areaZ.nm}の標高データ）` }), outBtns(() => ({ head: ['東西_m', '南北_m', '標高_m', '緯度', '経度'], rows: areaZ.rows }), '格子の標高')));
}
const ptsData = () => { let s = 0; const isA = mode === 'area'; const rows = P.map((p, i) => { const q = lonlat(p), d = i ? dist(P[i - 1], p) : 0; s += d; return [i + 1, +q[1].toFixed(7), +q[0].toFixed(7), +d.toFixed(2), +s.toFixed(2)] }); if (isA) rows.push(['面積_m2', +parea(P).toFixed(1), '', '周長_m', +plen(P, true).toFixed(2)]); return { head: ['点', '緯度', '経度', '区間距離_m', '累加距離_m'], rows } };
const nice = v => { for (const s of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]) if (s >= v) return s; return 2000 };
const auto = () => mode === 'area' ? nice(Math.sqrt(parea(P) / 900)) : nice(plen(P) / 200);
async function run() {
  const my = ++job, isA = mode === 'area', s = pitch || auto(); hit(isA ? 'area-elev' : 'profile');
  const wait = el('div', { textContent: '標高データを取得しています…' }); res.append(wait);
  try {
    if (isA) {
      const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = dist([x0, (y0 + y1) / 2], [x1, (y0 + y1) / 2]), h = dist([x0, y0], [x0, y1]);
      const nx = Math.floor(w / s) + 1, ny = Math.floor(h / s) + 1; if (nx * ny > 60000) throw Error('間隔を大きくしてください（点が多すぎます）');
      const W = [], XY = []; for (let j = 0; j < ny; j++)for (let i = 0; i < nx; i++) { const q = [x0 + (x1 - x0) * i * s / w, y1 - (y1 - y0) * j * s / h]; let c = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++)if ((P[a][1] > q[1]) !== (P[b][1] > q[1]) && q[0] < (P[b][0] - P[a][0]) * (q[1] - P[a][1]) / (P[b][1] - P[a][1]) + P[a][0]) c = !c; if (c) { W.push(q); XY.push([i * s, j * s]) } }
      if (!W.length) throw Error('間隔を小さくしてください'); const e = await elevs(W, Math.max(w, h)); if (my !== job) return; const ok = e.Z.filter(Number.isFinite); if (!ok.length) throw Error('この範囲の標高データがありません');
      areaZ = { nm: e.nm, lo: ok.reduce((a, b) => Math.min(a, b)), hi: ok.reduce((a, b) => Math.max(a, b)), av: ok.reduce((a, b) => a + b, 0) / ok.length, rows: W.map((q, i) => { const g = lonlat(q); return [...XY[i], Number.isFinite(e.Z[i]) ? +e.Z[i].toFixed(2) : '', +g[1].toFixed(7), +g[0].toFixed(7)] }) };
    } else {
      const L = plen(P), D = []; if (L / s > 20000) throw Error('間隔を大きくしてください（点が多すぎます）'); for (let d = 0; d < L - 1e-6; d += s)D.push(d); D.push(L);
      let k = 1, a = 0, b = dist(P[0], P[1]); const W = D.map(d => { while (d > b && k < P.length - 1) { a = b; k++; b += dist(P[k - 1], P[k]) } const t = b > a ? Math.min(1, (d - a) / (b - a)) : 0; return [P[k - 1][0] + (P[k][0] - P[k - 1][0]) * t, P[k - 1][1] + (P[k][1] - P[k - 1][1]) * t] });
      const e = await elevs(W, L); if (my !== job) return; if (!e.n) throw Error('この線の標高データがありません');
      prof = { L, nm: e.nm, z0: e.Z[0], z1: e.Z[e.Z.length - 1], rows: D.map((d, i) => { const g = lonlat(W[i]); return [+d.toFixed(2), Number.isFinite(e.Z[i]) ? +e.Z[i].toFixed(2) : '', +g[1].toFixed(7), +g[0].toFixed(7)] }) }; prof.url = drawProf(D, e.Z, L);
    } show();
  } catch (e) { if (my === job) wait.textContent = e.message || '標高データを取得できませんでした' }
}
function drawProf(D, Z, L) {
  const sm = innerWidth < 700, w = sm ? 760 : 1200, h = sm ? 520 : 560, c = el('canvas', { width: w, height: h }), g = c.getContext('2d'), ok = Z.filter(Number.isFinite), lo = Math.min(...ok), hi = Math.max(...ok), st = nice1((hi - lo || 1) / 5), b0 = Math.floor(lo / st) * st, b1 = Math.max(b0 + st, Math.ceil(hi / st) * st), x = d => 110 + d / L * (w - 150), y = z => h - 80 - (z - b0) / (b1 - b0) * (h - 130);
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.font = '22px "Yu Gothic UI","Meiryo",sans-serif'; g.strokeStyle = '#d5dee6'; g.fillStyle = '#17324d'; g.lineWidth = 1;
  g.textAlign = 'right'; g.textBaseline = 'middle'; for (let z = b0; z <= b1 + 1e-6; z += st) { g.beginPath(); g.moveTo(110, y(z)); g.lineTo(w - 40, y(z)); g.stroke(); g.fillText(st < 1 ? z.toFixed(1) : z.toFixed(0), 100, y(z)) }
  const sx = nice1(L / (sm ? 4 : 6)); g.textAlign = 'center'; g.textBaseline = 'top'; for (let d = 0; d <= L; d += sx) { g.beginPath(); g.moveTo(x(d), y(b0)); g.lineTo(x(d), y(b1)); g.stroke(); g.fillText(d.toLocaleString('ja-JP'), x(d), h - 72) }
  g.fillText('水平距離（m）', w / 2, h - 38); g.textAlign = 'left'; g.fillText('標高（m）', 12, 12); g.beginPath(); let up = 0; D.forEach((d, i) => { if (!Number.isFinite(Z[i])) { up = 0; return } up ? g.lineTo(x(d), y(Z[i])) : g.moveTo(x(d), y(Z[i])); up = 1 }); g.strokeStyle = '#1f78b4'; g.lineWidth = 4; g.stroke(); return c.toDataURL('image/png');
}
const nice1 = v => { const e = 10 ** Math.floor(Math.log10(v)); for (const m of [1, 2, 5, 10]) if (m * e >= v) return m * e; return 10 * e };

/* 地図の操作：計測中だけ、タップを計測の点にする。移動・拡大は元の処理のまま */
const scr = p => { const r = cv.getBoundingClientRect(), S = TS * 2 ** V.z; return [r.width / 2 + (p[0] - V.c[0]) * S, r.height / 2 + (p[1] - V.c[1]) * S] };
const o = { d: cv.onpointerdown, m: cv.onpointermove, u: cv.onpointerup, b: cv.ondblclick }; let live = 0;
cv.onpointerdown = e => {
  if (!mode) return o.d(e); live++;
  if (live === 1) { const r = cv.getBoundingClientRect(), X = e.clientX - r.left, Y = e.clientY - r.top, R = e.pointerType === 'mouse' ? 11 : 24; let bd = R; P.forEach((p, i) => { const q = scr(p), l = Math.hypot(q[0] - X, q[1] - Y); if (l < bd) { bd = l; drag = i } }); if (drag >= 0) { cv.setPointerCapture(e.pointerId); return } tp = { x: e.clientX, y: e.clientY, ok: 1 } } else if (tp) tp.ok = 0;
  if (drag >= 0) return; o.d(e); if (typeof dn !== 'undefined' && dn && dn.m === 3) dn.m = 0; if (typeof dragHit !== 'undefined') dragHit = null;
};
cv.onpointermove = e => { if (!mode) return o.m(e); if (drag >= 0) { P[drag] = at(e); change(); return } if (tp && Math.hypot(e.clientX - tp.x, e.clientY - tp.y) > (e.pointerType === 'mouse' ? 5 : 10)) tp.ok = 0; o.m(e) };
cv.onpointerup = e => {
  if (!mode) return o.u(e); live = Math.max(0, live - 1); if (drag >= 0) { if (!live) drag = -1; return }
  if (typeof dn !== 'undefined' && dn && !dn.m) dn.m = 1; o.u(e);
  if (!live && tp) { const t = tp; tp = null; if (!t.ok) return; const w = at(e), q = P.length && scr(P[P.length - 1]), z = scr(w); if (q && Math.hypot(q[0] - z[0], q[1] - z[1]) < 4) return; P.push(w); change() }
};
const oc = cv.onpointercancel; cv.onpointercancel = e => { if (mode) { live = 0; drag = -1; tp = null } if (oc) oc(e); else if (mode) { try { if (typeof dn !== 'undefined' && dn && !dn.m) dn.m = 1; o.u(e) } catch (_) { } } };
cv.ondblclick = e => { if (mode) { e.preventDefault(); return } if (o.b) o.b(e) };
let last = ''; (function loop() {
  requestAnimationFrame(loop); const k = [V.z, V.c, cv.width, cv.height, mode, P.length, P[drag]].join(); if (k === last) return; last = k;
  tcv.width = cv.width; tcv.height = cv.height; const g = tcv.getContext('2d'), d = cv.width / (cv.getBoundingClientRect().width || 1); if (!mode || !P.length) return; const Q = P.map(p => scr(p).map(v => v * d));
  g.beginPath(); Q.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); if (mode === 'area' && Q.length > 2) { g.closePath(); g.fillStyle = 'rgba(210,36,26,.18)'; g.fill() } g.lineJoin = 'round'; g.lineWidth = 7 * d; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = 3.5 * d; g.strokeStyle = '#d2241a'; g.stroke();
  Q.forEach(q => { g.beginPath(); g.arc(q[0], q[1], 7 * d, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3 * d; g.strokeStyle = '#d2241a'; g.stroke() });
})();
cv.addEventListener('pointerup', () => { if (!mode) { tapped = true; refresh() } });
const areaText = q => { const a = parea(q); return a < 1e4 ? `${F(a, 0)} m²` : `${F(a, 0)} m²（${F(a / 1e4, 2)} ha）` };
window.__tools = { areaText, areaOf: parea, lenOf: plen, setMode, pts: () => P, len: () => plen(P), area: () => parea(P), prof: () => prof, areaZ: () => areaZ, set: q => { P = q.map(a => toW(a[0], a[1])); change() }, run, csv, tsv, grid };
})();
