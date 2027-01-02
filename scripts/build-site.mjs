import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compareWageShift2026Vs2027, RATES_2027 } from "../src/lib/payrollEngine.mjs";
import {
  buildDatasetJsonLd,
  buildGeoFiles,
  isTrackedAffiliateUrl,
  partnerLinkAttrs,
  renderPartnerCaptureModal,
  sortAffiliatesTrackedFirst,
} from "./geoAffiliateHelper.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

const config = JSON.parse(fs.readFileSync(path.join(ROOT, "config", "site.config.json"), "utf8"));
const roles = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "roles.json"), "utf8"));
const siteUrl = config.siteUrl.replace(/\/+$/, "");

const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const fmt = (n) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(Number(n) || 0);
const fmt2 = (n) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0);

const ensureDir = (d) => fs.mkdirSync(d, { recursive: true });
const writeOut = (rel, content) => { const f = path.join(DIST, rel); ensureDir(path.dirname(f)); fs.writeFileSync(f, content, "utf8"); };
const copyFile = (s, d) => { const f = path.join(DIST, d); ensureDir(path.dirname(f)); fs.copyFileSync(path.join(ROOT, s), f); };

if (fs.existsSync(DIST)) fs.rmSync(DIST, { recursive: true, force: true });
ensureDir(DIST);
copyFile("src/assets/styles.css", "assets/styles.css");
copyFile("src/assets/og-product.png", "assets/og-product.png");

const buildDigitalOffer = ({ name, price, url, sku, currency = "GBP", country = "GB" }) => ({
  "@type": "Offer",
  name,
  sku,
  price: String(price),
  priceCurrency: currency,
  availability: "https://schema.org/InStock",
  url,
  shippingDetails: {
    "@type": "OfferShippingDetails",
    shippingRate: { "@type": "MonetaryAmount", value: "0", currency },
    shippingDestination: { "@type": "DefinedRegion", addressCountry: country },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" },
      transitTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" },
    },
  },
  hasMerchantReturnPolicy: {
    "@type": "MerchantReturnPolicy",
    applicableCountry: country,
    returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
  },
});
copyFile("src/assets/app.js", "assets/app.js");
copyFile("src/lib/payrollEngine.mjs", "assets/payrollEngine.mjs");

// Free ICS calendar
writeOut("downloads/uk-employer-2027-deadlines.ics", `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//PayShift UK//Spring 2027 Small Employer Deadlines//EN
CALSCALE:GREGORIAN
BEGIN:VEVENT
UID:simpler-recycling-2027@payshift-uk
DTSTAMP:20261222T000000Z
DTSTART;VALUE=DATE:20270331
SUMMARY:Simpler Recycling Deadline (England Firms <10 FTE)
DESCRIPTION:Mandatory waste separation (food, dry recycling, card & residual) applies to all micro-firms from 31 March 2027.
END:VEVENT
BEGIN:VEVENT
UID:nlw-2027@payshift-uk
DTSTAMP:20261222T000000Z
DTSTART;VALUE=DATE:20270401
SUMMARY:UK National Living Wage Rise (£13.21/hr)
DESCRIPTION:New statutory minimum wage rates apply: 21+ £13.21, 18-20 £11.27, 16-17 & Apprentice £8.31.
END:VEVENT
BEGIN:VEVENT
UID:bik-payrolling-2027@payshift-uk
DTSTAMP:20261222T000000Z
DTSTART;VALUE=DATE:20270406
SUMMARY:Mandatory Payrolling of Benefits in Kind (BIK)
DESCRIPTION:Company cars, vans, fuel & medical benefits must be reported through PAYE payroll from 6 April 2027.
END:VEVENT
END:VCALENDAR
`);

const sitemapEntries = [];
const registerPage = (route, html, { priority = "0.75", changefreq = "monthly" } = {}) => {
  const norm = route === "/" ? "/" : `/${route.replace(/^\/+|\/+$/g, "")}/`;
  writeOut(norm === "/" ? "index.html" : `${norm.slice(1)}index.html`, html);
  sitemapEntries.push({ loc: `${siteUrl}${norm}`, lastmod: config.lastUpdated, changefreq, priority });
};

const jsonLd = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;

const amazonUrl = (item) => {
  const tag = (config.amazonAssociateTag || "").trim();
  if (!tag) return item.url;
  const sep = item.url.includes("?") ? "&" : "?";
  return `${item.url}${sep}tag=${encodeURIComponent(tag)}`;
};

