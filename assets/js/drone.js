/* =========================================================
   ציור הרחפן (SVG) + נתוני החלקים
   DroneArt.svg({prefix, labels, cone}) מחזיר מחרוזת SVG
   ========================================================= */
(function () {
  const PARTS = [
    {
      id: "camera", tag: "מצלמת HD", n: 1, name: "מצלמה לצילום הקרקע (מצלמת HD)", short: "מצלמה",
      func: "מותקנת בתחתית הרחפן ומצלמת את השדה ישר כלפי מטה ברזולוציה גבוהה, כך שאפשר לראות אפילו פתח מחילה בקוטר של 4 ס\"מ.",
      why: "בלי תמונה חדה הבינה המלאכותית לא תוכל לזהות סימנים קטנים כמו פתחי מחילות.",
      spec: "20 מגה-פיקסל · מייצב (גימבל) ב-3 צירים · מצלמת כלפי מטה",
      anchor: [527, 360], label: [780, 390]
    },
    {
      id: "gps", tag: "מערכת GPS", n: 2, name: "מערכת GPS", short: "GPS",
      func: "קובעת את המיקום הגיאוגרפי של כל אזור מצולם. כל תמונה נשמרת יחד עם הקואורדינטות שלה.",
      why: "כך כל ממצא (מחילה, שביל או נזק) מקבל \"כתובת\" על המפה הדיגיטלית.",
      spec: "דיוק של כ-1–2 מטרים (ועם תיקון RTK, סנטימטרים בודדים)",
      anchor: [528, 168], label: [780, 90]
    },
    {
      id: "sensors", tag: "חיישני מכשולים", n: 3, name: "חיישנים למניעת התנגשות במכשולים", short: "חיישנים",
      func: "זוגות של מצלמות עומק בחזית הרחפן מזהים עצים, עמודי חשמל ומבנים, והרחפן עוצר או עוקף אותם.",
      why: "בשדות יש עצים, קווי חשמל וממטרות. החיישנים שומרים על הרחפן ועל הסביבה.",
      spec: "זיהוי מכשולים עד כ-15–20 מטרים",
      anchor: [432, 272], label: [20, 370]
    },
    {
      id: "ai", tag: "יחידת עיבוד AI", n: 4, name: "יחידת עיבוד חכמה לבינה מלאכותית (AI)", short: "מוח AI",
      func: "מחשב זעיר וחזק (כמו NVIDIA Jetson) שמעבד את התמונות באמצעות מודל בינה מלאכותית שאומן לזהות פתחי מחילות וסימנים לפעילות מכרסמים.",
      why: "הניתוח מתבצע כבר באוויר, כך שהחוקרים מקבלים ממצאים מוכנים ולא אלפי תמונות.",
      spec: "משולב עם בקר הטיסה, ה\"מוח\" שמייצב את הרחפן",
      anchor: [480, 292], label: [20, 480]
    },
    {
      id: "battery", tag: "סוללה נטענת", n: 5, name: "סוללה נטענת", short: "סוללה",
      func: "סוללת ליתיום-פולימר שמספקת חשמל למנועים, למצלמה, לחיישנים וליחידת העיבוד.",
      why: "כשהסוללה עומדת להיגמר, הרחפן חוזר לבד לנקודת ההמראה.",
      spec: "כ-30 דקות טיסה · החלפה מהירה בשטח",
      anchor: [452, 232], label: [20, 90]
    },
    {
      id: "wireless", tag: "תקשורת אלחוטית", n: 6, name: "מערכת תקשורת אלחוטית", short: "תקשורת",
      func: "אנטנות שמשדרות את התמונות והנתונים בזמן אמת למחשב או לטאבלט של החוקרים.",
      why: "אפשר לראות את המפה נבנית עוד בזמן שהרחפן באוויר.",
      spec: "טווח של כמה קילומטרים",
      anchor: [643, 264], label: [780, 280]
    },
    {
      id: "motors", tag: "מנועים ומדחפים", n: 7, name: "4 מנועים ומדחפים", short: "מדחפים",
      func: "ארבעה מנועים חשמליים מסובבים את המדחפים. שניים מסתובבים עם כיוון השעון ושניים נגדו, וכך הרחפן נשאר יציב.",
      why: "רחפן עם ארבעה מדחפים (Quadcopter) יכול לרחף במקום אחד, בדיוק כמו בז שמרחף מעל טרף!",
      spec: "ריחוף יציב לצילום מדויק בגובה 20 מטרים",
      anchor: [240, 250], label: [20, 280]
    }
  ];

  function prop(cx, cy, rx, ry, dur, p) {
    return `
      <g transform="translate(${cx},${cy})">
        <ellipse rx="${rx}" ry="${ry}" fill="url(#${p}-disc)" />
        <g>
          <animateTransform attributeName="transform" type="scale" values="1 1;-1 1;1 1" dur="${dur}s" repeatCount="indefinite"/>
          <ellipse rx="${rx - 4}" ry="${Math.max(2, ry * 0.35)}" fill="#1d2329" opacity=".55"/>
        </g>
        <ellipse rx="6" ry="3" fill="#9aa4ad"/>
      </g>`;
  }
  function motor(cx, topY, w, h, p) {
    return `
      <rect x="${cx - w / 2}" y="${topY}" width="${w}" height="${h}" rx="4" fill="url(#${p}-metal)"/>
      <ellipse cx="${cx}" cy="${topY}" rx="${w / 2}" ry="${w / 6}" fill="#6f7a84"/>
      <rect x="${cx - w / 2}" y="${topY + h * 0.55}" width="${w}" height="3" fill="#d6204f" opacity=".9"/>`;
  }

  function svg(opt = {}) {
    const p = opt.prefix || "d";
    const labels = opt.labels !== false;
    const cone = opt.cone !== false;
    const parts = {};
    PARTS.forEach(x => (parts[x.id] = x));

    let lbl = "";
    if (labels) {
      PARTS.forEach(x => {
        const [lx, ly] = x.label, [ax, ay] = x.anchor;
        const left = lx < 500;
        const ex = left ? lx + 200 : lx, ey = ly + 23;
        lbl += `
        <g class="dlabel" data-part="${x.id}" tabindex="0" role="button" aria-label="${x.name}">
          <line x1="${ex}" y1="${ey}" x2="${ax}" y2="${ay}" class="dl-line" marker-end="url(#${p}-arrow)"/>
          <circle cx="${ax}" cy="${ay}" r="9" class="dl-ring"/>
          <rect x="${lx}" y="${ly}" width="200" height="46" rx="23" class="dl-pill"/>
          <circle cx="${lx + 177}" cy="${ey}" r="16" class="dl-num"/>
          <text x="${lx + 177}" y="${ey + 6}" text-anchor="middle" class="dl-numt">${x.n}</text>
          <text x="${lx + 152}" y="${ey + 6}" direction="rtl" text-anchor="start" class="dl-text">${x.tag}</text>
        </g>`;
      });
    }

    return `
<svg viewBox="${opt.viewBox || "0 0 1000 600"}" xmlns="http://www.w3.org/2000/svg" class="drone-svg" role="img" aria-label="שרטוט הרחפן וחלקיו">
  <defs>
    <linearGradient id="${p}-body" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#4a535d"/><stop offset=".45" stop-color="#2a3138"/><stop offset="1" stop-color="#171b20"/>
    </linearGradient>
    <linearGradient id="${p}-metal" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#2a3036"/><stop offset=".5" stop-color="#77828c"/><stop offset="1" stop-color="#2a3036"/>
    </linearGradient>
    <radialGradient id="${p}-disc"><stop offset="0" stop-color="#cfe3ef" stop-opacity=".05"/><stop offset=".8" stop-color="#cfe3ef" stop-opacity=".28"/><stop offset="1" stop-color="#cfe3ef" stop-opacity=".05"/></radialGradient>
    <radialGradient id="${p}-lens" cx=".4" cy=".35"><stop offset="0" stop-color="#9fd8ff"/><stop offset=".35" stop-color="#1b4f7a"/><stop offset="1" stop-color="#05121f"/></radialGradient>
    <linearGradient id="${p}-cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fe3a0" stop-opacity=".55"/><stop offset="1" stop-color="#7fe3a0" stop-opacity="0"/></linearGradient>
    <linearGradient id="${p}-batt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3c14b"/><stop offset="1" stop-color="#c98a12"/></linearGradient>
    <marker id="${p}-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="dl-arrow"/></marker>
  </defs>

  ${cone ? `<g class="scan-cone">
    <path d="M486,382 L515,382 L640,600 L360,600 Z" fill="url(#${p}-cone)"/>
    <line x1="380" y1="560" x2="620" y2="560" stroke="#7fe3a0" stroke-width="2" opacity=".7">
      <animate attributeName="y1" values="420;590;420" dur="2.6s" repeatCount="indefinite"/>
      <animate attributeName="y2" values="420;590;420" dur="2.6s" repeatCount="indefinite"/>
      <animate attributeName="x1" values="455;370;455" dur="2.6s" repeatCount="indefinite"/>
      <animate attributeName="x2" values="545;630;545" dur="2.6s" repeatCount="indefinite"/>
    </line>
  </g>` : ""}

  <!-- זרועות ומנועים אחוריים -->
  <g class="part" data-part="motors">
    <line x1="455" y1="255" x2="330" y2="210" stroke="#3a424a" stroke-width="12" stroke-linecap="round"/>
    <line x1="545" y1="255" x2="670" y2="210" stroke="#3a424a" stroke-width="12" stroke-linecap="round"/>
    ${motor(330, 196, 22, 18, p)}${motor(670, 196, 22, 18, p)}
    ${prop(330, 194, 82, 7, 0.13, p)}${prop(670, 194, 82, 7, 0.11, p)}
  </g>

  <!-- אנטנות -->
  <g class="part" data-part="wireless">
    <line x1="360" y1="222" x2="357" y2="262" stroke="#20262c" stroke-width="5" stroke-linecap="round"/>
    <line x1="640" y1="222" x2="643" y2="262" stroke="#20262c" stroke-width="5" stroke-linecap="round"/>
    <circle cx="357" cy="264" r="4" fill="#d6204f"/><circle cx="643" cy="264" r="4" fill="#d6204f"/>
    <g fill="none" stroke="#3fae5a" stroke-width="2.5" stroke-linecap="round" class="waves">
      <path d="M655,252 q8,12 0,24"><animate attributeName="opacity" values="0;1;0" dur="1.6s" repeatCount="indefinite"/></path>
      <path d="M665,246 q13,18 0,36"><animate attributeName="opacity" values="0;1;0" dur="1.6s" begin=".3s" repeatCount="indefinite"/></path>
      <path d="M345,252 q-8,12 0,24"><animate attributeName="opacity" values="0;1;0" dur="1.6s" repeatCount="indefinite"/></path>
      <path d="M335,246 q-13,18 0,36"><animate attributeName="opacity" values="0;1;0" dur="1.6s" begin=".3s" repeatCount="indefinite"/></path>
    </g>
  </g>

  <!-- רגלי נחיתה -->
  <g class="gear" stroke="#2b3138" stroke-linecap="round" fill="none">
    <path d="M452,312 L420,400" stroke-width="8"/><path d="M548,312 L580,400" stroke-width="8"/>
    <path d="M378,402 L462,402" stroke-width="9"/><path d="M538,402 L622,402" stroke-width="9"/>
  </g>

  <!-- סוללה -->
  <g class="part" data-part="battery">
    <rect x="440" y="224" width="120" height="24" rx="6" fill="url(#${p}-batt)"/>
    <rect x="440" y="224" width="120" height="6" rx="3" fill="#fff" opacity=".25"/>
    <g fill="#1f7a3e"><rect x="530" y="234" width="5" height="8" rx="1"/><rect x="538" y="234" width="5" height="8" rx="1"/><rect x="546" y="234" width="5" height="8" rx="1"/></g>
    <rect x="452" y="234" width="38" height="8" rx="2" fill="#7a5208" opacity=".5"/>
  </g>

  <!-- גוף -->
  <g class="body">
    <path d="M410,262 Q414,242 440,242 L560,242 Q586,242 590,262 L594,300 Q594,316 576,316 L424,316 Q406,316 406,300 Z" fill="url(#${p}-body)"/>
    <path d="M418,252 Q430,246 446,246 L556,246 Q572,246 582,252" stroke="#8a96a1" stroke-width="2" fill="none" opacity=".6"/>
    <rect x="412" y="306" width="176" height="5" rx="2.5" fill="#d6204f"/>
  </g>

  <!-- חיישני מכשולים -->
  <g class="part" data-part="sensors">
    <rect x="418" y="262" width="40" height="20" rx="10" fill="#101418"/>
    <circle cx="430" cy="272" r="6" fill="url(#${p}-lens)"/><circle cx="446" cy="272" r="6" fill="url(#${p}-lens)"/>
    <rect x="542" y="262" width="40" height="20" rx="10" fill="#101418"/>
    <circle cx="554" cy="272" r="6" fill="url(#${p}-lens)"/><circle cx="570" cy="272" r="6" fill="url(#${p}-lens)"/>
  </g>

  <!-- יחידת AI (חלון שקוף) -->
  <g class="part" data-part="ai">
    <rect x="468" y="256" width="64" height="44" rx="8" fill="#0b1a12" stroke="#3fae5a" stroke-width="1.5"/>
    <rect x="486" y="266" width="28" height="24" rx="3" fill="#17301f" stroke="#7fe3a0" stroke-width="1.5"/>
    <g stroke="#7fe3a0" stroke-width="1.2" opacity=".85">
      <path d="M472,270 H486 M472,278 H486 M472,286 H486 M514,270 H528 M514,278 H528 M514,286 H528"/>
    </g>
    <text x="500" y="282" text-anchor="middle" font-size="9" font-weight="700" fill="#7fe3a0" font-family="Heebo, sans-serif">AI</text>
    <rect x="486" y="266" width="28" height="24" rx="3" fill="#7fe3a0" opacity=".0"><animate attributeName="opacity" values="0;.35;0" dur="1.8s" repeatCount="indefinite"/></rect>
  </g>

  <!-- זרועות ומנועים קדמיים -->
  <g class="part" data-part="motors">
    <line x1="430" y1="270" x2="240" y2="240" stroke="#2f363d" stroke-width="16" stroke-linecap="round"/>
    <line x1="570" y1="270" x2="760" y2="240" stroke="#2f363d" stroke-width="16" stroke-linecap="round"/>
    ${motor(240, 222, 30, 26, p)}${motor(760, 222, 30, 26, p)}
    <circle cx="240" cy="254" r="4" fill="#ff4b4b"/><circle cx="760" cy="254" r="4" fill="#3fe07a"/>
    ${prop(240, 218, 100, 9, 0.1, p)}${prop(760, 218, 100, 9, 0.12, p)}
  </g>

  <!-- GPS -->
  <g class="part" data-part="gps">
    <rect x="496" y="182" width="8" height="44" fill="#2b3138"/>
    <rect x="472" y="166" width="56" height="14" fill="#e9edf0"/>
    <ellipse cx="500" cy="180" rx="28" ry="9" fill="#c9d0d6"/>
    <ellipse cx="500" cy="166" rx="28" ry="9" fill="#ffffff"/>
    <text x="500" y="170" text-anchor="middle" font-size="9" font-weight="800" fill="#2b3138" font-family="Heebo, sans-serif">GPS</text>
  </g>

  <!-- מצלמה וגימבל -->
  <g class="part" data-part="camera">
    <rect x="488" y="314" width="24" height="10" rx="3" fill="#2b3138"/>
    <path d="M470,330 L470,322 L530,322 L530,330" stroke="#3a424a" stroke-width="6" fill="none"/>
    <rect x="474" y="334" width="52" height="46" rx="10" fill="url(#${p}-body)"/>
    <circle cx="500" cy="358" r="17" fill="#0c0f12"/>
    <circle cx="500" cy="358" r="13" fill="url(#${p}-lens)"/>
    <circle cx="495" cy="353" r="3.5" fill="#fff" opacity=".7"/>
    <circle cx="520" cy="340" r="2.5" fill="#ff4b4b"><animate attributeName="opacity" values="1;.2;1" dur="1s" repeatCount="indefinite"/></circle>
  </g>

  ${lbl}
</svg>`;
  }

  window.DroneArt = { PARTS, svg };
})();
