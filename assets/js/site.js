/* =========================================================
   site.js – כל האינטראקטיביות של האתר
   ========================================================= */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const FS = window.FieldSim;
  const fmt = n => n.toLocaleString("he-IL");
  const params = new URLSearchParams(location.search);

  /* ---------------- ניווט ---------------- */
  const nav = $("#nav");
  const onScroll = () => nav.classList.toggle("show", window.scrollY > window.innerHeight * 0.55);
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const links = $$(".nav-links a");
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(a => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
  }), { rootMargin: "-45% 0px -50% 0px" });
  $$("section[id]").forEach(s => io.observe(s));

  /* אנימציות כניסה */
  const rv = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); rv.unobserve(e.target); } }), { threshold: 0.12 });
  $$(".pcard, .bird, .steps li, .benefits > div, .future .grid4 > div, .learn li, .compare, .calc, .thr").forEach((el, i) => {
    el.classList.add("reveal"); el.style.transitionDelay = (i % 5) * 70 + "ms"; rv.observe(el);
  });

  /* ---------------- רחפן בפתיחה ---------------- */
  $("#heroDrone").innerHTML = DroneArt.svg({ prefix: "h", labels: false, viewBox: "130 140 740 460" });

  /* ---------------- שרטוט הרחפן האינטראקטיבי ---------------- */
  const PARTS = DroneArt.PARTS;
  const dHost = $("#droneDiagram");
  dHost.innerHTML = DroneArt.svg({ prefix: "m" });
  const dSvg = dHost.querySelector("svg");
  const info = $("#partInfo");
  const emptyInfo = info.innerHTML;
  let curPart = -1, tourT = null;

  $("#partChips").innerHTML = PARTS.map(p => `<button data-part="${p.id}">${p.n} · ${p.tag}</button>`).join("");

  function selectPart(id) {
    const i = PARTS.findIndex(p => p.id === id);
    if (i < 0) return;
    curPart = i;
    const p = PARTS[i];
    dSvg.classList.add("focus");
    $$(".part, .dlabel", dSvg).forEach(el => el.classList.toggle("active", el.dataset.part === id));
    info.innerHTML = `
      <div class="pi">
        <span class="pi-n">${p.n}</span>
        <h3>${p.name}</h3>
        <p class="func">${p.func}</p>
        <p class="why">${p.why}</p>
        <div class="spec"><svg><use href="#i-chip"/></svg><span>${p.spec}</span></div>
        <div class="pi-nav">
          <button class="btn btn-sm btn-line" data-go="-1">→ הקודם</button>
          <button class="btn btn-sm btn-line" data-go="1">הבא ←</button>
          <button class="btn btn-sm btn-line" data-go="0" style="margin-inline-start:auto">הצג הכול</button>
        </div>
      </div>`;
    info.querySelector(".pi").style.display = "flex";
    info.querySelector(".pi").style.flexDirection = "column";
    info.querySelector(".pi").style.height = "100%";
  }
  function clearPart() {
    curPart = -1; dSvg.classList.remove("focus");
    $$(".part, .dlabel", dSvg).forEach(el => el.classList.remove("active"));
    info.innerHTML = emptyInfo;
    $("#partChips").innerHTML = PARTS.map(p => `<button data-part="${p.id}">${p.n} · ${p.tag}</button>`).join("");
  }
  function stopTour() { clearInterval(tourT); tourT = null; $("#tourBtn").classList.remove("on"); $("#tourBtn span").textContent = "סיור אוטומטי"; }
  dSvg.addEventListener("click", e => {
    const t = e.target.closest("[data-part]");
    if (t) { stopTour(); selectPart(t.dataset.part); }
  });
  dSvg.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.dataset.part) { e.preventDefault(); stopTour(); selectPart(e.target.dataset.part); }
  });
  info.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    stopTour();
    if (b.dataset.part) return selectPart(b.dataset.part);
    const g = +b.dataset.go;
    if (g === 0) return clearPart();
    selectPart(PARTS[(curPart + g + PARTS.length) % PARTS.length].id);
  });
  $("#tourBtn").addEventListener("click", () => {
    if (tourT) return stopTour();
    $("#tourBtn").classList.add("on"); $("#tourBtn span").textContent = "עצירת הסיור";
    let i = curPart;
    const step = () => { i = (i + 1) % PARTS.length; selectPart(PARTS[i].id); };
    step(); tourT = setInterval(step, 4200);
  });

  /* =========================================================
     מרכז הבקרה – סימולציית המשימה
     ========================================================= */
  const map = $("#map"), ctx = map.getContext("2d");
  const feed = $("#feed"), fctx = feed.getContext("2d");
  const WS = 3;                // רזולוציית ציור השדה (פיקסלים למטר)
  const BASE_SPEED = 160;      // מטר לשנייה בסימולציה (×1)
  const M = {
    seed: +(params.get("seed") || 11), world: null, worldCv: null, path: null, fogCv: null,
    state: "idle", d: 0, speedMul: 3, last: 0, paused: false,
    thr: 0.7, opts: { owls: 3, kestrels: 2, roadMin: 120, houseMin: 100, spacing: 260 },
    heat: null, rec: null, heatA: 0, boxT: 0, phaseT: 0,
    pings: [], images: 0, lastImgD: 0, scanLen: 0, focus: null, hl: -1,
    layers: { det: true, heat: true, boxes: true, zones: false, path: true },
    dpr: 1, cw: 0, ch: 0, toastT: 0
  };

  function setupWorld(seed) {
    M.seed = seed;
    M.world = FS.generate(seed);
    M.worldCv = FS.renderWorld(M.world, WS);
    M.path = FS.flightPath(M.world);
    M.fogCv = document.createElement("canvas"); M.fogCv.width = 600; M.fogCv.height = 400;
    resetMission();
    buildTiles();
  }
  function resetMission() {
    const f = M.fogCv.getContext("2d");
    f.globalCompositeOperation = "source-over"; f.fillStyle = "#06101a"; f.fillRect(0, 0, 600, 400);
    M.world.signs.forEach(s => { s.seen = false; });
    M.world.poles.forEach(p => { p.warned = false; });
    Object.assign(M, { state: "idle", d: 0, heat: null, rec: null, heatA: 0, boxT: 0, phaseT: 0, pings: [], images: 0, lastImgD: 0, scanLen: 0, focus: null, hl: -1, paused: false });
    $("#log").innerHTML = `<li class="emp">ממתין להמראה…</li>`;
    $("#boxList").innerHTML = `<li class="empty">הריצו משימה כדי לקבל המלצות</li>`;
    $("#cover").textContent = "—";
    $("#mapHint").classList.remove("show");
    updateCounts(); updateLevels(); setTracker(0); setStartBtn();
  }

  function resize() {
    const r = map.getBoundingClientRect();
    M.dpr = Math.min(2, window.devicePixelRatio || 1);
    M.cw = Math.round(r.width * M.dpr); M.ch = Math.round(r.width * 2 / 3 * M.dpr);
    map.width = M.cw; map.height = M.ch;
    draw();
  }
  new ResizeObserver(resize).observe($("#mapWrap"));

  /* ---------- מצב ושלבים ---------- */
  function setTracker(active, doneUpTo) {
    $$("#tracker li").forEach(li => {
      const s = +li.dataset.step;
      li.classList.toggle("done", s <= (doneUpTo ?? active - 1) && !(Array.isArray(active) ? active.includes(s) : s === active));
      li.classList.toggle("active", Array.isArray(active) ? active.includes(s) : s === active);
    });
  }
  function setStartBtn() {
    const b = $("#startBtn"), sp = b.querySelector("span"), u = b.querySelector("use");
    if (M.state === "fly" && !M.paused) { sp.textContent = "השהיה"; u.setAttribute("href", "#i-pause"); }
    else if (M.state === "fly") { sp.textContent = "המשך טיסה"; u.setAttribute("href", "#i-play"); }
    else if (M.state === "done") { sp.textContent = "טיסה חוזרת"; u.setAttribute("href", "#i-refresh"); }
    else { sp.textContent = "התחילו משימה"; u.setAttribute("href", "#i-play"); }
    b.disabled = ["analyze", "heat", "boxes"].includes(M.state);
    $("#skipBtn").disabled = !["idle", "fly"].includes(M.state);
    $("#recDot").classList.toggle("on", M.state === "fly" && !M.paused);
  }

  $("#startBtn").addEventListener("click", () => {
    if (M.state === "idle") { M.state = "fly"; }
    else if (M.state === "fly") { M.paused = !M.paused; }
    else if (M.state === "done") { resetMission(); M.state = "fly"; }
    setStartBtn(); kick();
  });
  $("#skipBtn").addEventListener("click", skipToEnd);
  function skipToEnd() {
    if (!["idle", "fly"].includes(M.state)) return;
    M.world.signs.forEach(s => (s.seen = true));
    const f = M.fogCv.getContext("2d"); f.clearRect(0, 0, 600, 400);
    M.d = M.path.len; M.scanLen = M.path.len; M.images = Math.round(M.path.len / 40);
    M.state = "analyze"; M.phaseT = 0.6; M.paused = false;
    fillLog(); updateCounts(); setStartBtn(); kick();
  }
  $$(".speed button").forEach(b => b.addEventListener("click", () => {
    $$(".speed button").forEach(x => x.classList.toggle("on", x === b)); M.speedMul = +b.dataset.speed;
  }));
  $$(".layers input").forEach(inp => inp.addEventListener("change", () => { M.layers[inp.dataset.layer] = inp.checked; draw(); }));

  /* ---------- לולאת האנימציה ---------- */
  let raf = 0;
  function kick() { if (!raf) { M.last = performance.now(); raf = requestAnimationFrame(loop); } }
  function loop(t) {
    const dt = Math.min(0.05, (t - M.last) / 1000); M.last = t;
    update(dt, t);
    draw(t);
    const animating = (M.state !== "idle" && M.state !== "done" && !M.paused) || M.pings.length || M.toastT > 0;
    raf = animating ? requestAnimationFrame(loop) : 0;
  }

  function update(dt, now) {
    if (M.toastT > 0) { M.toastT -= dt; if (M.toastT <= 0) $("#toast").classList.remove("show"); }
    M.pings = M.pings.filter(p => now - p.t < 900);
    if (M.state === "fly" && !M.paused) {
      const step = BASE_SPEED * M.speedMul * dt;
      M.d = Math.min(M.path.len, M.d + step);
      const pos = FS.posAt(M.path, M.d);
      if (pos.scanning) {
        M.scanLen += step;
        const f = M.fogCv.getContext("2d");
        f.clearRect((pos.x - FS.FOOT_W / 2) / 2, (pos.y - FS.FOOT_H / 2) / 2, FS.FOOT_W / 2, FS.FOOT_H / 2);
        if (M.d - M.lastImgD > 40) { M.images++; M.lastImgD = M.d; }
        detect(pos, now);
      }
      M.world.poles.forEach(p => {
        if (!p.warned && Math.hypot(p.x - pos.x, p.y - pos.y) < 30) {
          p.warned = true;
          toast("⚠ חיישני המכשולים זיהו עמוד חשמל: הרחפן עוקף");
        }
      });
      const seg = pos.seg, last = M.path.pts.length - 1;
      if (seg <= 1) setTracker(1);
      else if (seg < last) setTracker([2, 3], 1);
      else setTracker(3, 2);
      telemetry(pos);
      if (M.d >= M.path.len) { M.state = "analyze"; M.phaseT = 0; fillLog(); setStartBtn(); }
    } else if (M.state === "analyze") {
      M.phaseT += dt;
      setTracker(3, 2);
      $("#analyze").classList.add("show");
      $("#pbar").style.width = Math.min(100, M.phaseT / 1.6 * 100) + "%";
      telemetry(null);
      if (M.phaseT >= 1.6) {
        $("#analyze").classList.remove("show");
        compute(); M.state = "heat"; M.phaseT = 0; M.heatA = 0; setStartBtn();
      }
    } else if (M.state === "heat") {
      M.phaseT += dt; M.heatA = Math.min(1, M.phaseT / 1.1); setTracker(4, 3);
      if (M.phaseT >= 1.4) { M.state = "boxes"; M.phaseT = 0; M.boxT = 0; renderBoxList(true); }
    } else if (M.state === "boxes") {
      M.phaseT += dt; M.boxT = Math.min(1, M.phaseT / 1.8); setTracker(5, 4);
      if (M.phaseT >= 1.9) {
        M.state = "done"; M.boxT = 1; setTracker(0, 5); setStartBtn();
        $("#mapHint").classList.add("show");
        toast("✓ המשימה הושלמה! נמצאו " + M.rec.boxes.length + " מיקומים לתיבות קינון");
      }
    }
  }

  function detect(pos, now) {
    const x0 = pos.x - FS.FOOT_W / 2, x1 = pos.x + FS.FOOT_W / 2, y0 = pos.y - FS.FOOT_H / 2, y1 = pos.y + FS.FOOT_H / 2;
    let changed = false;
    M.world.signs.forEach(s => {
      if (s.seen || s.x < x0 || s.x > x1 || s.y < y0 || s.y > y1) return;
      s.seen = true; s.seenAt = now; changed = true;
      if (s.conf >= M.thr) { M.pings.push({ x: s.x, y: s.y, t: now, type: s.type }); addLog(s); }
    });
    if (changed) updateCounts();
  }

  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); M.toastT = 2.6; kick(); }

  function telemetry(pos) {
    const P = M.path.pts, last = P.length - 1;
    let alt = 0, spd = 0;
    if (pos && M.state === "fly") {
      spd = 5;
      if (pos.seg <= 1) alt = Math.min(20, (M.d / (P[1].d || 1)) * 60);
      else if (pos.seg >= last) alt = Math.max(0, 20 * (M.path.len - M.d) / Math.max(1, M.path.len - P[last - 1].d) * 1.5);
      else alt = 20;
      alt = Math.min(20, alt);
      const ll = FS.latlon(pos.x, pos.y);
      $("#tGps").textContent = ll.lat.toFixed(5) + ", " + ll.lon.toFixed(5);
    }
    const bat = Math.round(100 - 68 * (M.d / M.path.len));
    $("#tAlt").textContent = Math.round(alt) + " מ'";
    $("#tSpd").textContent = spd.toFixed(1) + " מ'/ש'";
    $("#tBat").textContent = bat + "%";
    const bb = $("#tBatBar"); bb.style.width = bat + "%"; bb.style.background = bat > 50 ? "var(--green-l)" : bat > 30 ? "var(--gold)" : "var(--crimson)";
    $("#tImg").textContent = fmt(M.images);
    $("#tArea").textContent = Math.min(960, Math.round(M.scanLen * FS.SWATH / 1000)) + " ד'";
  }

  /* ---------- יומן ממצאים ---------- */
  const signName = s => s.type === "stone" ? "מחילה (?)" : FS.SIGN[s.type].name;
  const signColor = s => s.type === "stone" ? FS.SIGN.burrow.color : FS.SIGN[s.type].color;
  function addLog(s) {
    const ul = $("#log");
    if (ul.firstElementChild && ul.firstElementChild.classList.contains("emp")) ul.innerHTML = "";
    const ll = FS.latlon(s.x, s.y);
    const li = document.createElement("li");
    li.innerHTML = `<i style="background:${signColor(s)}"></i>${signName(s)}<span class="c num"><b>${Math.round(s.conf * 100)}%</b> · <span class="ltr">${ll.lat.toFixed(4)}, ${ll.lon.toFixed(4)}</span></span>`;
    ul.prepend(li);
    while (ul.children.length > 6) ul.lastElementChild.remove();
  }
  function fillLog() {
    const acc = M.world.signs.filter(s => s.seen && s.conf >= M.thr).sort((a, b) => (b.seenAt || 0) - (a.seenAt || 0)).slice(0, 6).reverse();
    $("#log").innerHTML = "";
    acc.forEach(addLog);
  }
  function updateCounts() {
    let b = 0, t = 0, d = 0, rej = 0;
    M.world.signs.forEach(s => {
      if (!s.seen) return;
      if (s.conf < M.thr) { rej++; return; }
      if (s.type === "trail") t++; else if (s.type === "damage") d++; else b++;
    });
    $("#fBurrow").textContent = b; $("#fTrail").textContent = t; $("#fDamage").textContent = d; $("#fRej").textContent = rej;
    $("#logCount").textContent = b + t + d;
  }
  function updateLevels() {
    const L = M.heat ? M.heat.levels : { high: 0, med: 0, low: 0 };
    const mx = Math.max(1, L.high + L.med + L.low);
    [["High", L.high], ["Med", L.med], ["Low", L.low]].forEach(([k, v]) => {
      $("#lv" + k).textContent = v + " ד'";
      $("#lv" + k + "Bar").style.width = (v / mx) * 100 + "%";
    });
  }

  /* ---------- חישוב מפה + המלצה ---------- */
  function compute() {
    M.heat = FS.computeHeat(M.world.signs, M.thr);
    M.rec = FS.recommend(M.world, M.heat, M.opts);
    updateLevels(); updateCounts();
  }
  function renderBoxList(stagger) {
    const ul = $("#boxList");
    if (!M.rec || !M.rec.boxes.length) { ul.innerHTML = `<li class="empty">אין מיקום מתאים. נסו לשנות את ההגדרות</li>`; $("#cover").textContent = "—"; return; }
    ul.innerHTML = M.rec.boxes.map((b, i) => {
      const sp = FS.SPECIES[b.type];
      const crop = b.crop ? FS.CROPS[b.crop].name : "";
      return `<li data-i="${i}" style="animation-delay:${stagger ? i * 0.3 : 0}s" class="${i === M.hl ? "hl" : ""}">
        <div class="bl-ico" style="background:#fff;border:3px solid ${sp.color};color:${sp.color}"><svg><use href="#i-${b.type}"/></svg><b>${b.n}</b></div>
        <div class="bl-t">${sp.label} <small class="ltr num">${b.lat.toFixed(4)}, ${b.lon.toFixed(4)}</small></div>
        <div class="bl-chips">
          <span class="good">מכסה ${b.covered}% מהפעילות</span>
          <span>${b.road} מ' מהכביש</span>
          ${b.edge ? `<span class="good">בשולי שדה</span>` : ""}
          ${b.tree ? `<span class="good">ליד עצים (עמדת תצפית)</span>` : ""}
          ${crop ? `<span>${crop}</span>` : ""}
        </div></li>`;
    }).join("");
    $("#cover").textContent = `כיסוי כולל: ${M.rec.covered}%`;
  }
  $("#boxList").addEventListener("click", e => {
    const li = e.target.closest("li[data-i]"); if (!li) return;
    highlightBox(+li.dataset.i);
  });
  function highlightBox(i) {
    M.hl = i;
    $$("#boxList li").forEach(li => li.classList.toggle("hl", +li.dataset.i === i));
    const b = M.rec.boxes[i];
    if (b) M.focus = { x: b.x, y: b.y };
    draw();
  }

  /* ---------- סליידרים ---------- */
  const bindRange = (id, out, fn, show) => {
    const r = $(id);
    r.addEventListener("input", () => { $(out).textContent = show(+r.value); fn(+r.value); recomputeLive(); });
  };
  bindRange("#rOwls", "#vOwls", v => (M.opts.owls = v), v => v);
  bindRange("#rKes", "#vKes", v => (M.opts.kestrels = v), v => v);
  bindRange("#rRoad", "#vRoad", v => (M.opts.roadMin = v), v => v + " מ'");
  bindRange("#rThr", "#vThr", v => (M.thr = v / 100), v => v + "%");
  $("#rRoad").addEventListener("input", () => { if (!M.layers.zones) { M.layers.zones = true; $('[data-layer="zones"]').checked = true; draw(); } });
  function recomputeLive() {
    updateCounts();
    if (M.state === "done") { compute(); M.hl = -1; renderBoxList(false); }
    draw();
  }
  $("#newField").addEventListener("click", () => { setupWorld(Math.floor(Math.random() * 1e6)); draw(); });

  /* ---------- לחיצה על המפה ---------- */
  map.addEventListener("click", e => {
    if (M.state === "fly") return;
    const r = map.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * FS.W, y = (e.clientY - r.top) / r.height * FS.H;
    if (M.rec && M.layers.boxes) {
      const k = r.width / FS.W;
      const i = M.rec.boxes.findIndex(b => Math.hypot(b.x - x, b.y - y) * k < 18);
      if (i >= 0) { highlightBox(i); return; }
    }
    M.focus = { x, y }; M.hl = -1;
    $$("#boxList li").forEach(li => li.classList.remove("hl"));
    $("#mapHint").classList.remove("show");
    draw();
  });

  /* ---------- ציור המפה ---------- */
  function draw(now = performance.now()) {
    if (!M.cw) return;
    const W = M.cw, H = M.ch, sx = W / FS.W, sy = H / FS.H, dpr = M.dpr;
    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.drawImage(M.worldCv, 0, 0, W, H);

    if (M.layers.heat && M.heat && M.heatA > 0) FS.drawHeat(ctx, M.heat, sx, sy, M.heatA);
    if (M.layers.zones && (M.state === "done" || M.state === "boxes")) FS.drawZones(ctx, M.world, M.opts, sx, sy);

    ctx.save(); ctx.globalAlpha = 0.78; ctx.drawImage(M.fogCv, 0, 0, W, H); ctx.restore();

    // מסלול
    if (M.layers.path) {
      const P = M.path.pts;
      ctx.save(); ctx.lineWidth = 1.3 * dpr; ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.setLineDash([5 * dpr, 6 * dpr]);
      ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p.x * sx, p.y * sy) : ctx.moveTo(p.x * sx, p.y * sy)); ctx.stroke();
      if (M.d > 0) {
        ctx.setLineDash([]); ctx.strokeStyle = M.state === "fly" ? "rgba(251,215,122,.85)" : "rgba(251,215,122,.3)"; ctx.lineWidth = 1.8 * dpr;
        ctx.beginPath(); ctx.moveTo(P[0].x * sx, P[0].y * sy);
        for (let i = 1; i < P.length; i++) {
          if (P[i].d <= M.d) ctx.lineTo(P[i].x * sx, P[i].y * sy);
          else { const q = FS.posAt(M.path, M.d); ctx.lineTo(q.x * sx, q.y * sy); break; }
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // ממצאים
    if (M.layers.det) {
      const r = 3.2 * dpr;
      M.world.signs.forEach(s => {
        if (!s.seen) return;
        if (s.conf >= M.thr) {
          ctx.fillStyle = signColor(s); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.1 * dpr;
          ctx.beginPath(); ctx.arc(s.x * sx, s.y * sy, r, 0, 7); ctx.fill(); ctx.stroke();
        } else if (M.state !== "fly" || true) {
          ctx.strokeStyle = "rgba(220,220,220,.55)"; ctx.lineWidth = 1 * dpr;
          const q = 2 * dpr, X = s.x * sx, Y = s.y * sy;
          ctx.beginPath(); ctx.moveTo(X - q, Y - q); ctx.lineTo(X + q, Y + q); ctx.moveTo(X + q, Y - q); ctx.lineTo(X - q, Y + q); ctx.stroke();
        }
      });
      M.pings.forEach(p => {
        const k = (now - p.t) / 900;
        ctx.strokeStyle = signColor(p); ctx.globalAlpha = 1 - k; ctx.lineWidth = 2 * dpr;
        ctx.beginPath(); ctx.arc(p.x * sx, p.y * sy, (4 + k * 16) * dpr, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      });
    }

    // תיבות
    if (M.layers.boxes && M.rec && M.boxT > 0) {
      FS.drawBoxes(ctx, M.rec, sx, sy, M.boxT, 13 * dpr);
      if (M.hl >= 0 && M.rec.boxes[M.hl]) {
        const b = M.rec.boxes[M.hl];
        ctx.strokeStyle = "#fbd77a"; ctx.lineWidth = 3 * dpr;
        ctx.beginPath(); ctx.arc(b.x * sx, b.y * sy, 20 * dpr, 0, 7); ctx.stroke();
      }
    }

    // פוקוס (תמונה נבחרת)
    if (M.focus && M.state !== "fly") {
      ctx.strokeStyle = "#fbd77a"; ctx.lineWidth = 2 * dpr; ctx.setLineDash([4 * dpr, 3 * dpr]);
      ctx.strokeRect((M.focus.x - FS.FOOT_W / 2) * sx, (M.focus.y - FS.FOOT_H / 2) * sy, FS.FOOT_W * sx, FS.FOOT_H * sy);
      ctx.setLineDash([]);
    }

    // רחפן
    if (M.state === "fly" || M.state === "idle") {
      const pos = FS.posAt(M.path, M.d);
      if (pos.scanning) {
        ctx.fillStyle = "rgba(127,227,160,.12)"; ctx.strokeStyle = "rgba(127,227,160,.95)"; ctx.lineWidth = 1.5 * dpr;
        const rx = (pos.x - FS.FOOT_W / 2) * sx, ry = (pos.y - FS.FOOT_H / 2) * sy;
        ctx.fillRect(rx, ry, FS.FOOT_W * sx, FS.FOOT_H * sy); ctx.strokeRect(rx, ry, FS.FOOT_W * sx, FS.FOOT_H * sy);
      }
      drawDrone(ctx, pos.x * sx, pos.y * sy, pos.ang, 11 * dpr, now);
      drawFeed(pos.scanning ? pos : (M.state === "fly" ? pos : null), true);
    } else if (M.focus) {
      drawFeed(M.focus, false);
    } else if (M.state === "done") {
      drawFeed(null, false, "לחצו על המפה כדי לראות תמונה");
    } else {
      drawFeed(null, false, "מעבד נתונים…");
    }
  }

  function drawDrone(c, x, y, ang, s, now) {
    c.save(); c.translate(x, y);
    c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(s * 0.6, s * 0.8, s * 1.4, s * 1.2, 0, 0, 7); c.fill();
    c.rotate(ang);
    c.strokeStyle = "#1c2227"; c.lineWidth = s * 0.3; c.lineCap = "round";
    c.beginPath(); c.moveTo(-s, -s); c.lineTo(s, s); c.moveTo(s, -s); c.lineTo(-s, s); c.stroke();
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => {
      c.save(); c.translate(a * s, b * s);
      c.fillStyle = "rgba(225,238,246,.35)"; c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = s * 0.08;
      c.beginPath(); c.arc(0, 0, s * 0.68, 0, 7); c.fill(); c.stroke();
      c.rotate((now / 30) * (i % 2 ? 1 : -1));
      c.strokeStyle = "rgba(30,35,40,.7)"; c.lineWidth = s * 0.14;
      c.beginPath(); c.moveTo(-s * 0.6, 0); c.lineTo(s * 0.6, 0); c.stroke();
      c.restore();
    });
    c.fillStyle = "#2a3138"; c.strokeStyle = "#fff"; c.lineWidth = s * 0.1;
    c.beginPath(); c.roundRect(-s * 0.55, -s * 0.42, s * 1.1, s * 0.84, s * 0.2); c.fill(); c.stroke();
    c.fillStyle = "#d6204f"; c.beginPath(); c.arc(s * 0.35, 0, s * 0.16, 0, 7); c.fill();
    c.restore();
  }

  /* ---------- מצלמת הרחפן ---------- */
  function drawFeed(pos, live, msg) {
    const FW = feed.width, FH = feed.height;
    fctx.fillStyle = "#050b12"; fctx.fillRect(0, 0, FW, FH);
    if (!pos) {
      fctx.fillStyle = "#4b5d6e"; fctx.font = "500 22px Heebo, sans-serif"; fctx.textAlign = "center"; fctx.direction = "rtl";
      fctx.fillText(msg || (M.state === "idle" ? "המצלמה כבויה: לחצו \"התחילו משימה\"" : "…"), FW / 2, FH / 2);
      return;
    }
    const fw = FS.FOOT_W, fh = FS.FOOT_H, x0 = pos.x - fw / 2, y0 = pos.y - fh / 2, k = FW / fw;
    fctx.imageSmoothingEnabled = true;
    fctx.drawImage(M.worldCv, x0 * WS, y0 * WS, fw * WS, fh * WS, 0, 0, FW, FH);

    fctx.direction = "rtl"; fctx.textAlign = "right"; fctx.textBaseline = "middle";
    M.world.signs.forEach(s => {
      if (s.x < x0 || s.x > x0 + fw || s.y < y0 || s.y > y0 + fh) return;
      if (live && !s.seen) return;
      const acc = s.conf >= M.thr;
      let bw = 8, bh = 8;
      if (s.type === "trail") { bw = Math.abs(Math.cos(s.a)) * s.len + 6; bh = Math.abs(Math.sin(s.a)) * s.len + 6; }
      if (s.type === "damage") { bw = bh = s.rad * 2.4; }
      const X = (s.x - x0) * k, Y = (s.y - y0) * k, w = bw * k, h = bh * k;
      const col = acc ? signColor(s) : "#b5b1a9";
      fctx.strokeStyle = col; fctx.lineWidth = 2.5; fctx.setLineDash(acc ? [] : [6, 5]);
      fctx.strokeRect(X - w / 2, Y - h / 2, w, h); fctx.setLineDash([]);
      const label = (acc ? (s.type === "stone" ? "מחילה" : FS.SIGN[s.type].short) : "נדחה") + " " + Math.round(s.conf * 100) + "%";
      fctx.font = "700 15px Heebo, sans-serif";
      const tw = fctx.measureText(label).width + 12;
      fctx.fillStyle = col; fctx.fillRect(X + w / 2 - tw, Y - h / 2 - 22, tw, 21);
      fctx.fillStyle = acc ? "#fff" : "#222"; fctx.fillText(label, X + w / 2 - 6, Y - h / 2 - 11);
    });

    // HUD
    fctx.strokeStyle = "rgba(255,255,255,.75)"; fctx.lineWidth = 2;
    const c = 22, m = 12;
    [[m, m, 1, 1], [FW - m, m, -1, 1], [m, FH - m, 1, -1], [FW - m, FH - m, -1, -1]].forEach(([x, y, a, b]) => {
      fctx.beginPath(); fctx.moveTo(x, y + b * c); fctx.lineTo(x, y); fctx.lineTo(x + a * c, y); fctx.stroke();
    });
    fctx.beginPath(); fctx.moveTo(FW / 2 - 10, FH / 2); fctx.lineTo(FW / 2 + 10, FH / 2); fctx.moveTo(FW / 2, FH / 2 - 10); fctx.lineTo(FW / 2, FH / 2 + 10); fctx.stroke();
    fctx.fillStyle = "rgba(0,0,0,.55)"; fctx.fillRect(0, FH - 30, FW, 30);
    fctx.fillStyle = "#e6edf3"; fctx.font = "600 14px Heebo, sans-serif"; fctx.direction = "ltr"; fctx.textAlign = "left";
    const ll = FS.latlon(pos.x, pos.y);
    fctx.fillText(`${live ? "LIVE" : "IMG"}  ·  ALT 20m  ·  ${ll.lat.toFixed(5)}N  ${ll.lon.toFixed(5)}E`, 14, FH - 15);
    if (live) { fctx.fillStyle = "#ff3b5c"; fctx.beginPath(); fctx.arc(FW - 22, 26, 7, 0, 7); fctx.fill(); }
    fctx.fillStyle = "rgba(255,255,255,.035)";
    for (let y = 0; y < FH; y += 3) fctx.fillRect(0, y, FW, 1);
  }

  /* =========================================================
     ניסוי סף הביטחון
     ========================================================= */
  let TILES = [];
  function buildTiles() {
    const w = M.world;
    const ok = s => s.x > 20 && s.x < FS.W - 20 && s.y > 80 && s.y < FS.H - 20;
    const trues = w.signs.filter(s => s.type !== "stone" && ok(s)).sort((a, b) => a.conf - b.conf);
    const stones = w.signs.filter(s => s.type === "stone" && ok(s)).sort((a, b) => a.conf - b.conf);
    const pick = (arr, fr) => fr.map(f => arr[Math.min(arr.length - 1, Math.floor(f * arr.length))]).filter(Boolean);
    let sel = [...pick(trues, [0.02, 0.12, 0.35, 0.6, 0.8, 0.92, 0.99]), ...pick(stones, [0.35, 0.85, 0.995])];
    sel = [...new Set(sel)];
    for (let i = sel.length - 1; i > 0; i--) { const j = (i * 7 + 3) % (i + 1); [sel[i], sel[j]] = [sel[j], sel[i]]; }
    TILES = sel;
    const host = $("#tiles");
    host.innerHTML = "";
    sel.forEach(s => {
      const span = s.type === "trail" ? 34 : 20;
      const cv = FS.renderWorld(w, 1, { x: s.x - span / 2, y: s.y - span / 2, w: span, h: span, px: 180 });
      const d = document.createElement("div");
      d.className = "tile";
      d.innerHTML = `<span class="tt">באמת: ${s.type === "stone" ? "אבן" : FS.SIGN[s.type].short}</span><span class="tl"><span>AI</span><span class="num">${Math.round(s.conf * 100)}%</span></span>`;
      d.prepend(cv);
      host.appendChild(d);
    });
    updateTiles();
  }
  function updateTiles() {
    const thr = +$("#rThr2").value / 100;
    $("#vThr2").textContent = Math.round(thr * 100) + "%";
    let ok = 0, fp = 0, fn = 0;
    $$("#tiles .tile").forEach((el, i) => {
      const s = TILES[i], acc = s.conf >= thr, real = s.type !== "stone";
      el.className = "tile " + (acc ? "acc" : "rej") + (acc && !real ? " fp" : "") + (!acc && real ? " fn" : "");
      if (acc && real) ok++; else if (acc) fp++; else if (real) fn++;
    });
    $("#sOk").textContent = ok; $("#sFp").textContent = fp; $("#sFn").textContent = fn;
    $("#thrMsg").textContent =
      fp > 0 && fn === 0 ? "סף נמוך: מוצאים כמעט הכול, אבל גם אבנים מסומנות בטעות כמחילות." :
      fn >= 2 && fp === 0 ? "סף גבוה: כמעט אין טעויות, אבל מפספסים מחילות אמיתיות." :
      "איזון טוב: רוב המחילות נמצאות, ויש מעט טעויות. לכן בחרנו בסף של כ-70%.";
  }
  $("#rThr2").addEventListener("input", updateTiles);

  /* =========================================================
     מחשבון טיסה
     ========================================================= */
  const CAM = { sw: 13.2, f: 8.8, px: 5472 };
  const pixSrc = document.createElement("canvas");
  function calc() {
    const alt = +$("#rAlt").value;
    const gsd = (CAM.sw * alt * 100) / (CAM.f * CAM.px);      // ס"מ לפיקסל
    const footW = (CAM.sw * alt) / CAM.f, footH = footW * 2 / 3;
    const burrowPx = 4 / gsd;
    const area = Math.round((1500 * 5 * footW * 0.8) / 1000); // דונם בטיסה
    $("#vAlt").textContent = alt + " מ'";
    $("#cGsd").textContent = gsd.toFixed(2) + ' ס"מ';
    $("#cPx").textContent = burrowPx.toFixed(1) + " פיקסלים";
    $("#cFoot").textContent = Math.round(footW) + "×" + Math.round(footH) + " מ'";
    $("#cArea").textContent = "~" + fmt(area) + " דונם";
    const v = $("#cVerdict");
    if (burrowPx >= 6) { v.className = "verdict good"; v.innerHTML = `<svg><use href="#i-check"/></svg>המחילה ברורה. ה-AI יזהה אותה בקלות`; }
    else if (burrowPx >= 4) { v.className = "verdict good"; v.innerHTML = `<svg><use href="#i-check"/></svg>טוב: איזון בין חדות לשטח גדול. זה הגובה שבחרנו!`; }
    else if (burrowPx >= 2.5) { v.className = "verdict mid"; v.innerHTML = `<svg><use href="#i-alert"/></svg>גבולי: המחילה מטושטשת ויהיו פספוסים`; }
    else { v.className = "verdict bad"; v.innerHTML = `<svg><use href="#i-x"/></svg>גבוה מדי: המחילה כמעט לא נראית`; }
    if (alt >= 15 && alt <= 25 && burrowPx >= 6) v.innerHTML = `<svg><use href="#i-check"/></svg>מצוין: המחילה ברורה ועדיין מכסים שטח גדול. זה הגובה שבחרנו!`;

    // ציור "פיקסלים"
    const N = Math.max(3, Math.round(60 / gsd));
    pixSrc.width = N; pixSrc.height = N;
    const g = pixSrc.getContext("2d");
    g.setTransform(N / 60, 0, 0, N / 60, 0, 0);
    g.fillStyle = "#a9875c"; g.fillRect(0, 0, 60, 60);
    let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 420; i++) { g.fillStyle = rnd() < 0.5 ? "rgba(255,240,210,.22)" : "rgba(60,40,20,.2)"; g.fillRect(rnd() * 60, rnd() * 60, 0.6 + rnd() * 1.6, 0.6 + rnd() * 1.6); }
    g.strokeStyle = "rgba(220,200,140,.55)"; g.lineWidth = 0.5;
    for (let i = 0; i < 26; i++) { const x = rnd() * 60, y = rnd() * 60, a = rnd() * 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4); g.stroke(); }
    g.fillStyle = "#6f5232"; g.beginPath(); g.ellipse(30, 31, 9, 7.5, 0, 0, 7); g.fill();
    g.fillStyle = "#8c6a41"; g.beginPath(); g.ellipse(29, 29.5, 7, 5.5, 0, 0, 7); g.fill();
    g.fillStyle = "#1a1009"; g.beginPath(); g.arc(30, 30.5, 2, 0, 7); g.fill();
    const pc = $("#pixCv"), pg = pc.getContext("2d");
    pg.imageSmoothingEnabled = false; pg.drawImage(pixSrc, 0, 0, pc.width, pc.height);

    // שרטוט גובה
    const k = 3.1, gy = 280, cx = 170, dy = gy - alt * k, half = (footW / 2) * k;
    $("#altSvg").innerHTML = `
      <defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fe3a0" stop-opacity=".55"/><stop offset="1" stop-color="#7fe3a0" stop-opacity=".12"/></linearGradient></defs>
      <rect x="0" y="${gy}" width="360" height="20" fill="#6c9f45"/>
      <g stroke="#5a8a3a" stroke-width="2">${Array.from({ length: 18 }, (_, i) => `<line x1="${i * 20 + 6}" y1="${gy}" x2="${i * 20 + 10}" y2="${gy - 6}"/>`).join("")}</g>
      <path d="M${cx},${dy + 8} L${cx - half},${gy} L${cx + half},${gy} Z" fill="url(#cg)"/>
      <line x1="${cx - half}" y1="${gy + 12}" x2="${cx + half}" y2="${gy + 12}" stroke="#17231c" stroke-width="1.5"/>
      <text x="${cx}" y="${gy + 14}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff" font-family="Heebo">${Math.round(footW)} מ'</text>
      <line x1="340" y1="${dy}" x2="340" y2="${gy}" stroke="#d6204f" stroke-width="2" stroke-dasharray="4 3"/>
      <text x="332" y="${(dy + gy) / 2 + 5}" text-anchor="start" font-size="15" font-weight="800" fill="#d6204f" font-family="Heebo">${alt} מ'</text>
      <g transform="translate(${cx},${dy})">
        <rect x="-16" y="-5" width="32" height="12" rx="4" fill="#2a3138"/>
        <line x1="-34" y1="-6" x2="-12" y2="-6" stroke="#2a3138" stroke-width="3"/><line x1="12" y1="-6" x2="34" y2="-6" stroke="#2a3138" stroke-width="3"/>
        <ellipse cx="-23" cy="-10" rx="15" ry="2.5" fill="#9aa4ad"/><ellipse cx="23" cy="-10" rx="15" ry="2.5" fill="#9aa4ad"/>
        <circle cx="0" cy="10" r="4" fill="#1b4f7a"/>
      </g>`;
  }
  $("#rAlt").addEventListener("input", calc);

  /* ---------------- הפעלה ---------------- */
  setupWorld(M.seed);
  calc();
  resize();
  telemetry(null);
  if (params.has("auto")) { skipToEnd(); M.phaseT = 1.6; }
  if (params.has("part")) selectPart(params.get("part"));
})();