const renderAmazonProducts = () => {
  const items = Array.isArray(config.amazonProducts) ? config.amazonProducts : [];
  if (items.length === 0) return "";
  return `<div style="margin-top:32px;">
  <h2 style="margin:0 0 8px;">UK Workplace Compliance Essentials (Amazon UK)</h2>
  <p style="font-size:0.9rem;color:var(--ink-soft);margin:0 0 16px;">Mandatory posters, first-aid kits, GDPR accident books, and shift tracking hardware for small UK employers. As an Amazon Associate I earn from qualifying purchases.</p>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:18px;">
${items.map((p) => `<div class="card" style="display:flex;flex-direction:column;">
  <div class="mtd-pill" style="align-self:flex-start;margin-bottom:8px;">${esc(p.badge)}</div>
  <h3 style="margin:0 0 6px;">${esc(p.title)}</h3>
  <p style="font-size:0.92rem;margin:0 0 10px;">${esc(p.bestFor)}</p>
  <ul style="font-size:0.87rem;padding-left:18px;margin:0 0 14px;">${(p.highlights || []).map((h) => `<li>${esc(h)}</li>`).join("")}</ul>
  <a class="btn btn-secondary btn-sm" style="margin-top:auto;" href="${esc(amazonUrl(p))}" target="_blank" rel="noopener noreferrer sponsored">${esc(p.ctaLabel || "Browse on Amazon UK")} &rarr;</a>
</div>`).join("\n")}
  </div>
</div>`;
};

