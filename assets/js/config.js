/* =========================================================
   הגדרות הפרויקט – עורכים כאן פעם אחת, וזה מתעדכן בכל הדפים
   (האתר, המצגת, הפוסטר והמדריך)
   ========================================================= */
window.PROJECT = {
  name: "עין התנשמת",
  nameEn: "Owl's Eye",
  tagline: "רחפן חכם שמאתר מכרסמים בשדות וממליץ היכן להציב תיבות קינון לתנשמות ולבזים",
  school: "חטיבת הביניים אלזהראא – נצרת",
  schoolShort: "חט\"ב אלזהראא – נצרת",
  grade: "כיתה ט'",
  year: "תשפ\"ז · 2026",
  // ✏️ כתבו כאן את שמות התלמידים והמורה:
  students: ["שם תלמיד/ה 1", "שם תלמיד/ה 2", "שם תלמיד/ה 3", "שם תלמיד/ה 4"],
  teacher: "שם המורה המנחה",
  competition: "תחרות מדע וטכנולוגיה"
};

/* ממלא אוטומטית כל אלמנט עם data-cfg="name" וכו' */
document.addEventListener("DOMContentLoaded", () => {
  const P = window.PROJECT;
  document.querySelectorAll("[data-cfg]").forEach(el => {
    const v = P[el.dataset.cfg];
    if (v == null) return;
    el.textContent = Array.isArray(v) ? v.join(" · ") : v;
  });
  document.querySelectorAll("[data-cfg-list]").forEach(el => {
    const v = P[el.dataset.cfgList] || [];
    el.innerHTML = v.map(s => `<li>${s}</li>`).join("");
  });
});
