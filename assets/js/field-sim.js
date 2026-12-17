/* =========================================================
   FieldSim – מנוע הסימולציה
   • יוצר שדה חקלאי (1.2 × 0.8 ק"מ, יחידה = מטר)
   • מצייר אותו, מחשב מפת פעילות מכרסמים
   • אלגוריתם אמיתי להמלצה על מיקומי תיבות קינון
   ========================================================= */
(function () {
  const W = 1200, H = 800;            // מטרים
  const CELL = 20;                    // גודל משבצת במפת החום (מ')
  const GW = W / CELL, GH = H / CELL; // 60 × 40
  const ORIGIN = { lat: 32.6652, lon: 35.2585 }; // עמק יזרעאל, ליד נצרת (בקירוב)

  function mulberry(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const gauss = r => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());

  const CROPS = {
    alfalfa: { name: "אספסת", color: "#6c9f45", stripe: "#7db555", rodent: 4 },
    wheat:   { name: "חיטה", color: "#d6b259", stripe: "#e6c877", rodent: 3 },
    corn:    { name: "תירס", color: "#4d873a", stripe: "#5e9b49", rodent: 2 },
    plowed:  { name: "שדה חרוש", color: "#9a7550", stripe: "#7f5f3c", rodent: 0.7 },
    olive:   { name: "מטע זיתים", color: "#b09768", stripe: "#a28a5d", rodent: 1 }
  };
  const SIGN = {
    burrow: { name: "פתח מחילה", short: "מחילה", color: "#d6204f", w: 1 },
    trail:  { name: "שביל תנועה", short: "שביל", color: "#f29a1f", w: 0.6 },
    damage: { name: "נזק אכילה", short: "נזק", color: "#8a4fd6", w: 0.8 },
    stone:  { name: "אבן / צל", short: "מחילה?", color: "#8d8a84", w: 0 }
  };

  /* ---------- יצירת שדה ---------- */
  function generate(seed) {
    const r = mulberry(seed);
    const ph = r() * 6;
    const roadY = x => 38 + 10 * Math.sin(x / 230 + ph);
    const hy = Math.round(430 + (r() - 0.5) * 80);
    const topXs = [Math.round(380 + (r() - 0.5) * 80), Math.round(770 + (r() - 0.5) * 70)];
    const botXs = [Math.round(300 + (r() - 0.5) * 60), Math.round(640 + (r() - 0.5) * 60), Math.round(930 + (r() - 0.5) * 50)];
    const village = { x0: 975, y0: 66, x1: 1188, y1: 250 };

    const pool = ["alfalfa", "wheat", "alfalfa", "wheat", "plowed", "corn", "olive"];
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const parcels = [];
    const tb = [12, ...topXs, 1188], bb = [12, ...botXs, 1188];
    for (let i = 0; i < 3; i++) parcels.push({ x0: tb[i], x1: tb[i + 1], y0: 62, y1: hy, crop: pool[i], dir: r() < 0.5 ? 0 : 1 });
    for (let i = 0; i < 4; i++) parcels.push({ x0: bb[i], x1: bb[i + 1], y0: hy, y1: 790, crop: pool[3 + i], dir: r() < 0.5 ? 0 : 1 });

    // שורות עצים
    const trees = [];
    const segA = r() < 0.5 ? [bb[0], bb[2]] : [bb[1], bb[4]];
    for (let x = segA[0] + 10; x < segA[1] - 5; x += 13 + r() * 6) trees.push({ x, y: hy - 9 + r() * 3, r: 5 + r() * 2.5 });
    const vx = topXs[r() < 0.5 ? 0 : 1];
    for (let y = 80; y < hy - 10; y += 13 + r() * 6) trees.push({ x: vx + 9, y, r: 4.5 + r() * 2.5 });
    for (let i = 0; i < 6; i++) trees.push({ x: village.x0 + r() * (village.x1 - village.x0), y: village.y1 + 8 + r() * 10, r: 5 + r() * 3 });

    // קו חשמל (מכשול!)
    const poles = [];
    const p0 = { x: 60, y: 785 }, p1 = { x: 1150, y: 300 + r() * 80 };
    const n = 10;
    for (let i = 0; i <= n; i++) poles.push({ x: p0.x + (p1.x - p0.x) * i / n, y: p0.y + (p1.y - p0.y) * i / n });

    // מבנים
    const buildings = [];
    for (let i = 0; i < 40 && buildings.length < 11; i++) {
      const w = 16 + r() * 26, h = 12 + r() * 20;
      const x = village.x0 + 8 + r() * (village.x1 - village.x0 - w - 16);
      const y = village.y0 + 10 + r() * (village.y1 - village.y0 - h - 16);
      if (buildings.some(b => x < b.x + b.w + 6 && x + w + 6 > b.x && y < b.y + b.h + 6 && y + h + 6 > b.y)) continue;
      buildings.push({ x, y, w, h, roof: ["#c8663f", "#e9e4da", "#b9b2a6", "#d47a4f"][Math.floor(r() * 4)] });
    }

    const cropAt = (x, y) => { const p = parcels.find(p => x >= p.x0 && x < p.x1 && y >= p.y0 && y < p.y1); return p ? p.crop : null; };
    const inVillage = (x, y, m = 0) => x > village.x0 - m && x < village.x1 + m && y > village.y0 - m && y < village.y1 + m;
    const validSpot = (x, y) => x > 14 && x < W - 14 && y < H - 12 && y > roadY(x) + 22 && !inVillage(x, y, 6);

    // מושבות מכרסמים
    const signs = [];
    let id = 0;
    const colonies = [];
    let guard = 0;
    while (colonies.length < 5 && guard++ < 500) {
      const x = 40 + r() * (W - 80), y = 90 + r() * (H - 130);
      const c = cropAt(x, y);
      if (!c || inVillage(x, y, 40)) continue;
      if (r() > CROPS[c].rodent / 4) continue;
      if (colonies.some(o => Math.hypot(o.x - x, o.y - y) < 170)) continue;
      colonies.push({ x, y, s: 20 + r() * 32, n: Math.round(22 + r() * 42) });
    }
    const addSign = (x, y, type) => {
      if (!validSpot(x, y)) return;
      const s = { id: id++, x, y, type };
      if (type === "stone") s.conf = 0.2 + 0.55 * r();
      else s.conf = 0.58 + 0.41 * Math.pow(r(), 0.6);
      if (type === "trail") { s.a = r() * Math.PI; s.len = 10 + r() * 16; s.bend = (r() - 0.5) * 10; }
      if (type === "damage") { s.rad = 4 + r() * 5; s.rot = r() * Math.PI; }
      signs.push(s);
    };
    const pickType = () => { const q = r(); return q < 0.7 ? "burrow" : q < 0.85 ? "trail" : "damage"; };
    colonies.forEach(c => { for (let i = 0; i < c.n; i++) addSign(c.x + gauss(r) * c.s, c.y + gauss(r) * c.s, pickType()); });
    for (let i = 0; i < 30; i++) addSign(20 + r() * (W - 40), 70 + r() * (H - 80), pickType());
    for (let i = 0; i < 70; i++) addSign(20 + r() * (W - 40), 70 + r() * (H - 80), "stone");

    return { seed, W, H, roadY, hy, topXs, botXs, village, parcels, trees, poles, buildings, signs, colonies,
      home: { x: 46, y: 748 }, cropAt, inVillage };
  }

  /* ---------- ציור השדה ---------- */
  // region (אופציונלי): {x, y, w, h, px} – ציור חלק קטן מהשדה ברזולוציה גבוהה
  function renderWorld(world, S = 2, region) {
    const cv = document.createElement("canvas");
    const g = cv.getContext("2d");
    if (region) {
      cv.width = region.px; cv.height = Math.round(region.px * region.h / region.w);
      g.scale(region.px / region.w, region.px / region.w); g.translate(-region.x, -region.y);
    } else {
      cv.width = W * S; cv.height = H * S;
      g.scale(S, S);
    }
    const r = mulberry(world.seed * 7 + 3);

    g.fillStyle = "#c9b48a"; g.fillRect(0, 0, W, H);

    world.parcels.forEach(p => {
      const c = CROPS[p.crop];
      g.save();
      g.beginPath(); g.rect(p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0); g.clip();
      g.fillStyle = c.color; g.fillRect(p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0);
      const step = p.crop === "plowed" ? 4.5 : p.crop === "corn" ? 7 : p.crop === "wheat" ? 5 : 9;
      if (p.crop !== "olive") {
        g.strokeStyle = c.stripe; g.lineWidth = p.crop === "plowed" ? 1.6 : 1.8; g.globalAlpha = 0.8;
        g.beginPath();
        if (p.dir) for (let x = p.x0; x < p.x1; x += step) { g.moveTo(x, p.y0); g.lineTo(x, p.y1); }
        else for (let y = p.y0; y < p.y1; y += step) { g.moveTo(p.x0, y); g.lineTo(p.x1, y); }
        g.stroke(); g.globalAlpha = 1;
      }
      const area = (p.x1 - p.x0) * (p.y1 - p.y0);
      for (let i = 0; i < area / 55; i++) {
        g.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)";
        g.fillRect(p.x0 + r() * (p.x1 - p.x0), p.y0 + r() * (p.y1 - p.y0), 1 + r() * 3, 1 + r() * 3);
      }
      if (p.crop === "olive") {
        for (let x = p.x0 + 12; x < p.x1 - 6; x += 22) for (let y = p.y0 + 12; y < p.y1 - 6; y += 22) {
          const rr = 5.5 + r() * 2;
          g.fillStyle = "rgba(40,30,10,.28)"; g.beginPath(); g.arc(x + 2.5, y + 2.5, rr, 0, 7); g.fill();
          g.fillStyle = "#62803e"; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill();
          g.fillStyle = "#7d9b52"; g.beginPath(); g.arc(x - 1.5, y - 1.5, rr * 0.55, 0, 7); g.fill();
        }
      }
      g.restore();
    });

    // דרכי עפר
    g.strokeStyle = "#ddcba5"; g.lineWidth = 7; g.lineCap = "butt";
    g.beginPath();
    g.moveTo(0, world.hy); g.lineTo(W, world.hy);
    world.topXs.forEach(x => { g.moveTo(x, 58); g.lineTo(x, world.hy); });
    world.botXs.forEach(x => { g.moveTo(x, world.hy); g.lineTo(x, H); });
    g.stroke();
    g.strokeStyle = "rgba(120,95,60,.25)"; g.lineWidth = 1; g.setLineDash([2, 3]); g.stroke(); g.setLineDash([]);

    // חצר הכפר
    const v = world.village;
    g.fillStyle = "#d3c4a2"; g.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
    world.buildings.forEach(b => {
      g.fillStyle = "rgba(30,20,10,.3)"; g.fillRect(b.x + 3, b.y + 3, b.w, b.h);
      g.fillStyle = b.roof; g.fillRect(b.x, b.y, b.w, b.h);
      g.fillStyle = "rgba(255,255,255,.18)"; g.fillRect(b.x, b.y, b.w, b.h / 2);
    });

    // סימני מכרסמים + אבנים
    world.signs.forEach(s => {
      if (s.type === "burrow") {
        g.fillStyle = "rgba(118,86,50,.8)"; g.beginPath(); g.arc(s.x, s.y, 3, 0, 7); g.fill();
        g.fillStyle = "#24170c"; g.beginPath(); g.arc(s.x, s.y, 1.5, 0, 7); g.fill();
      } else if (s.type === "trail") {
        const dx = Math.cos(s.a) * s.len / 2, dy = Math.sin(s.a) * s.len / 2;
        g.strokeStyle = "rgba(205,178,128,.9)"; g.lineWidth = 1.7;
        g.beginPath(); g.moveTo(s.x - dx, s.y - dy); g.quadraticCurveTo(s.x + s.bend, s.y - s.bend, s.x + dx, s.y + dy); g.stroke();
      } else if (s.type === "damage") {
        g.save(); g.translate(s.x, s.y); g.rotate(s.rot);
        g.fillStyle = "rgba(160,128,84,.85)"; g.beginPath(); g.ellipse(0, 0, s.rad, s.rad * 0.65, 0, 0, 7); g.fill();
        g.fillStyle = "rgba(90,64,36,.6)";
        for (let i = 0; i < 5; i++) { g.beginPath(); g.arc((r() - 0.5) * s.rad, (r() - 0.5) * s.rad * 0.6, 0.8, 0, 7); g.fill(); }
        g.restore();
      } else {
        g.fillStyle = "rgba(40,30,20,.3)"; g.beginPath(); g.arc(s.x + 0.8, s.y + 0.8, 2, 0, 7); g.fill();
        g.fillStyle = "#8f8b84"; g.beginPath(); g.arc(s.x, s.y, 2, 0, 7); g.fill();
        g.fillStyle = "#b9b5ad"; g.beginPath(); g.arc(s.x - 0.6, s.y - 0.6, 0.9, 0, 7); g.fill();
      }
    });

    // עצים
    world.trees.forEach(t => {
      g.fillStyle = "rgba(30,25,10,.32)"; g.beginPath(); g.arc(t.x + 3, t.y + 3, t.r, 0, 7); g.fill();
      g.fillStyle = "#3f6b2f"; g.beginPath(); g.arc(t.x, t.y, t.r, 0, 7); g.fill();
      g.fillStyle = "#5a8a3f"; g.beginPath(); g.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.55, 0, 7); g.fill();
    });

    // כביש
    g.strokeStyle = "#5b6168"; g.lineWidth = 18; g.beginPath();
    for (let x = 0; x <= W; x += 10) { const y = world.roadY(x); x ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
    g.strokeStyle = "#474c52"; g.lineWidth = 14; g.stroke();
    g.strokeStyle = "#f1d36b"; g.lineWidth = 1.2; g.setLineDash([8, 7]); g.stroke(); g.setLineDash([]);

    // קו חשמל
    g.strokeStyle = "rgba(30,30,30,.55)"; g.lineWidth = 0.8;
    g.beginPath(); world.poles.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke();
    world.poles.forEach(p => {
      g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(p.x - 1, p.y + 1, 7, 2.5);
      g.fillStyle = "#3a3a3a"; g.fillRect(p.x - 2, p.y - 2, 4, 4);
    });

    // נקודת המראה
    const hm = world.home;
    g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath(); g.arc(hm.x, hm.y, 11, 0, 7); g.fill();
    g.strokeStyle = "#d6204f"; g.lineWidth = 2; g.stroke();
    g.fillStyle = "#d6204f"; g.font = "bold 12px Heebo, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("H", hm.x, hm.y + 0.5);
    return cv;
  }

  /* ---------- מסלול טיסה "מכסחת דשא" ---------- */
  const SWATH = 50, FOOT_W = 66, FOOT_H = 50;
  function flightPath(world) {
    const pts = [{ x: world.home.x, y: world.home.y }];
    let dir = 1;
    for (let y = H - SWATH / 2; y > 0; y -= SWATH) {
      const a = dir > 0 ? 16 : W - 16, b = dir > 0 ? W - 16 : 16;
      pts.push({ x: a, y, scan: true }, { x: b, y, scan: true });
      dir *= -1;
    }
    pts.push({ x: world.home.x, y: world.home.y });
    let len = 0;
    for (let i = 1; i < pts.length; i++) { len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); pts[i].d = len; }
    pts[0].d = 0;
    return { pts, len };
  }
  function posAt(path, d) {
    const P = path.pts;
    for (let i = 1; i < P.length; i++) {
      if (d <= P[i].d) {
        const a = P[i - 1], b = P[i], t = (d - a.d) / (b.d - a.d || 1);
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, ang: Math.atan2(b.y - a.y, b.x - a.x), scanning: !!(a.scan && b.scan), seg: i };
      }
    }
    const l = P[P.length - 1];
    return { x: l.x, y: l.y, ang: 0, scanning: false, seg: P.length };
  }

  /* ---------- מפת חום ---------- */
  function computeHeat(signs, threshold) {
    const grid = new Float32Array(GW * GH);
    const sig = 30, rad = Math.ceil((3 * sig) / CELL);
    signs.forEach(s => {
      if (!s.seen || s.conf < threshold) return;
      const w = SIGN[s.type].w || 0.5; // אבן שעברה את הסף = טעות של המודל, נספרת כמו מחילה
      const cx = Math.floor(s.x / CELL), cy = Math.floor(s.y / CELL);
      for (let j = Math.max(0, cy - rad); j <= Math.min(GH - 1, cy + rad); j++)
        for (let i = Math.max(0, cx - rad); i <= Math.min(GW - 1, cx + rad); i++) {
          const dx = (i + 0.5) * CELL - s.x, dy = (j + 0.5) * CELL - s.y;
          grid[j * GW + i] += w * Math.exp(-(dx * dx + dy * dy) / (2 * sig * sig));
        }
    });
    // נרמול לפי האחוזון ה-97 (ולא המקסימום) כדי שמוקד אחד לא "יבלע" את כל השאר
    const nz = Array.from(grid).filter(v => v > 0.02).sort((a, b) => a - b);
    const max = nz.length ? Math.max(nz[Math.floor(nz.length * 0.97)], 1e-6) : 0;
    if (max > 0) for (let i = 0; i < grid.length; i++) grid[i] = Math.min(1, grid[i] / max);
    const lv = { high: 0, med: 0, low: 0 };
    for (const v of grid) { if (v >= 0.55) lv.high++; else if (v >= 0.28) lv.med++; else if (v >= 0.08) lv.low++; }
    const toDunam = c => Math.round((c * CELL * CELL) / 1000);
    return { grid, max, levels: { high: toDunam(lv.high), med: toDunam(lv.med), low: toDunam(lv.low) } };
  }
  const RAMP = [
    [0.08, [63, 174, 90, 0.3]], [0.28, [242, 196, 50, 0.48]], [0.55, [240, 120, 40, 0.58]], [1, [214, 32, 79, 0.7]]
  ];
  function heatColor(v) {
    if (v < 0.08) return null;
    for (let k = 1; k < RAMP.length; k++) {
      if (v <= RAMP[k][0]) {
        const [a0, c0] = RAMP[k - 1], [a1, c1] = RAMP[k], t = (v - a0) / (a1 - a0);
        return c0.map((c, i) => c + (c1[i] - c) * t);
      }
    }
    return RAMP[RAMP.length - 1][1];
  }
  let heatCv = null;
  function drawHeat(ctx, heat, sx, sy, alpha = 1) {
    if (!heatCv) { heatCv = document.createElement("canvas"); heatCv.width = GW; heatCv.height = GH; }
    const hg = heatCv.getContext("2d"), img = hg.createImageData(GW, GH);
    for (let i = 0; i < heat.grid.length; i++) {
      const c = heatColor(heat.grid[i]);
      if (!c) continue;
      img.data[i * 4] = c[0]; img.data[i * 4 + 1] = c[1]; img.data[i * 4 + 2] = c[2]; img.data[i * 4 + 3] = c[3] * 255;
    }
    hg.putImageData(img, 0, 0);
    ctx.save(); ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.drawImage(heatCv, 0, 0, W * sx, H * sy); ctx.restore();
  }

  /* ---------- אלגוריתם תיבות הקינון ---------- */
  const SPECIES = {
    owl: { name: "תנשמת", R: 210, color: "#3d3f9e", label: "תיבת תנשמת" },
    kestrel: { name: "בז מצוי", R: 140, color: "#e07a1f", label: "תיבת בז" }
  };
  function recommend(world, heat, opt) {
    const o = Object.assign({ owls: 3, kestrels: 2, roadMin: 120, houseMin: 100, spacing: 260 }, opt || {});
    const res = Float32Array.from(heat.grid);
    let total = 0; for (const v of heat.grid) total += v;
    const boxes = [];
    if (total <= 0) return { boxes, covered: 0, opts: o };

    const distRoad = (x, y) => y - world.roadY(x) - 8;
    const distVillage = (x, y) => {
      const v = world.village;
      const dx = Math.max(v.x0 - x, 0, x - v.x1), dy = Math.max(v.y0 - y, 0, y - v.y1);
      return Math.hypot(dx, dy);
    };
    const distPath = (x, y) => {
      const xs = y < world.hy ? world.topXs : world.botXs;
      return Math.min(Math.abs(y - world.hy), ...xs.map(px => Math.abs(x - px)));
    };
    const distTree = (x, y) => Math.min(...world.trees.map(t => Math.hypot(t.x - x, t.y - y)));

    const cands = [];
    for (let y = 30; y < H - 20; y += 20) for (let x = 30; x < W - 20; x += 20) {
      const dr = distRoad(x, y), dv = distVillage(x, y);
      if (dr < o.roadMin || dv < o.houseMin) continue;
      cands.push({ x, y, dr, dv, dp: distPath(x, y), dt: distTree(x, y) });
    }
    const order = [];
    for (let i = 0; i < Math.max(o.owls, o.kestrels); i++) { if (i < o.owls) order.push("owl"); if (i < o.kestrels) order.push("kestrel"); }

    order.forEach(type => {
      const sp = SPECIES[type], R = sp.R, cut = 3 * R, k = 2 * R * R;
      let best = null;
      cands.forEach(c => {
        for (const b of boxes) {
          const d = Math.hypot(b.x - c.x, b.y - c.y);
          const need = b.type === type ? (type === "owl" ? o.spacing : o.spacing * 0.7) : 80;
          if (d < need) return;
        }
        let s = 0;
        const i0 = Math.max(0, Math.floor((c.x - cut) / CELL)), i1 = Math.min(GW - 1, Math.floor((c.x + cut) / CELL));
        const j0 = Math.max(0, Math.floor((c.y - cut) / CELL)), j1 = Math.min(GH - 1, Math.floor((c.y + cut) / CELL));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const v = res[j * GW + i]; if (v <= 0.001) continue;
          const dx = (i + 0.5) * CELL - c.x, dy = (j + 0.5) * CELL - c.y;
          s += v * Math.exp(-(dx * dx + dy * dy) / k);
        }
        let bonus = 1;
        const edge = c.dp < 25, tree = c.dt < 45;
        if (edge) bonus *= 1.12;
        if (tree) bonus *= type === "kestrel" ? 1.12 : 1.04;
        const score = s * bonus;
        if (!best || score > best.score) best = { ...c, score, raw: s, edge, tree };
      });
      if (!best || best.raw < total * 0.01) return;
      let removed = 0;
      for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
        const idx = j * GW + i, dx = (i + 0.5) * CELL - best.x, dy = (j + 0.5) * CELL - best.y;
        const f = 0.85 * Math.exp(-(dx * dx + dy * dy) / k);
        removed += res[idx] * f; res[idx] *= 1 - f;
      }
      const ll = latlon(best.x, best.y);
      boxes.push({
        type, x: best.x, y: best.y, n: boxes.length + 1,
        covered: Math.round((removed / total) * 100),
        road: Math.round(best.dr), village: Math.round(best.dv),
        edge: best.edge, tree: best.tree, crop: world.cropAt(best.x, best.y),
        lat: ll.lat, lon: ll.lon
      });
    });
    let left = 0; for (const v of res) left += v;
    return { boxes, covered: Math.round((1 - left / total) * 100), opts: o };
  }

  function drawZones(ctx, world, o, sx, sy) {
    ctx.save();
    ctx.fillStyle = "rgba(214,32,79,0.16)"; ctx.strokeStyle = "rgba(214,32,79,0.55)"; ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(0, 0);
    for (let x = 0; x <= W; x += 20) ctx.lineTo(x * sx, (world.roadY(x) + 8 + o.roadMin) * sy);
    ctx.lineTo(W * sx, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); for (let x = 0; x <= W; x += 20) { const yy = (world.roadY(x) + 8 + o.roadMin) * sy; x ? ctx.lineTo(x * sx, yy) : ctx.moveTo(0, yy); } ctx.stroke();
    const v = world.village, m = o.houseMin;
    ctx.beginPath(); ctx.roundRect((v.x0 - m) * sx, (v.y0 - m) * sy, (v.x1 - v.x0 + 2 * m) * sx, (v.y1 - v.y0 + 2 * m) * sy, m * sx);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawBoxIcon(ctx, x, y, type, size = 15, label) {
    const sp = SPECIES[type];
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(2, size + 3, size * 0.7, size * 0.25, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.strokeStyle = sp.color; ctx.lineWidth = size * 0.22;
    ctx.beginPath(); ctx.arc(0, 0, size, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = sp.color;
    if (type === "owl") {
      // פני תנשמת בצורת לב
      ctx.beginPath();
      ctx.moveTo(0, size * 0.62);
      ctx.bezierCurveTo(-size * 0.95, size * 0.1, -size * 0.75, -size * 0.75, 0, -size * 0.38);
      ctx.bezierCurveTo(size * 0.75, -size * 0.75, size * 0.95, size * 0.1, 0, size * 0.62);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(-size * 0.28, -size * 0.05, size * 0.17, 0, 7); ctx.arc(size * 0.28, -size * 0.05, size * 0.17, 0, 7); ctx.fill();
      ctx.fillStyle = "#111";
      ctx.beginPath(); ctx.arc(-size * 0.28, -size * 0.05, size * 0.08, 0, 7); ctx.arc(size * 0.28, -size * 0.05, size * 0.08, 0, 7); ctx.fill();
    } else {
      // צללית בז מרחף
      const s = size;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.45);
      ctx.quadraticCurveTo(-s * 0.35, -s * 0.2, -s * 0.8, -s * 0.28);
      ctx.quadraticCurveTo(-s * 0.4, s * 0.02, -s * 0.12, s * 0.05);
      ctx.lineTo(-s * 0.18, s * 0.6); ctx.lineTo(s * 0.18, s * 0.6); ctx.lineTo(s * 0.12, s * 0.05);
      ctx.quadraticCurveTo(s * 0.4, s * 0.02, s * 0.8, -s * 0.28);
      ctx.quadraticCurveTo(s * 0.35, -s * 0.2, 0, -s * 0.45);
      ctx.fill();
    }
    if (label != null) {
      ctx.fillStyle = sp.color; ctx.beginPath(); ctx.arc(size * 0.8, -size * 0.8, size * 0.48, 0, 7); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.round(size * 0.62)}px Heebo, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(label, size * 0.8, -size * 0.78);
    }
    ctx.restore();
  }

  function drawBoxes(ctx, rec, sx, sy, t = 1, iconSize) {
    rec.boxes.forEach((b, i) => {
      const k = Math.max(0, Math.min(1, t * rec.boxes.length - i));
      if (k <= 0) return;
      const sp = SPECIES[b.type], R = sp.R * 1.25;
      ctx.save();
      ctx.globalAlpha = k;
      ctx.fillStyle = sp.color + "22"; ctx.strokeStyle = sp.color; ctx.lineWidth = 2; ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.ellipse(b.x * sx, b.y * sy, R * sx * k, R * sy * k, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.restore();
    });
    rec.boxes.forEach((b, i) => {
      const k = Math.max(0, Math.min(1, t * rec.boxes.length - i));
      if (k <= 0) return;
      const drop = (1 - k) * -30 * (iconSize ? iconSize / 15 : 1);
      ctx.save(); ctx.globalAlpha = k;
      drawBoxIcon(ctx, b.x * sx, b.y * sy + drop, b.type, iconSize || Math.max(11, 15 * Math.min(1.4, sx * 1.4)), b.n);
      ctx.restore();
    });
  }

  function latlon(x, y) {
    return { lat: +(ORIGIN.lat - y / 111000).toFixed(5), lon: +(ORIGIN.lon + x / 93450).toFixed(5) };
  }

  /* ---------- הרצה מיידית (לפוסטר ולמצגת) ---------- */
  function runInstant(seed, threshold = 0.7, opts) {
    const world = generate(seed);
    world.signs.forEach(s => (s.seen = true));
    const heat = computeHeat(world.signs, threshold);
    const rec = recommend(world, heat, opts);
    return { world, heat, rec };
  }

  window.FieldSim = {
    W, H, CELL, CROPS, SIGN, SPECIES, SWATH, FOOT_W, FOOT_H,
    generate, renderWorld, flightPath, posAt, computeHeat, drawHeat, heatColor,
    recommend, drawBoxes, drawBoxIcon, drawZones, latlon, runInstant
  };
})();