const renderAffiliates = () => `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:18px;">
${sortAffiliatesTrackedFirst(config.affiliates).map((a) => `<div class="card" style="display:flex;flex-direction:column;">
  <div class="mtd-pill" style="align-self:flex-start;margin-bottom:8px;">${esc(a.badge)}</div>
  <h3 style="margin:0 0 6px;">${esc(a.name)}</h3>
  <p style="font-size:0.85rem;color:var(--ink-soft);margin:0 0 8px;">${esc(a.priceNote)}</p>
  <p style="font-size:0.92rem;margin:0 0 10px;">${esc(a.bestFor)}</p>
  <ul style="font-size:0.87rem;padding-left:18px;margin:0 0 14px;">${a.highlights.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>
  <a class="btn btn-secondary btn-sm" style="margin-top:auto;" href="${esc(a.url)}" target="_blank" rel="noopener sponsored"${partnerLinkAttrs(a)}>Compare ${esc(a.name)} &rarr;</a>
</div>`).join("\n")}
</div>`;

const renderHeader = () => `<header class="site-header"><div class="container nav-inner">
  <a class="brand" href="/"><span class="brand-mark" style="border-bottom-color:#7c3aed;">PS</span><span>${esc(config.brand)}</span></a>
  <nav class="nav-links" aria-label="Main navigation">
    <a href="/#roles">Roles (${roles.length})</a>
    <a href="/simpler-recycling-2027/">Simpler Recycling</a>
    <a href="/payrolling-benefits-2027/">BIK Payrolling</a>
    <a href="/hr-consultants/">HR &amp; Advisors</a>
    <a class="btn btn-primary btn-sm" href="/toolkit/">Compliance Pack (£${config.tier1LaunchPriceGbp})</a>
  </nav>
</div></header>`;

const renderFooter = () => `<footer class="site-footer"><div class="container"><div class="footer-grid">
  <div><h4>${esc(config.brand)}</h4><p style="margin:0 0 10px;color:#94a3b8;">Free UK small employer calculator for the April 2027 NLW rise (£13.21), 15% Employer NI, Simpler Recycling (&lt;10 FTE) &amp; BIK payrolling.</p><a href="/downloads/uk-employer-2027-deadlines.ics" download>Download Free 2027 Employer .ics</a></div>
  <div><h4>Spring 2027 Hubs</h4><ul>
    <li><a href="/">NLW £13.21 True Cost Calculator</a></li>
    <li><a href="/simpler-recycling-2027/">Simpler Recycling (&lt;10 FTE) Guide</a></li>
    <li><a href="/payrolling-benefits-2027/">Mandatory BIK Payrolling Guide</a></li>
    <li><a href="/hr-consultants/">HR White-Label Pack (£${config.tier2LaunchPriceGbp})</a></li>
    <li><a href="/partners/">Partners &amp; Sponsorships</a></li>
    <li><a href="/embed/">Free Embeddable Widget</a></li>
  </ul></div>
  <div><h4>Popular Roles</h4><ul>${roles.slice(0, 6).map((r) => `<li><a href="/roles/${r.slug}/">${esc(r.name)}</a></li>`).join("")}</ul></div>
</div><div style="border-top:1px solid rgba(255,255,255,0.12);margin-top:20px;padding-top:14px;font-size:0.84rem;display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;"><strong style="color:#e2e8f0;">Related free tools:</strong><a href="https://quarterkituk.co.uk/" target="_blank" rel="noopener">QuarterKit UK</a><a href="https://invoicemint-90u.pages.dev/" target="_blank" rel="noopener">InvoiceMint</a><a href="https://damiensebc.github.io/landlordready-uk/" target="_blank" rel="noopener">LandlordReady UK</a><a href="https://damiensebc.github.io/stackaudit-hq/" target="_blank" rel="noopener">StackAudit HQ</a></div><div class="footer-legal"><p style="margin:0;">Informational estimates based on confirmed UK April 2027 statutory minimum wage rates &amp; HMRC guidance. Zero cookies; 100% browser-side calculations. Some links may be partner links. &copy; ${new Date().getFullYear()} ${esc(config.brand)}.</p></div></div></footer>`;

const cfAnalytics = config.cloudflareAnalyticsToken ? `\n  <script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${esc(config.cloudflareAnalyticsToken)}"}'></script>` : "";
const skimlinksScript = config.skimlinksPublisherId ? `\n  <script defer src="https://s.skimresources.com/js/${esc(config.skimlinksPublisherId)}.skimlinks.js"></script>` : "";
const layout = ({ title, description, canonicalPath, ldBlocks = [], body, isHome = false }) => `<!DOCTYPE html>
<html lang="en-GB"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(title)}</title><meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${esc(siteUrl + canonicalPath)}">
  <meta property="og:type" content="${isHome ? "website" : "article"}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
  <meta name="google-site-verification" content="${esc(config.gscVerification)}">
  <link rel="stylesheet" href="/assets/styles.css">
  ${ldBlocks.map(jsonLd).join("\n  ")}${cfAnalytics}
</head><body>${renderHeader()}<main>${body}</main>${renderFooter()}${renderPartnerCaptureModal({
  brand: config.brand,
  leadFormAction: config.leadFormAction || "",
  toolkitUrl: "/toolkit/",
  toolkitLabel: `Employer Compliance Pack (£${config.tier1LaunchPriceGbp})`,
  livePartner: config.affiliates.find((a) => isTrackedAffiliateUrl(a.url)) || null,
})}<script type="module" src="/assets/app.js"></script>${skimlinksScript}</body></html>`;

const renderLeadCard = (goal = "Free April 2027 NLW £13.21 & Simpler Recycling Employer Checklist", idAttr = "") => `<div class="card"${idAttr ? ` id="${esc(idAttr)}"` : ""} style="background:linear-gradient(135deg,#0f172a,#1e293b);color:#fff;margin-top:24px;">
    <h2 style="color:#fff;margin-top:0;">${esc(goal)}</h2>
    <p style="color:#cbd5e1;margin:0 0 14px;">Get the 31 Mar 2027 recycling, 1 Apr NLW £13.21 &amp; 6 Apr BIK payrolling action list free — zero spam.</p>
    <form data-lead-form data-action="${esc(config.leadFormAction || "")}" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
      <input type="email" name="email" required placeholder="you@company.co.uk" aria-label="Email address" style="flex:1;min-width:220px;padding:10px 12px;border-radius:var(--radius-sm);border:1px solid #475569;">
      <input type="hidden" name="segment" value="UK Small Employer">
      <input type="hidden" name="goal" value="${esc(goal)}">
      <button type="submit" class="btn btn-primary">Send Free Checklist</button>
    </form>
    <div data-lead-out aria-live="polite" style="display:none;margin-top:10px;font-size:0.9rem;"></div>
  </div>`;

const calcCard = ({ ageBand = "21+", hours = 37.5, count = 5, heading = "True Cost of Staff Calculator (1 April 2027)" } = {}) => `<div class="card" data-payroll-calc id="calculator">
  <h2 style="margin-top:0;">${esc(heading)}</h2>
  <div data-video-banner hidden style="margin:0 0 14px;padding:12px 14px;border-radius:var(--radius-sm);background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;font-size:0.9rem;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;">
    <span data-video-banner-text><strong>Welcome from our video!</strong> Your April 2027 staff cost scenario is pre-loaded below.</span>
    <a class="btn btn-primary btn-sm" href="/toolkit/">Get April 2027 Employer Pack (£${config.tier1LaunchPriceGbp}) &rarr;</a>
  </div>
  <div class="btn-row" style="margin-bottom:14px;">
    <button type="button" class="btn btn-secondary btn-sm" data-preset='{"ageBand":"21+","hours":32,"count":4,"ea":true}'>Small Cafe (4 Staff)</button>
    <button type="button" class="btn btn-secondary btn-sm" data-preset='{"ageBand":"21+","hours":37.5,"count":8,"ea":true}'>Care / Retail (8 Staff)</button>
    <button type="button" class="btn btn-secondary btn-sm" data-preset='{"ageBand":"apprentice","hours":35,"count":2,"ea":false}'>2 Apprentices</button>
  </div>
  <div class="two-col" style="margin-bottom:14px;">
    <div>
      <div class="field"><label for="psAge">Age / Statutory Band</label><select id="psAge" data-field="ageBand" style="width:100%;padding:10px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);">
        <option value="21+"${ageBand === "21+" ? " selected" : ""}>21+ National Living Wage (£13.21/hr)</option>
        <option value="18-20"${ageBand === "18-20" ? " selected" : ""}>18–20 Development Rate (£11.27/hr)</option>
        <option value="16-17"${ageBand === "16-17" ? " selected" : ""}>16–17 Rate (£8.31/hr)</option>
        <option value="apprentice"${ageBand === "apprentice" ? " selected" : ""}>Apprentice Year 1 (£8.31/hr)</option>
      </select></div>
      <div class="field"><label for="psHrs">Hours per Week (per employee)</label><input id="psHrs" type="number" step="0.5" min="1" max="60" data-field="hoursPerWeek" value="${hours}" style="width:100%;padding:10px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);"></div>
      <div class="field"><label for="psCnt">Number of Staff in Band</label><input id="psCnt" type="number" min="1" max="500" data-field="headcount" value="${count}" style="width:100%;padding:10px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);"></div>
    </div>
    <div>
      <div class="field"><label for="psCur">Current Hourly Rate Override (optional, £)</label><input id="psCur" type="number" step="0.01" min="0" data-field="currentRate" placeholder="Leave blank for 2026 statutory" style="width:100%;padding:10px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);"></div>
      <label style="display:flex;gap:8px;align-items:center;margin:10px 0;cursor:pointer;"><input type="checkbox" data-field="pension" checked> Include 3% Auto-Enrolment Pension</label>
      <label style="display:flex;gap:8px;align-items:center;margin:10px 0;cursor:pointer;"><input type="checkbox" data-field="holiday"> Add 12.07% Rolled-Up Holiday Pay</label>
      <label style="display:flex;gap:8px;align-items:center;margin:10px 0;cursor:pointer;"><input type="checkbox" data-field="ea"> Eligible for £10,500 Employment Allowance</label>
    </div>
  </div>
  <div data-out="banner" class="mtd-banner tone-warning" style="margin-bottom:14px;"></div>
  <div class="kpi-grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin-bottom:0;">
    <div class="kpi-box"><div class="kpi-label">New True Hourly Cost</div><div class="kpi-value" data-out="effHourly">£0</div><div style="font-size:0.78rem;color:var(--ink-soft);"><span data-out="rate26">£0</span> &rarr; <span data-out="rate27">£0</span> base</div></div>
    <div class="kpi-box"><div class="kpi-label">Cost / Employee / Yr</div><div class="kpi-value" data-out="perYr27">£0</div><div style="font-size:0.78rem;color:var(--ink-soft);">NI: <span data-out="perNi27">£0</span> &bull; Pen: <span data-out="perPen27">£0</span></div></div>
    <div class="kpi-box"><div class="kpi-label">Total Team (2027/28)</div><div class="kpi-value" data-out="team27">£0</div><div style="font-size:0.78rem;color:var(--ink-soft);">Was: <span data-out="team26">£0</span></div></div>
    <div class="kpi-box highlight"><div class="kpi-label">Extra Annual Payroll</div><div class="kpi-value" data-out="teamInc">£0</div><div style="font-size:0.78rem;color:var(--ink-soft);">+<span data-out="moInc">£0</span>/mo</div></div>
  </div>
  <div style="margin-top:16px;padding:14px 16px;border-radius:var(--radius-sm);background:var(--surface-alt);border:1px solid var(--border);display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;">
    <div style="font-size:0.9rem;"><strong>Budgeting for 1 April 2027?</strong> Grab the formula-driven wage budgeter, Simpler Recycling audit &amp; BIK checklist.</div>
    <div class="btn-row" style="margin:0;">
      <a class="btn btn-primary btn-sm" href="/toolkit/">Get April 2027 Employer Pack (£${config.tier1LaunchPriceGbp})</a>
      <a class="btn btn-secondary btn-sm" href="/downloads/uk-employer-2027-deadlines.ics" download>Free 2027 Checklist + .ics</a>
    </div>
  </div>
</div>`;

// Homepage
registerPage("/", layout({
  isHome: true,
  title: "April 2027 Minimum Wage £13.21 & Employer NI Calculator UK",
  description: "Calculate true UK staff cost from 1 April 2027: NLW £13.21, 15% Employer NI, 3% pension & 12.07% holiday pay, plus Simpler Recycling & BIK rules.",
  canonicalPath: "/",
  ldBlocks: [
    buildDatasetJsonLd({
      config,
      siteUrl,
      name: "UK April 2027 £13.21 NLW, 15% Employer NI & Role Cost Dataset",
      description: "True employer cost benchmarks across UK hospitality, retail, care, and cleaning roles from 1 April 2027.",
      keywords: ["UK NLW 2027", "£13.21 Minimum Wage", "15% Employer NI", "Simpler Recycling 2027", "BIK Payrolling"],
    }),
    { "@context": "https://schema.org", "@type": "WebApplication", name: "PayShift UK April 2027 Payroll Cost Calculator", url: `${siteUrl}/`, applicationCategory: "BusinessApplication", offers: { "@type": "Offer", price: "0", priceCurrency: "GBP" } },
  ],
  body: `<section class="hero"><div class="container">
    <div class="eyebrow">31 Mar 2027 Simpler Recycling &bull; 1 Apr 2027 NLW £13.21 &bull; 6 Apr 2027 BIK</div>
    <h1>UK Small Employer Spring 2027 True Cost Calculator</h1>
    <p class="lead">Model exact wage rises, 15% Employer NI, auto-enrolment pension &amp; rolled-up holiday pay across ${roles.length} UK roles — and prep for Simpler Recycling (&lt;10 FTE) before March 2027.</p>
    <div class="btn-row"><a class="btn btn-primary" href="#calculator">Calculate Payroll Impact</a><a class="btn btn-secondary" href="/toolkit/">Employer Compliance Pack (£${config.tier1LaunchPriceGbp})</a><a class="btn btn-secondary" href="/downloads/uk-employer-2027-deadlines.ics" download>Free .ics Deadlines</a></div>
  </div></section>
  <section class="section"><div class="container">${calcCard()}</div></section>
  <section class="section" id="roles" style="padding-top:0;"><div class="container">
    <h2>Browse ${roles.length} UK Role Cost Calculators</h2>
    <input type="search" data-dir-search placeholder="Search role or sector (e.g. Barista, Care, Apprentice)..." style="width:100%;max-width:480px;padding:11px 14px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);margin-bottom:8px;">
    <p data-dir-count style="font-size:0.84rem;color:var(--ink-soft);margin:0 0 16px;">Showing ${roles.length} of ${roles.length} roles</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px;">
      ${roles.map((r) => `<a class="card" data-dir-card data-search="${esc(r.name + " " + r.sector)}" href="/roles/${r.slug}/" style="padding:16px;display:block;"><div class="mtd-pill" style="margin-bottom:6px;">${esc(r.sector)}</div><div style="font-weight:700;color:var(--navy);">${esc(r.name)}</div><div style="font-size:0.82rem;color:var(--ink-soft);">Band: ${esc(r.ageBand)} &bull; ${r.avgHours} hrs/wk</div></a>`).join("\n      ")}
    </div>
  </div></section>
  <section class="section" style="padding-top:0;"><div class="container">${renderLeadCard("Free April 2027 NLW £13.21 & Simpler Recycling Employer Checklist", "checklist")}</div></section>
  <section class="section" style="background:var(--surface-alt);"><div class="container"><h2>Recommended UK Payroll &amp; HR Software</h2>${renderAffiliates()}${renderAmazonProducts()}</div></section>`,
}), { priority: "1.0", changefreq: "weekly" });

// 45 Role Pages
for (const r of roles) {
  const sample = compareWageShift2026Vs2027({ ageBand: r.ageBand, hoursPerWeek: r.avgHours, headcount: 1 });
  registerPage(`/roles/${r.slug}/`, layout({
    title: `${r.name} True Cost to Employer 2027 (£${sample.rate2027.toFixed(2)}/hr) | ${config.brand}`,
    description: `Calculate the full 2027/28 cost of employing a ${r.name} in the UK at ${r.avgHours} hrs/wk: ~${fmt(sample.teamTotal2027)}/yr (${fmt2(sample.per2027.effectiveHourlyCost)}/hr incl. NI & pension).`,
    canonicalPath: `/roles/${r.slug}/`,
    ldBlocks: [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: `How much does a ${r.name} really cost a UK employer in April 2027?`, acceptedAnswer: { "@type": "Answer", text: `At ${r.avgHours} hrs/wk on the ${r.ageBand} band (£${sample.rate2027.toFixed(2)}/hr), total cost including 15% Employer NI and 3% pension is approximately ${fmt(sample.teamTotal2027)}/year (${fmt2(sample.per2027.effectiveHourlyCost)}/hr effective).` } }] }],
    body: `<section class="hero hero-compact"><div class="container"><div class="eyebrow">${esc(r.sector)} &bull; Band ${esc(r.ageBand)}</div><h1>${esc(r.name)}: True Employer Cost (April 2027)</h1><p class="lead">At ${r.avgHours} hrs/wk, statutory base pay moves to <strong>£${sample.rate2027.toFixed(2)}/hr</strong> — true employer cost is <strong>${fmt2(sample.per2027.effectiveHourlyCost)}/hr</strong> (+${fmt(sample.annualIncrease)}/yr per staff member).</p></div></section>
    <section class="section"><div class="container">
      <div class="card" style="margin-bottom:20px;"><strong>Sector Compliance Tip:</strong> ${esc(r.tip)}</div>
      ${calcCard({ ageBand: r.ageBand, hours: r.avgHours, count: 1, heading: `${r.name} Custom Cost Calculator` })}
      <div style="margin-top:24px;"><h2>Automate April 2027 Payroll &amp; Compliance</h2>${renderAffiliates()}</div>
      ${renderLeadCard(`Free ${r.name} April 2027 Employer Checklist`)}
    </div></section>`,
  }), { priority: "0.8" });
}

