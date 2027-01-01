import { compareWageShift2026Vs2027 } from "./payrollEngine.mjs";

const fmt = (n) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(Number(n) || 0);
const fmt2 = (n) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0);
const esc = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function initCalc(root) {
  const f = (k) => root.querySelector(`[data-field="${k}"]`);
  const set = (k, v) => { const el = root.querySelector(`[data-out="${k}"]`); if (el) el.textContent = v; };
  const ageEl = f("ageBand"), hrsEl = f("hoursPerWeek"), cntEl = f("headcount"), curEl = f("currentRate"), holEl = f("holiday"), penEl = f("pension"), eaEl = f("ea");

  // Pre-fill calculator from video/campaign query parameters
  const params = new URLSearchParams(window.location.search);
  const validBands = ["21+", "18-20", "16-17", "apprentice"];
  const qBand = (params.get("band") || "").trim();
  if (ageEl && validBands.includes(qBand)) ageEl.value = qBand;
  const qHours = Number(params.get("hours"));
  if (hrsEl && Number.isFinite(qHours) && qHours >= 1 && qHours <= 60) hrsEl.value = String(qHours);
  const qStaff = Number(params.get("staff") || params.get("count"));
  if (cntEl && Number.isFinite(qStaff) && qStaff >= 1 && qStaff <= 500) cntEl.value = String(qStaff);
  const qRate = Number(params.get("rate"));
  if (curEl && Number.isFinite(qRate) && qRate > 0) curEl.value = String(qRate);
  const qHol = (params.get("holiday") || "").toLowerCase();
  if (holEl && (qHol === "1" || qHol === "true")) holEl.checked = true;
  if (holEl && (qHol === "0" || qHol === "false")) holEl.checked = false;
  const qPen = (params.get("pension") || "").toLowerCase();
  if (penEl && (qPen === "0" || qPen === "false")) penEl.checked = false;
  if (penEl && (qPen === "1" || qPen === "true")) penEl.checked = true;
  const qEa = (params.get("ea") || "").toLowerCase();
  if (eaEl && (qEa === "1" || qEa === "true")) eaEl.checked = true;
  if (eaEl && (qEa === "0" || qEa === "false")) eaEl.checked = false;

  const srcTag = (params.get("src") || params.get("utm_source") || "").toLowerCase();
  const videoBanner = root.querySelector("[data-video-banner]");
  if (videoBanner && /(^|[^a-z])(yt|youtube|tiktok|shorts)([^a-z]|$)/.test(srcTag)) {
    videoBanner.hidden = false;
    const textEl = videoBanner.querySelector("[data-video-banner-text]");
    if (textEl) {
      const label = srcTag.includes("tiktok") ? "TikTok" : "YouTube";
      textEl.innerHTML = `<strong>Welcome from ${label}!</strong> Your April 2027 staff cost scenario is pre-loaded below — adjust your team numbers or grab the spreadsheet pack.`;
    }
  }

  const render = () => {
    const r = compareWageShift2026Vs2027({
      ageBand: ageEl?.value || "21+",
      hoursPerWeek: Number(hrsEl?.value || 37.5),
      headcount: Number(cntEl?.value || 5),
      currentHourlyOverride: Number(curEl?.value || 0) || null,
      includeRolledUpHoliday: Boolean(holEl?.checked),
      includePension: penEl ? penEl.checked : true,
      employmentAllowanceEligible: Boolean(eaEl?.checked),
    });
    set("rate26", fmt2(r.rate2026));
    set("rate27", fmt2(r.rate2027));
    set("effHourly", fmt2(r.per2027.effectiveHourlyCost));
    set("perYr27", fmt(r.per2027.totalCost));
    set("perNi27", fmt(r.per2027.employerNi));
    set("perPen27", fmt(r.per2027.employerPension));
    set("team26", fmt(r.teamTotal2026));
    set("team27", fmt(r.teamTotal2027));
    set("teamInc", fmt(r.annualIncrease));
    set("moInc", fmt(r.monthlyIncrease));
    const b = root.querySelector('[data-out="banner"]');
    if (b) {
      b.className = `mtd-banner tone-${r.annualIncrease > 0 ? "warning" : "safe"}`;
      b.innerHTML = `<div class="mtd-pill">1 April 2027 True Staff Cost Impact</div><p>Total team payroll rises <strong>+${fmt(r.annualIncrease)}/yr</strong> (<strong>+${fmt(r.monthlyIncrease)}/mo</strong>, +${r.pctIncrease.toFixed(1)}%) including 15% Employer NI${penEl?.checked ? " &amp; 3% pension" : ""}. True cost per hour: <strong>${fmt2(r.per2027.effectiveHourlyCost)}/hr</strong>.</p>`;
    }
  };

  [ageEl, hrsEl, cntEl, curEl, holEl, penEl, eaEl].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", render);
    el.addEventListener("change", render);
  });
  root.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = JSON.parse(btn.dataset.preset || "{}");
      if (ageEl && p.ageBand) ageEl.value = p.ageBand;
      if (hrsEl && p.hours) hrsEl.value = String(p.hours);
      if (cntEl && p.count) cntEl.value = String(p.count);
      if (eaEl && "ea" in p) eaEl.checked = Boolean(p.ea);
      render();
    });
  });
  render();
}

