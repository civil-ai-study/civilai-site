// 現場打ボックスカルバート 1連（ハンチつき）の 4D（3D＋施工の順番）モデル
// 出典：近畿農政局の発注図面（公開・PDL1.0）の現場打ボックスカルバート配筋図。外形 3400×2100・部材厚 250・ハンチ 150×150・延長 約1.6m・鉄筋 D13@250
// 図面のボックスは、農地の排水路が道路の下を横断する所（横断工）。図面に無いもの（既設の水路・切り回し・掘削・基礎材・型枠・支保工・埋戻し・土かぶり）は、標準的な施工として仮定した（Claude・2026-12-07）
// 図面座標(mm): X=横断, Y=延長方向, Z=上。GL を Z=0。three.js: x=X, y=Z, z=Y（m）
(function () {
  const mm = v => v / 1000;
  const V = (X, Y, Z) => new THREE.Vector3(mm(X), mm(Z), mm(Y));

  const COVER = 300;            // 土かぶり（仮定）
  const H = 2100, W = 3400, T = 250, HA = 150, L = 10000;   // 延長は10m（図面は約1.6m。オーナー指示で延ばした）
  const ZB = -(COVER + H);      // ボックス底面
  const ZJ = ZB + T + HA;       // 打継目（ハンチの上。仮定）
  const LEAN = 100, GRAV = 200; // 均しコンクリート・基礎材の厚さ（仮定）
  const ZP = ZB - LEAN - GRAV;  // 床付け
  const BOT = W / 2 + 500;      // 掘削の底の半幅（余裕幅 500。仮定）
  const SLOPE = 0.5;            // 掘削の法勾配 1:0.5（仮定）
  const XS = z => BOT + SLOPE * (z - ZP);   // 高さ z での掘削の半幅

  const META = {
    title: '4D施工計画｜排水路ボックス（3D＋工程表）',
    subtitle: '場所打ちボックスカルバート ／ 外形 3.4m×2.1m ／ 延長 10m ／ 工期 90日',
    panelSub: '現場打ボックスカルバート（排水路の横断）',
    footnote: '※ 切り回し・掘削・型枠・埋戻しは標準的な施工を仮定',
    facts: [['ボックスのコンクリート', '約25 m³（延長10m）'], ['鉄筋', 'D13 間隔250'], ['切り回し', 'コルゲートパイプ φ1000（仮定）']],
    assumptions: ['既設の水路（素掘り・底幅2.9m・深さ2.15m）が流れている', 'コルゲートパイプをボックスの脇（翼壁の先から約1.1m）に置いて切り回し、大型土のう（2列×2段）で締切', '延長 10m（図面は約1.6m）', '土かぶり 300', '掘削 余裕幅500・法勾配1:0.5', '基礎材200・均しコンクリート100', '打継目はハンチの上', '翼壁 45°・長さ2m・厚さ300'],
    views: {
      all: { t: [1.5, -1.2, 0], az: -0.7, el: 0.5, d: 27 },
      div: { t: [1.5, -1.2, -1.5], az: -0.45, el: 0.55, d: 19 },
      pit: { t: [0.5, -2.0, 0], az: -0.6, el: 0.55, d: 15 },
      box: { t: [0, -1.5, -0.5], az: -0.5, el: 0.55, d: 12.5 },
      wing: { t: [0.3, -1.6, -5.4], az: -0.95, el: 0.75, d: 10.5 },
    },
    recViews: ['all', 'div', 'div', 'pit', 'box', 'box', 'wing', 'pit', 'all', 'all'],
  };

  // 工程表（バーチャート）の大きな工種。days＝[開始日, 終了日]（工期は仮定。90日＝3ヶ月）。sub は3Dを動かすための内訳（画面には出さない）
  const STAGES = [
    { t: '準備工', days: [0, 5], sub: ['位置出し・丁張り'] },
    { t: '仮設工（切り回し）', days: [5, 15], sub: ['仮排水路の掘削', 'コルゲートパイプの敷設', '締切・水替え'] },
    { t: '掘削工', days: [15, 22], sub: ['掘削', '床付け'] },
    { t: '基礎工', days: [22, 28], sub: ['基礎材', '均しコンクリート'] },
    { t: '躯体工（底版）', days: [28, 42], sub: ['鉄筋組立', '型枠組立', 'コンクリート打設'] },
    { t: '躯体工（側壁・頂版）', days: [42, 64], sub: ['内型枠・支保工', '頂版の型枠', '頂版の鉄筋', '外型枠', 'コンクリート打設', '養生', '脱型'] },
    { t: '翼壁工', days: [64, 72], sub: ['鉄筋組立', '型枠組立', 'コンクリート打設'] },
    { t: '埋戻し工', days: [72, 80], sub: ['下層', '上層', '上部'] },
    { t: '仮設撤去（通水切替）', days: [80, 85], sub: ['締切の撤去・通水', 'パイプの撤去・埋戻し'] },
    { t: '舗装工・完成', days: [85, 90], sub: ['舗装'] },
  ];
  STAGES.forEach(st => { st.d = ''; });

  // ---- 質感（プログラムで作る模様。毎回同じ模様になるよう乱数の種を固定） ----
  function makeTex(w, h, paint, rep = [1, 1]) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    let sd = 12345; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    paint(x, rnd, w, h);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 8; t.encoding = THREE.sRGBEncoding; return t;
  }
  const speckle = (x, rnd, w, h, n, cols, r0, r1) => { for (let i = 0; i < n; i++) { x.fillStyle = cols[Math.floor(rnd() * cols.length)]; x.beginPath(); x.arc(rnd() * w, rnd() * h, r0 + rnd() * (r1 - r0), 0, Math.PI * 2); x.fill(); } };
  const TEX = {};
  TEX.detail = () => TEX._d || (TEX._d = makeTex(256, 256, (x, rnd, w, h) => {   // 地盤：明るい灰に細かい粒（頂点の色と掛け合わせる）
    x.fillStyle = '#e6e6e6'; x.fillRect(0, 0, w, h);
    speckle(x, rnd, w, h, 900, ['rgba(255,255,255,0.35)', 'rgba(150,150,150,0.30)', 'rgba(110,110,110,0.25)'], 0.6, 2.2);
    for (let i = 0; i < 500; i++) { x.strokeStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '120,120,120'},0.25)`; x.lineWidth = 1; const px = rnd() * w, py = rnd() * h; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rnd() - 0.5) * 3, py - 3 - rnd() * 5); x.stroke(); }
  }));
  TEX.concrete = () => TEX._c || (TEX._c = makeTex(256, 256, (x, rnd, w, h) => {   // 打ち上がったばかりのコンクリート：明るく均一な灰色に、ごく薄いむらと細かい気泡
    x.fillStyle = '#c4c2bb'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 60); const a = 0.02 + rnd() * 0.025; g.addColorStop(0, rnd() < 0.5 ? `rgba(150,148,142,${a})` : `rgba(245,244,240,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.save(); x.translate(rnd() * w, rnd() * h); x.fillStyle = g; x.fillRect(-60, -60, 120, 120); x.restore(); }
    speckle(x, rnd, w, h, 350, ['rgba(120,118,112,0.18)', 'rgba(255,255,255,0.15)'], 0.3, 0.9);
  }, [2, 2]));

  const BASE_MATS = {
    concrete: () => new THREE.MeshStandardMaterial({ color: 0xe8e6e0, map: TEX.concrete(), roughness: 0.85 }),
    lean: () => new THREE.MeshStandardMaterial({ color: 0xc9c6bf, map: TEX.concrete(), roughness: 1 }),
    rebar: () => new THREE.MeshStandardMaterial({ color: 0xa0522d, roughness: 0.7, metalness: 0.2 }),
    gravel: () => new THREE.MeshStandardMaterial({ color: 0x7c7c76, roughness: 1 }),
    soil: () => new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 1 }),
    fill: () => new THREE.MeshStandardMaterial({ color: 0x9b7b55, roughness: 1 }),
    wood: () => new THREE.MeshStandardMaterial({ color: 0xc8955a, roughness: 0.9 }),
    timber: () => new THREE.MeshStandardMaterial({ color: 0x9c6b3c, roughness: 0.9 }),
    steel: () => new THREE.MeshStandardMaterial({ color: 0xc3cad2, metalness: 0.55, roughness: 0.38 }),
    stake: () => new THREE.MeshStandardMaterial({ color: 0xff5a36, roughness: 0.6 }),
    bag: () => new THREE.MeshStandardMaterial({ color: 0x2f3236, roughness: 0.85 }),
    mat: () => new THREE.MeshStandardMaterial({ color: 0x5b8fc9, roughness: 0.9 }),
    asphalt: () => new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.9 }),
    line: () => new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.6 }),
  };

  function build(scene) {
    const stageGroups = STAGES.map(() => new THREE.Group());
    const mats = STAGES.map(() => ({}));
    stageGroups.forEach((g, i) => { g.userData.stage = i; scene.add(g); });
    const lin = m => { m.color.convertSRGBToLinear(); return m; };   // 色見本どおりの色にする
    const M = (s, k) => { if (!mats[s][k]) { mats[s][k] = lin(BASE_MATS[k]()); mats[s][k].transparent = true; } return mats[s][k]; };
    let cur = 0, curSub = null;
    const G = () => curSub || stageGroups[cur];
    const stage = n => { cur = n; curSub = null; };
    const sub = (s, lift = 0.35, extra = {}) => { const g = new THREE.Group(); Object.assign(g.userData, { sub: s, lift, baseY: 0 }, extra); stageGroups[cur].add(g); curSub = g; return g; };
    const add = (mesh, g) => { (g || G()).add(mesh); return mesh; };

    function box(X0, Y0, Z0, X1, Y1, Z1, mat, g) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(mm(X1 - X0), mm(Z1 - Z0), mm(Y1 - Y0)), mat);
      m.position.set(mm((X0 + X1) / 2), mm((Z0 + Z1) / 2), mm((Y0 + Y1) / 2)); return add(m, g);
    }
    function tube(A, B, r, mat, g) {
      const a = V(...A), b = V(...B);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(mm(r), mm(r), a.distanceTo(b), 8), mat);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return add(m, g);
    }
    // 断面（X,Z の多角形）を延長方向 Y=-L/2..L/2 に押し出す
    function ext(pts, mat, g, y0 = -L / 2, y1 = L / 2) {
      const s = new THREE.Shape();
      s.moveTo(mm(pts[0][0]), mm(pts[0][1])); pts.slice(1).forEach(p => s.lineTo(mm(p[0]), mm(p[1])));
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: mm(y1 - y0), bevelEnabled: false }), mat);
      m.position.z = mm(y0); return add(m, g);
    }

    // ==== 地盤：高さの網（ハイトフィールド）。工程ごとの形を補間して、掘る・埋めるを見せる ====
    const DB = -2150, DH = 1450, DS = 1.0;        // 既設の水路：底 -2150、底の半幅 1450（ボックスの内幅2900に合わせる）、法 1:1（仮定）
    const ditch = x => Math.min(0, Math.max(DB, DB + (Math.abs(x) - DH) / DS));
    // 翼壁（45°に開く簡単な形。長さ2m・厚さ300・仮定）。内側の線は x = 1450 + (|y| - 5000)
    const WL = 2000, WT = 300, WR = 1450, WY1 = L / 2 + WL / Math.SQRT2;   // 先端の y ≒ 6414
    const wingIn = ay => WR + (ay - L / 2);
    const PX = 4700;   // コルゲートパイプの中心。翼壁の背面の先端(x≒3080)から1m以上離す
    const PIPE = [[0, -12000], [PX, -9000], [PX, 9000], [0, 12000]];   // 切り回しの経路（仮定）
    const segDist = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1]; const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a[0] - u * dx, y - a[1] - u * dy); };
    const groove = (x, y) => { let d = 1e9; for (let i = 0; i < PIPE.length - 1; i++) d = Math.min(d, segDist(x, y, PIPE[i], PIPE[i + 1])); return Math.min(0, Math.max(DB, DB + (d - 600) / 0.5)); };
    const BOTY = WY1 + 500;   // 翼壁の先まで掘る
    const botX = ay => BOT + Math.max(0, Math.min(WL / Math.SQRT2, ay - L / 2));   // 翼壁の所は底を広げる
    const trench = (x, y) => { const ay = Math.abs(y), dx = Math.max(0, Math.abs(x) - botX(ay)), dy = Math.max(0, ay - BOTY); return Math.min(0, ZP + Math.hypot(dx, dy) / SLOPE); };
    const inBox = (x, y) => Math.abs(x) < W / 2 + 100 && Math.abs(y) < L / 2;
    const ZM = (ZP + ZB + H) / 2, ZT = ZB + H;
    const S0 = (x, y) => ditch(x);
    const S1 = (x, y) => Math.min(S0(x, y), groove(x, y));
    // ボックスとパイプの間は、パイプの据付面（水路の底の高さ）で平らな段にする（土を残さない）
    const BENCHY = 8000;
    const bench = (x, y) => (x < 0 || x > PX) ? 0 : Math.min(0, DB + Math.max(0, Math.abs(y) - BENCHY) / SLOPE);
    const S2 = (x, y) => Math.min(S1(x, y), trench(x, y), bench(x, y));
    const endShape = (x, y) => { const ay = Math.abs(y), ax = Math.abs(x); if (ay < L / 2) return 0; if (ay < WY1) return ax <= wingIn(ay) + 10 ? DB : 0; return ditch(x); };   // 翼壁の間は水路、背面は埋戻し
    const after = (x, y, withGroove) => { let h = endShape(x, y); if (withGroove) h = Math.min(h, groove(x, y)); return h; };   // 埋め戻した後の形
    const lift = (lev, top) => (x, y) => inBox(x, y) ? (top ? DB - 50 : S2(x, y)) : Math.max(S2(x, y), Math.min(lev, after(x, y, true)));
    const FINAL = (x, y) => inBox(x, y) ? DB - 50 : after(x, y, false);
    const TSTATES = [[[0, 0], S0], [[1, 0], S1], [[2, 0], S2], [[7, 0], lift(ZM)], [[7, 1], lift(ZT)], [[7, 2], lift(0, true)], [[8, 1], FINAL]];
    const GX0 = -9000, GX1 = 12000, GY0 = -12500, GY1 = 12500, GS = 100, ED = -4200;
    const nx = (GX1 - GX0) / GS + 1, ny = (GY1 - GY0) / GS + 1, NX = nx + 2, NY = ny + 2;
    const hs = TSTATES.map(([, f]) => { const a = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) a[j * nx + i] = f(GX0 + i * GS, GY0 + j * GS); return a; });
    const trenchZone = new Uint8Array(nx * ny), grooveZone = new Uint8Array(nx * ny);
    for (let v = 0; v < nx * ny; v++) { trenchZone[v] = hs[2][v] < hs[1][v] - 1 ? 1 : 0; grooveZone[v] = hs[1][v] < hs[0][v] - 1 ? 1 : 0; }
    const tg = new THREE.BufferGeometry();
    const pos = new Float32Array(NX * NY * 3), col = new Float32Array(NX * NY * 3);
    const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const p = (j * NX + i) * 3; pos[p] = mm(GX0 + cl(i - 1, 0, nx - 1) * GS); pos[p + 2] = mm(GY0 + cl(j - 1, 0, ny - 1) * GS); pos[p + 1] = mm(ED); }
    const idx = [];
    for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1; idx.push(a, c, b, b, c, d); }
    tg.setIndex(idx); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    { const uv = new Float32Array(NX * NY * 2); for (let v = 0; v < NX * NY; v++) { uv[v * 2] = pos[v * 3] / 1.6; uv[v * 2 + 1] = pos[v * 3 + 2] / 1.6; } tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, map: TEX.detail(), roughness: 1, side: THREE.DoubleSide }));
    terrain.receiveShadow = true; scene.add(terrain);
    const C_GRASS = new THREE.Color(0x6f8f45).convertSRGBToLinear(), C_SOIL = new THREE.Color(0x9a7650).convertSRGBToLinear(), C_FILL = new THREE.Color(0xa98a60).convertSRGBToLinear();
    const bf = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1]);
    function setTerrain(k, s, sp) {
      let n = 0; TSTATES.forEach(([at], i) => { if (bf(at, [k, s])) n = i; });
      const at = TSTATES[n][0], e = (at[0] === k && at[1] === s && n > 0) ? 1 - Math.pow(1 - sp, 3) : 1;
      const A = hs[Math.max(0, n - 1)], B = hs[n];
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const v = j * nx + i, h = A[v] + (B[v] - A[v]) * (e === 1 ? 1 : e), p = ((j + 1) * NX + (i + 1)) * 3;
        pos[p + 1] = mm(h);
        const fill = (n >= 3 && trenchZone[v]) || (n >= 6 && grooveZone[v]);
        const c = fill ? C_FILL : h > -40 ? C_GRASS : C_SOIL;
        col[p] = c.r; col[p + 1] = c.g; col[p + 2] = c.b;
      }
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { if (i > 0 && i < NX - 1 && j > 0 && j < NY - 1) continue; const p = (j * NX + i) * 3; col[p] = C_SOIL.r; col[p + 1] = C_SOIL.g; col[p + 2] = C_SOIL.b; }
      tg.attributes.position.needsUpdate = true; tg.attributes.color.needsUpdate = true; tg.computeVertexNormals();
    }
    const preSoil = new THREE.Group(); scene.add(preSoil);

    // ==== 流れる水（模様を時刻でずらす） ====
    const wtex = makeTex(256, 512, (x, rnd, w, h) => {   // 水面：青の濃淡と、流れの向きの細い光の筋
      const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#2a70b0'); g.addColorStop(0.5, '#3a8ad0'); g.addColorStop(1, '#2a70b0'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(16,60,110,${0.08 + rnd() * 0.1})`; x.beginPath(); x.ellipse(rnd() * w, rnd() * h, 20 + rnd() * 40, 50 + rnd() * 90, 0, 0, Math.PI * 2); x.fill(); }
      for (let i = 0; i < 160; i++) { x.strokeStyle = `rgba(190,225,255,${0.18 + rnd() * 0.3})`; x.lineWidth = 0.8 + rnd() * 1.2; const px = rnd() * w, py = rnd() * h, len = 18 + rnd() * 50, bend = (rnd() - 0.5) * 6;
        x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + bend, py + len / 2, px, py + len); x.stroke(); }
    });
    const waterMat = new THREE.MeshStandardMaterial({ map: wtex, transparent: true, opacity: 0.92, roughness: 0.12, metalness: 0.25 });
    const WZ = DB + 250;
    function water(y0, y1, w, g) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-w / 2, 0, y0, w / 2, 0, y0, -w / 2, 0, y1, w / 2, 0, y1].map((v, i) => i % 3 === 1 ? mm(WZ) : mm(v))), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, y0 / 2000, 1, y0 / 2000, 0, y1 / 2000, 1, y1 / 2000]), 2));
      geo.setIndex([0, 2, 1, 1, 2, 3]); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, waterMat); m.receiveShadow = true; return add(m, g);
    }
    const DW = 2 * (DH + (WZ - DB) * DS);   // 水面の幅（水路）

    // ---- 0 準備工
    stage(0);
    sub(0, 0, { instant: true, removeAt: [1, 2] }); water(GY0, GY1, DW);
    sub(0, 0.6, { removeAt: [2, 0] });
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => box(sx * XS(0) - 25, sy * (L / 2 + 800) - 25, 0, sx * XS(0) + 25, sy * (L / 2 + 800) + 25, 500, M(0, 'stake')));

    // ---- 1 仮設工（切り回し）：仮排水路を掘る（地盤が変わる）→ コルゲートパイプ → 締切・水替え
    stage(1);
    sub(0);
    sub(1, 0.9, { removeAt: [8, 1] });
    { const pc = document.createElement('canvas'); pc.width = 4; pc.height = 16; const x = pc.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, 16); gr.addColorStop(0, '#8b949c'); gr.addColorStop(0.5, '#dfe5ea'); gr.addColorStop(1, '#8b949c'); x.fillStyle = gr; x.fillRect(0, 0, 4, 16);
      const pmat = new THREE.MeshStandardMaterial({ color: 0xcfd6dc, metalness: 0.5, roughness: 0.45, transparent: true });
      const PR = 500, PZ = DB + PR;
      for (let i = 0; i < PIPE.length - 1; i++) {
        const a = V(PIPE[i][0], PIPE[i][1], PZ), b = V(PIPE[i + 1][0], PIPE[i + 1][1], PZ), len = a.distanceTo(b);
        const t = new THREE.CanvasTexture(pc); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, len / 0.17);
        const mat = pmat.clone(); mat.map = t; mats[1]['pipe' + i] = mat;
        const m = new THREE.Mesh(new THREE.CylinderGeometry(mm(PR), mm(PR), len, 28, 1, true), mat);
        m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); add(m);
        if (i > 0) { const sph = new THREE.Mesh(new THREE.SphereGeometry(mm(PR), 24, 12), mat); sph.position.copy(a); add(sph); }
      }
    }
    // 大型土のうの締切：上流・下流とも2列×2段で、水路の底から法面まで隙間なく並べる。パイプの上にも積む（パイプは締切を貫く）
    sub(2, 0.6, { removeAt: [8, 0] });
    const pipeD = (x, y) => { let d = 1e9; for (let i = 0; i < PIPE.length - 1; i++) d = Math.min(d, segDist(x, y, PIPE[i], PIPE[i + 1])); return d; };
    const DAM = [10200, 11160], BG = 960, CREST = DB + 1800;
    [-1, 1].forEach(sy => DAM.forEach(yy => { const y = sy * yy;
      for (let xc = -3360; xc <= 3360; xc += BG) {
        let z = pipeD(xc, y) < 500 + 490 ? DB + 1000 : Math.max(DB, ditch(xc));
        do { box(xc - 470, y - 470, z, xc + 470, y + 470, z + 900, M(1, 'bag')); z += 900; } while (z < CREST - 100);
      } }));
    const DAMF = DAM[1] + BG / 2;   // 締切の外側の面
    sub(2, 0, { instant: true, removeAt: [8, 0] }); water(GY0, -DAMF, DW); water(DAMF, GY1, DW);

    // ---- 2 掘削工（地盤の形が変わる）
    stage(2); sub(0); sub(1);

    // ---- 3 基礎工
    const BW = W / 2 + 100;
    stage(3);
    sub(0); box(-BW, -L / 2, ZP, BW, L / 2, ZP + GRAV, M(3, 'gravel'));
    sub(1, 0.2); box(-BW, -L / 2, ZP + GRAV, BW, L / 2, ZB, M(3, 'lean'));

    // ---- 鉄筋（外側の段：表面から60、内側の段：内面から60。段の間 130）
    const XO = W / 2 - 60, XI = W / 2 - T + 60 - 0;   // 外 1640、内 1510
    const ZO0 = ZB + 60, ZO1 = ZB + H - 60, ZI0 = ZB + T - 60, ZI1 = ZB + H - T + 60;
    const RINGS = Array.from({ length: Math.floor((L - 120) / 250) + 1 }, (_, i) => -L / 2 + 60 + i * 250);
    const r = 8;   // 見やすさのため D13 を少し太く描く
    const along = (a, b, step) => { const n = Math.max(1, Math.round(Math.abs(b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };
    function lowerCage(mat) {   // 底版・側壁の鉄筋（輪の下半分＋縦）、配力鉄筋
      RINGS.forEach(y => {
        tube([-XO, y, ZO0], [XO, y, ZO0], r, mat); tube([-XO, y, ZO0], [-XO, y, ZO1], r, mat); tube([XO, y, ZO0], [XO, y, ZO1], r, mat);
        tube([-XI, y, ZI0], [XI, y, ZI0], r, mat); tube([-XI, y, ZI0], [-XI, y, ZI1], r, mat); tube([XI, y, ZI0], [XI, y, ZI1], r, mat);
        [-1, 1].forEach(s => tube([s * XI, y, ZB + T + HA + 80], [s * (W / 2 - T - HA - 80), y, ZI0], r, mat));   // ハンチ筋（下）
      });
      along(-XO, XO, 250).forEach(x => tube([x, -L / 2 + 10, ZO0 + 16], [x, L / 2 - 10, ZO0 + 16], r, mat));
      along(-XI, XI, 250).forEach(x => tube([x, -L / 2 + 10, ZI0 - 16], [x, L / 2 - 10, ZI0 - 16], r, mat));
      [-1, 1].forEach(s => {
        along(ZO0 + 250, ZO1 - 250, 250).forEach(z => tube([s * (XO - 16), -L / 2 + 10, z], [s * (XO - 16), L / 2 - 10, z], r, mat));
        along(ZI0 + 250, ZI1 - 250, 250).forEach(z => tube([s * (XI + 16), -L / 2 + 10, z], [s * (XI + 16), L / 2 - 10, z], r, mat));
      });
    }
    function upperCage(mat) {   // 頂版の鉄筋
      RINGS.forEach(y => {
        tube([-XO, y, ZO1], [XO, y, ZO1], r, mat); tube([-XI, y, ZI1], [XI, y, ZI1], r, mat);
        [-1, 1].forEach(s => tube([s * XI, y, ZB + H - T - HA - 80], [s * (W / 2 - T - HA - 80), y, ZI1], r, mat));   // ハンチ筋（上）
      });
      along(-XO, XO, 250).forEach(x => tube([x, -L / 2 + 10, ZO1 - 16], [x, L / 2 - 10, ZO1 - 16], r, mat));
      along(-XI, XI, 250).forEach(x => tube([x, -L / 2 + 10, ZI1 + 16], [x, L / 2 - 10, ZI1 + 16], r, mat));
    }

    // ---- 4 躯体工（底版）
    const FT = 30;   // 型枠の厚さ（表示用）
    stage(4);
    sub(0, 0.8); lowerCage(M(4, 'rebar'));
    sub(1, 0.5, { removeAt: [5, 0] });
    [-1, 1].forEach(s => box(s > 0 ? W / 2 : -W / 2 - FT, -L / 2, ZB, s > 0 ? W / 2 + FT : -W / 2, L / 2, ZJ, M(4, 'wood')));
    const p1 = sub(2, 0, { grow: true, baseY: mm(ZB) }); p1.position.y = mm(ZB);
    { const m = ext([[-W / 2, ZB], [W / 2, ZB], [W / 2, ZJ], [W / 2 - T, ZJ], [W / 2 - T - HA, ZB + T], [-(W / 2 - T - HA), ZB + T], [-(W / 2 - T), ZJ], [-W / 2, ZJ]], M(4, 'concrete'), p1); m.position.y -= mm(ZB); }

    // ---- 5 躯体工（側壁・頂版）：内型枠・支保工 → 頂版の型枠 → 頂版の鉄筋 → 外型枠 → 打設 → 養生 → 脱型
    // 支保工（仮定）：鋼管の支柱を 横700×縦900 に立て、縦横2方向の水平つなぎと筋かいで固め、上に大引（延長方向）・根太（横断方向）を渡して頂版の型枠を受ける
    stage(5);
    sub(0, 0.6, { removeAt: [5, 6] });
    const XIn = W / 2 - T, ZTop = ZB + H - T;
    [-1, 1].forEach(s => box(s > 0 ? XIn - FT : -XIn, -L / 2, ZJ, s > 0 ? XIn : -XIn + FT, L / 2, ZTop - FT, M(5, 'wood')));
    const SX = [-1050, -350, 350, 1050], SY = Array.from({ length: 11 }, (_, i) => -4500 + i * 900);
    const Z0s = ZB + T, ZOB = ZTop - FT - 200, ZNE = ZTop - FT - 100;   // 床・大引の下端・根太の下端
    SX.forEach(x => SY.forEach(y => tube([x, y, Z0s], [x, y, ZOB], 24, M(5, 'steel'))));   // 支柱
    [Z0s + 450, (Z0s + ZOB) / 2 + 150].forEach(z => {
      SX.forEach(x => tube([x, SY[0], z], [x, SY[SY.length - 1], z], 14, M(5, 'steel')));   // 水平つなぎ（延長方向）
      SY.forEach(y => tube([SX[0], y, z], [SX[SX.length - 1], y, z], 14, M(5, 'steel')));   // 水平つなぎ（横断方向）
    });
    SX.forEach(x => SY.forEach((y, i) => { if (i % 2 === 0 && i < SY.length - 1) tube([x, y, Z0s + 450], [x, SY[i + 1], ZOB - 100], 12, M(5, 'steel')); }));   // 筋かい（延長方向）
    [0, 5, 10].forEach(i => { const y = SY[i]; tube([SX[0], y, Z0s + 450], [SX[1], y, ZOB - 100], 12, M(5, 'steel')); tube([SX[3], y, Z0s + 450], [SX[2], y, ZOB - 100], 12, M(5, 'steel')); });   // 筋かい（横断方向）
    SX.forEach(x => box(x - 50, -L / 2 + 100, ZOB, x + 50, L / 2 - 100, ZNE, M(5, 'timber')));   // 大引
    for (let y = -L / 2 + 150; y < L / 2; y += 450) box(-XIn + FT, y - 30, ZNE, XIn - FT, y + 30, ZTop - FT, M(5, 'timber'));   // 根太
    sub(1, 0.5, { removeAt: [5, 6] });
    box(-XIn, -L / 2, ZTop - FT, XIn, L / 2, ZTop, M(5, 'wood'));   // 頂版の型枠
    sub(2, 0.8); upperCage(M(5, 'rebar'));
    sub(3, 0.5, { removeAt: [5, 6] });
    [-1, 1].forEach(s => box(s > 0 ? W / 2 : -W / 2 - FT, -L / 2, ZJ, s > 0 ? W / 2 + FT : -W / 2, L / 2, ZB + H, M(5, 'wood')));
    const p2 = sub(4, 0, { grow: true, baseY: mm(ZJ) }); p2.position.y = mm(ZJ);
    { const m = ext([[-W / 2, ZJ], [-(W / 2 - T), ZJ], [-(W / 2 - T), ZB + H - T - HA], [-(W / 2 - T - HA), ZB + H - T], [W / 2 - T - HA, ZB + H - T], [W / 2 - T, ZB + H - T - HA], [W / 2 - T, ZJ], [W / 2, ZJ], [W / 2, ZB + H], [-W / 2, ZB + H]], M(5, 'concrete'), p2); m.position.y -= mm(ZJ); }
    sub(5, 0, { instant: true, removeAt: [5, 6] });   // 養生マット
    box(-W / 2 - FT - 20, -L / 2, ZB + H + 5, W / 2 + FT + 20, L / 2, ZB + H + 40, M(5, 'mat'));
    sub(6);

    // ---- 6 翼壁工（4か所。鉄筋 → 型枠 → 打設）
    stage(6);
    const WZ0 = ZP, WZ1 = 50;
    const wpt = (sx, sy, a, b) => [sx * (WR + (a + b) / Math.SQRT2), sy * (L / 2 + (a - b) / Math.SQRT2)];   // a：翼壁の長さ方向、b：背面へ
    function prism(pts, z0, z1, mat) {   // 平面の多角形(X,Y)を高さ z0..z1 に立てる
      const sh = new THREE.Shape(); sh.moveTo(mm(pts[0][0]), mm(-pts[0][1])); pts.slice(1).forEach(p => sh.lineTo(mm(p[0]), mm(-p[1])));
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: mm(z1 - z0), bevelEnabled: false }), mat); m.rotation.x = -Math.PI / 2; m.position.y = mm(z0); return add(m);
    }
    const CORNERS = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
    sub(0, 0.8);
    CORNERS.forEach(([sx, sy]) => [60, WT - 60].forEach(b => {
      for (let a = 60; a < WL; a += 250) tube([...wpt(sx, sy, a, b), WZ0 + 60], [...wpt(sx, sy, a, b), WZ1 - 110], 8, M(6, 'rebar'));
      for (let z = WZ0 + 120; z < WZ1 - 100; z += 250) tube([...wpt(sx, sy, 20, b), z], [...wpt(sx, sy, WL - 20, b), z], 8, M(6, 'rebar'));
    }));
    sub(1, 0.5, { removeAt: [7, 0] });
    CORNERS.forEach(([sx, sy]) => [[-30, 0], [WT, WT + 30]].forEach(([b0, b1]) => prism([wpt(sx, sy, 0, b0), wpt(sx, sy, WL, b0), wpt(sx, sy, WL, b1), wpt(sx, sy, 0, b1)], WZ0, WZ1 + 30, M(6, 'wood'))));
    const pw = sub(2, 0, { grow: true, baseY: mm(WZ0) }); pw.position.y = mm(WZ0);
    CORNERS.forEach(([sx, sy]) => { const m = prism([wpt(sx, sy, 0, 0), wpt(sx, sy, WL, 0), wpt(sx, sy, WL, WT), wpt(sx, sy, 0, WT)], WZ0, WZ1, M(6, 'concrete')); pw.add(m); m.position.y = 0; });

    // ---- 7 埋戻し工（地盤の形が上がる）。ボックスの上は土かぶり300
    stage(7); sub(0); sub(1);
    sub(2, 0.3); box(-W / 2 - 100, -L / 2, ZB + H, W / 2 + 100, L / 2, -4, M(7, 'fill'));

    // ---- 8 仮設撤去（通水切替）：締切を撤去してボックスへ通水 → パイプを撤去して仮排水路を埋め戻す
    stage(8);
    sub(0, 0, { instant: true }); water(GY0, -L / 2, DW); water(-L / 2, L / 2, 2 * (W / 2 - T)); water(L / 2, GY1, DW);
    sub(1);

    // ---- 9 舗装工・完成（ボックスの上を横断する道路。幅7m・仮定）
    stage(9);
    sub(0, 0.3);
    box(GX0, -3500, -4, GX1, 3500, 60, M(9, 'asphalt'));
    [-3200, 3200].forEach(y => box(GX0, y - 75, 60, GX1, y + 75, 66, M(9, 'line')));

    // 時刻で水の模様を流す（1秒に0.5m）
    const tick = t => { wtex.offset.y = -((t * 0.25) % 1); };
    return { stageGroups, mats, preSoil, update: setTerrain, tick };
  }

  window.ConstructionModel = { STAGES, build, META };
})();