// Core hubs
registerPage("/simpler-recycling-2027/", layout({
  title: `Simpler Recycling 31 March 2027 Deadline (<10 FTE Micro-Firms) | ${config.brand}`,
  description: "Checklist for UK micro-businesses under 10 FTE losing their Simpler Recycling exemption on 31 March 2027: food waste, paper/card, dry recycling & residual bins.",
  canonicalPath: "/simpler-recycling-2027/",
  ldBlocks: [{ "@context": "https://schema.org", "@type": "Article", headline: "Simpler Recycling 31 March 2027 Micro-Firm Guide" }],
  body: `<section class="hero hero-compact"><div class="container"><div class="eyebrow">31 March 2027 Deadline (England)</div><h1>Simpler Recycling Guide for Businesses Under 10 FTE</h1><p class="lead">Your temporary exemption ends on 31 March 2027 — every cafe, salon, office, and shop must separate 4 waste streams prior to collection.</p></div></section>
  <section class="section"><div class="container"><div class="card"><h2>The 4 Mandatory Waste Streams</h2><ul><li><strong>Food waste:</strong> Including tea bags, coffee grounds &amp; kitchen scraps (no minimum weight).</li><li><strong>Paper &amp; card:</strong> Separate from other dry recyclables unless collector agrees in writing.</li><li><strong>Dry mixed recyclables:</strong> Glass, metal &amp; plastics.</li><li><strong>General residual waste:</strong> Landfill/non-recyclable stream.</li></ul><a class="btn btn-primary" href="/toolkit/">Download Waste Audit &amp; Employer Pack (£${config.tier1LaunchPriceGbp})</a></div>${renderLeadCard("Free 31 Mar 2027 Simpler Recycling (<10 FTE) Checklist")}</div></section>`,
}), { priority: "0.95", changefreq: "weekly" });