function initFilter() {
  const input = document.querySelector("[data-dir-search]");
  const cards = document.querySelectorAll("[data-dir-card]");
  const count = document.querySelector("[data-dir-count]");
  if (!input || !cards.length) return;
  const run = () => {
    const q = input.value.trim().toLowerCase();
    let n = 0;
    cards.forEach((c) => {
      const ok = !q || (c.dataset.search || "").toLowerCase().includes(q);
      c.classList.toggle("hidden", !ok);
      if (ok) n += 1;
    });
    if (count) count.textContent = `Showing ${n} of ${cards.length} roles`;
  };
  input.addEventListener("input", run);
  run();
}

function initCopy() {
  document.querySelectorAll("[data-copy-target]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const t = document.getElementById(btn.dataset.copyTarget);
      if (!t) return;
      try { await navigator.clipboard.writeText(t.textContent || ""); } catch {}
      const o = btn.textContent;
      btn.textContent = "Copied!";
      setTimeout(() => { btn.textContent = o; }, 1400);
    });
  });
}

function initLeadForms() {
  document.querySelectorAll("[data-lead-form]").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = (form.querySelector('[name="email"]')?.value || "").trim();
      const segment = form.querySelector('[name="segment"]')?.value || "";
      const goal = form.querySelector('[name="goal"]')?.value || "Free Checklist";
      const out = form.querySelector("[data-lead-out]");
      const btn = form.querySelector('button[type="submit"]');
      if (!email || !email.includes("@")) {
        if (out) { out.style.display = "block"; out.innerHTML = `<span style="color:#fca5a5;">Please enter a valid email address.</span>`; }
        return;
      }
      const action = (form.dataset.action || "").trim();
      const payload = { email, segment, goal, source: window.location.href };
      if (btn) btn.disabled = true;
      try {
        if (action) {
          const resp = await fetch(action, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(payload),
          });
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        }
        if (out) {
          out.style.display = "block";
          out.innerHTML = `<span style="color:#86efac;"><strong>Thanks!</strong> We registered <strong>${esc(email)}</strong> for ${esc(goal)}.</span>`;
        }
        form.reset();
      } catch {
        if (out) { out.style.display = "block"; out.innerHTML = `<span style="color:#fca5a5;">Could not submit right now. Please try again shortly.</span>`; }
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  });
}

document.querySelectorAll("[data-payroll-calc]").forEach(initCalc);
initFilter();
initCopy();
initLeadForms();