registerPage("/payrolling-benefits-2027/", layout({
  title: `Mandatory Payrolling of Benefits in Kind (6 April 2027) Guide | ${config.brand}`,
  description: "Prepare for HMRC mandatory real-time payrolling of company cars, vans, fuel & medical benefits from 6 April 2027 — end P11D surprises.",
  canonicalPath: "/payrolling-benefits-2027/",
  ldBlocks: [{ "@context": "https://schema.org", "@type": "Article", headline: "Mandatory BIK Payrolling from 6 April 2027" }],
  body: `<section class="hero hero-compact"><div class="container"><div class="eyebrow">6 April 2027 HMRC Rule</div><h1>Mandatory Payrolling of Benefits in Kind (BIK)</h1><p class="lead">Company cars, private-use vans, fuel cards, and private medical insurance move into real-time PAYE payroll from 6 April 2027.</p></div></section>
  <section class="section"><div class="container"><div class="card" style="margin-bottom:24px;"><h2>Ready for 6 April 2027 BIK Payrolling?</h2><p>Get our formula-driven BIK readiness checklist, NLW £13.21 budget workbook, and HMRC deadline calendar in one download.</p><div class="btn-row"><a class="btn btn-primary" href="/toolkit/">Get Compliance Pack (£${config.tier1LaunchPriceGbp})</a><a class="btn btn-secondary" href="/downloads/uk-employer-2027-deadlines.ics" download>Download Free .ics</a></div></div>${renderAffiliates()}${renderLeadCard("Free 6 April 2027 BIK Payrolling Readiness Checklist")}</div></section>`,
}), { priority: "0.9" });

registerPage("/hr-consultants/", layout({
  title: `White-Label Spring 2027 Employer Pack for HR Consultants & Bookkeepers | ${config.brand}`,
  description: "Unlimited-client white-label Excel wage modellers, Simpler Recycling audit sheets & 5 client email templates for UK HR advisors and payroll bureaus.",
  canonicalPath: "/hr-consultants/",
  ldBlocks: [{
    "@context": "https://schema.org",
    "@type": "Product",
    name: config.tier2Name,
    description: "Unlimited-client white-label Excel wage modellers, Simpler Recycling audit sheets & 5 client email templates for UK HR advisors and payroll bureaus.",
    image: [`${siteUrl}/assets/og-product.png`],
    sku: "PAYSHIFT-HR-PACK",
    brand: { "@type": "Brand", name: config.brand },
    offers: buildDigitalOffer({
      name: config.tier2Name,
      price: config.tier2LaunchPriceGbp,
      url: config.tier2CheckoutUrl || config.payhipStoreUrl,
      sku: "PAYSHIFT-HR-PACK",
      country: "GB",
    }),
  }],
  body: `<section class="hero hero-compact"><div class="container"><div class="eyebrow">B2B Unlimited-Client Licence</div><h1>White-Label 2027 Employer Pack for HR &amp; Payroll Advisors</h1><p class="lead">Onboard every SME client smoothly through NLW £13.21, Simpler Recycling &amp; BIK payrolling with unbranded spreadsheets and ready-to-send emails.</p><a class="btn btn-primary" href="${esc(config.tier2CheckoutUrl)}" target="_blank" rel="noopener">Get White-Label Licence — £${config.tier2LaunchPriceGbp}</a></div></section>`,
}), { priority: "0.9" });

registerPage("/toolkit/", layout({
  title: `PayShift UK 2027 Small Employer Compliance Packs | ${config.brand}`,
  description: "Formula-driven April 2027 NLW payroll budget spreadsheets, Simpler Recycling audit log, BIK readiness checklist & HR email templates.",
  canonicalPath: "/toolkit/",
  ldBlocks: [{ "@context": "https://schema.org", "@type": "OfferCatalog", name: "PayShift UK Digital Products" }],
  body: `<section class="hero hero-compact"><div class="container"><div class="eyebrow">One-Off Download &bull; Zero Subscriptions</div><h1>Spring 2027 Small Employer Compliance Packs</h1></div></section>
  <section class="section"><div class="container"><div class="two-col">
    <div class="card"><div class="mtd-pill">Tier 1 &bull; Small Employers</div><h2>£${config.tier1LaunchPriceGbp} <span style="font-size:0.9rem;color:var(--ink-soft);text-decoration:line-through;">£${config.tier1PriceGbp}</span></h2><h3>${esc(config.tier1Name)}</h3><ul><li>April 2027 NLW &amp; Employer NI Budgeter (.xlsx)</li><li>Simpler Recycling &lt;10 FTE Audit Log (.xlsx)</li><li>BIK &amp; Employment Rights Checklist (HTML/PDF)</li><li>UK Employer 2027 Deadlines (.ics)</li></ul><a class="btn btn-primary" href="${esc(config.tier1CheckoutUrl)}" target="_blank" rel="noopener">Get Tier 1 Pack &rarr;</a></div>
    <div class="card" style="border:2px solid var(--emerald);"><div class="mtd-pill">Tier 2 &bull; HR / Bookkeepers</div><h2>£${config.tier2LaunchPriceGbp} <span style="font-size:0.9rem;color:var(--ink-soft);text-decoration:line-through;">£${config.tier2PriceGbp}</span></h2><h3>${esc(config.tier2Name)}</h3><ul><li>Unlimited-client white-label licence</li><li>All unbranded Excel workbooks</li><li>5 client alert email templates</li></ul><a class="btn btn-primary" href="${esc(config.tier2CheckoutUrl)}" target="_blank" rel="noopener">Get Agency Licence &rarr;</a></div>
  </div>${renderAmazonProducts()}</div></section>`,
}), { priority: "0.95", changefreq: "weekly" });

registerPage("/embed/", layout({
  title: `Free Embeddable UK April 2027 NLW Calculator Widget | ${config.brand}`,
  description: "Embed our free, zero-cookie April 2027 £13.21 minimum wage true cost widget on your bookkeeping, HR, or small business blog.",
  canonicalPath: "/embed/",
  ldBlocks: [{ "@context": "https://schema.org", "@type": "WebPage", name: "Free NLW 2027 Widget" }],
  body: `<section class="hero hero-compact"><div class="container"><h1>Embed the April 2027 NLW True Cost Widget</h1></div></section>
  <section class="section"><div class="container"><div class="card"><button type="button" class="btn btn-primary btn-sm" data-copy-target="ec" style="margin-bottom:10px;">Copy Snippet</button><pre class="code-box" id="ec">&lt;iframe src="${esc(siteUrl)}/embed/widget/" width="100%" height="340" style="border:1px solid #cbd5e1;border-radius:12px;" title="UK NLW 2027 Calculator" loading="lazy"&gt;&lt;/iframe&gt;&lt;p style="font-size:12px;color:#64748b;"&gt;Powered by &lt;a href="${esc(siteUrl)}/" target="_blank" rel="noopener"&gt;PayShift UK&lt;/a&gt;&lt;/p&gt;</pre></div></div></section>`,
}));

writeOut("embed/widget/index.html", `<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>UK NLW 2027 Mini Checker</title><meta name="description" content="Embeddable April 2027 NLW true cost widget."><link rel="stylesheet" href="/assets/styles.css"><script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "WebApplication", name: "NLW 2027 Mini Widget" })}</script></head><body style="background:#fff;padding:12px;"><div class="card" data-payroll-calc style="box-shadow:none;padding:14px;"><h2 style="margin:0 0 8px;font-size:1rem;">April 2027 Staff Cost Checker (£13.21)</h2><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;"><div class="field" style="margin:0;"><label for="wHrs">Hrs/Wk</label><input id="wHrs" type="number" data-field="hoursPerWeek" value="37.5" style="width:100%;padding:6px;border:1px solid var(--border-strong);border-radius:6px;"></div><div class="field" style="margin:0;"><label for="wCnt">Staff</label><input id="wCnt" type="number" data-field="headcount" value="5" style="width:100%;padding:6px;border:1px solid var(--border-strong);border-radius:6px;"></div></div><div data-out="banner" class="mtd-banner tone-warning" style="margin:10px 0;"></div><div style="text-align:right;font-size:0.8rem;"><a href="${esc(siteUrl)}/" target="_blank" rel="noopener">Full Calculator &rarr;</a></div></div><script type="module" src="/assets/app.js"></script></body></html>`);
sitemapEntries.push({ loc: `${siteUrl}/embed/widget/`, lastmod: config.lastUpdated, changefreq: "monthly", priority: "0.4" });

registerPage("/partners/", layout({
  title: `Partners, Direct Sponsorships & 40% Affiliates | ${config.brand}`,
  description: "Partner with PayShift UK: sponsor UK April 2027 NLW, Employer NI & payroll calculator pages, license our HR white-label pack, or earn 40% Payhip commissions.",
  canonicalPath: "/partners/",
  ldBlocks: [{ "@context": "https://schema.org", "@type": "WebPage", name: "PayShift UK Partners & Sponsorships", url: `${siteUrl}/partners/` }],
  body: `<section class="hero hero-compact"><div class="container"><div class="eyebrow">Direct B2B Sponsorships &bull; White-Label &bull; 40% Affiliate</div><h1>Partner With ${esc(config.brand)}</h1><p class="lead">Reach UK small employers, HR advisors &amp; bookkeepers budgeting for April 2027 NLW (£13.21), Simpler Recycling &amp; BIK payrolling.</p></div></section>
  <section class="section"><div class="container"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px;">
    <div class="card"><h3>Direct B2B Sponsorships</h3><p>Feature your payroll, HR software, or pension platform across all ${roles.length} UK employer role calculators.</p><p style="font-weight:700;color:var(--navy);">From £499/mo &bull; Direct invoice</p>${config.contactEmail ? `<a class="btn btn-primary btn-sm" href="mailto:${esc(config.contactEmail)}?subject=PayShift%20UK%20Sponsorship">Enquire Now &rarr;</a>` : `<a class="btn btn-secondary btn-sm" href="/toolkit/">View Live Packs &rarr;</a>`}</div>
    <div class="card"><h3>HR &amp; Bookkeeper White-Label</h3><p>Distribute unbranded April 2027 wage budgeters &amp; recycling checklists to unlimited SME clients.</p><p style="font-weight:700;color:var(--navy);">£${config.tier2LaunchPriceGbp} one-off &bull; Unlimited clients</p><a class="btn btn-secondary btn-sm" href="/hr-consultants/">View Agency Pack &rarr;</a></div>
    <div class="card"><h3>40% Payhip Affiliate Program</h3><p>Promote PayShift UK compliance packs (£${config.tier1LaunchPriceGbp}–£${config.tier2LaunchPriceGbp}) to your HR/SME audience and earn 40% per sale.</p><p style="font-weight:700;color:var(--navy);">£0 to join &bull; Monthly payouts</p><a class="btn btn-primary btn-sm" href="${esc(config.payhipAffiliateUrl || config.payhipStoreUrl)}" target="_blank" rel="noopener">Open Payhip Store &rarr;</a></div>
  </div></div></section>`,
}), { priority: "0.6" });

// sitemap, robots, _headers, IndexNow
writeOut("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries.map((e) => `  <url><loc>${esc(e.loc)}</loc><lastmod>${e.lastmod}</lastmod><changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`).join("\n")}\n</urlset>\n`);
const { llmsTxt, llmsFullTxt } = buildGeoFiles({
  config,
  siteUrl,
  summary: "Free UK small employer true-cost calculator for the 1 April 2027 £13.21 National Living Wage, 15% Employer NI, 3% pension, 12.07% holiday accrual, Simpler Recycling (<10 FTE), and mandatory BIK payrolling.",
  facts: [
    `National Living Wage (21+) from 1 April 2027: £${RATES_2027.nlw21Plus}/hr.`,
    "Employer NI rate: 15% above £5,000 Secondary Threshold.",
    "Simpler Recycling expands to micro-employers (<10 FTE) on 31 March 2027.",
    "Mandatory payrolling of Benefits in Kind (BIK) starts 6 April 2027.",
  ],
  tablesMd: [
    "## Role True Cost Comparison (2026 vs 2027, 1 FTE, 37.5 hrs/wk)",
    "| Role | 2026 True Cost | 2027 True Cost | Annual Increase |",
    "| :--- | :--- | :--- | :--- |",
    ...roles.slice(0, 12).map((r) => {
      const c = compareWageShift2026Vs2027({ headcount: 1, hoursPerWeek: r.hoursPerWeek || 37.5, currentHourlyOverride: r.currentRate || null });
      return `| ${r.name} | ${fmt(c.teamTotal2026)} | ${fmt(c.teamTotal2027)} | ${fmt(c.annualIncrease)} |`;
    }),
  ].join("\n"),
  sections: [
    {
      heading: "Spring 2027 Hubs",
      items: [
        { label: "NLW £13.21 True Cost Calculator", url: `${siteUrl}/`, desc: "Model wages, NI, pension & holiday pay." },
        { label: "Simpler Recycling (<10 FTE)", url: `${siteUrl}/simpler-recycling-2027/`, desc: "31 March 2027 micro-employer compliance checklist." },
        { label: "Mandatory BIK Payrolling", url: `${siteUrl}/payrolling-benefits-2027/`, desc: "6 April 2027 employer readiness guide." },
      ],
    },
  ],
});
writeOut("llms.txt", llmsTxt);
writeOut("llms-full.txt", llmsFullTxt);
writeOut("robots.txt", `User-agent: *\nAllow: /\nAllow: /llms.txt\nAllow: /llms-full.txt\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
writeOut("_headers", `/*\n  X-Frame-Options: DENY\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n\n/assets/*\n  Cache-Control: public, max-age=604800\n\n/embed/widget/*\n  ! X-Frame-Options\n  Content-Security-Policy: frame-ancestors *\n`);
writeOut(`${config.indexNowKey}.txt`, `${config.indexNowKey}\n`);

console.log(`Built ${sitemapEntries.length} pages + sitemap.xml + robots.txt + _headers + .ics into dist/.`);
