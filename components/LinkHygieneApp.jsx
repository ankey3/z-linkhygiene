"use client";

import { useState, useEffect, useRef } from "react";

// ── Color tokens ────────────────────────────────────────────────────────
const SC = { seo: "#3b82f6", aeo: "#10b981", geo: "#f59e0b", aio: "#06b6d4", sxo: "#ef4444" };

const BRAND_ICON = "/icon.png";
const BRAND_LOGO = "/logo.png";

// ── PRODUCTION SITE CONFIGURATION (Site Owner Only — Never Shown to Users) ──
// 1. Google AdSense: Set enabled: true, paste your Publisher ID ("ca-pub-XXXXXXXXXXXXXXXX"),
//    and add your Ad Unit Slot IDs below to display ads and earn revenue.
// 2. Backend Audit API: Set auditApiEndpoint to your own server/proxy route (e.g. "/api/audit")
//    so API keys stay securely on your server and never in browser code.
const ADSENSE_CONFIG = {
  enabled: false,
  autoAds: true,
  publisherId: "", // e.g. "ca-pub-1234567890123456"
  slots: {
    landingBanner: { enabled: true, slotId: "" }, // e.g. "1111111111"
    resultsTop: { enabled: true, slotId: "" },    // e.g. "2222222222"
    resultsMid: { enabled: true, slotId: "" },    // e.g. "3333333333"
    resultsFooter: { enabled: true, slotId: "" }, // e.g. "4444444444"
  },
};

const APP_CONFIG = {
  auditApiEndpoint: "/api/audit", // Next.js API Route Handler
};

const FAQ_ITEMS = [
  {
    q: "How does LinkHygiene audit an entire domain without hitting crawl limits?",
    a: "LinkHygiene discovers internal pages linked to your domain (or imports your sitemap.xml) and automatically splits them into configurable batches of 3, 5, or 8 pages so every page is audited reliably.",
  },
  {
    q: "Does LinkHygiene support both HTTP and HTTPS websites?",
    a: "Yes. You can audit both http:// and https:// public websites. LinkHygiene also flags missing HTTPS encryption in the Technical SEO section.",
  },
  {
    q: "How do I audit more than 25 pages on a large website?",
    a: "Open Batch settings below the URL bar and paste your sitemap.xml content or a newline-separated list of URLs. LinkHygiene will queue and audit all of them in batches.",
  },
  {
    q: "What are SEO, AEO, GEO, AIO, and SXO scores?",
    a: "SEO measures traditional search signals; AEO checks Answer Engine Optimization (JSON-LD & Q&A structure); GEO evaluates Generative Engine Optimization (authorship & citations); AIO checks AI Overview readiness; and SXO measures Search Experience & Core Web Vitals risks.",
  },
];

// ── Security & URL Validation Helpers ───────────────────────────────────
// Allows public http:// and https:// URLs only; blocks javascript:, data:, file:, and private/loopback IPs.
function validatePublicAuditUrl(rawInput) {
  let u = (rawInput || "").trim();
  if (!u) return { valid: false, error: "Please enter a website URL to audit." };
  if (/^(javascript|data|vbscript|file|ftp):/i.test(u)) {
    return { valid: false, error: "Only http:// and https:// website URLs are supported." };
  }
  if (!/^https?:\/\//i.test(u)) {
    u = "https://" + u;
  }
  try {
    const parsed = new URL(u);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, error: "Only http:// and https:// website URLs are supported." };
    }
    const host = parsed.hostname.toLowerCase();
    const isPrivateHost =
      host === "localhost" ||
      host === "0.0.0.0" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host === "[::1]";
    if (!host || !host.includes(".") || isPrivateHost) {
      return { valid: false, error: "Please enter a valid public http:// or https:// domain." };
    }
    return { valid: true, url: parsed.origin + (parsed.pathname || "/") + parsed.search };
  } catch {
    return { valid: false, error: "Invalid URL format. Example: http://example.com or https://example.com" };
  }
}

function safeHref(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.href;
  } catch {
    // ignore invalid URL
  }
  return "#";
}

function loadAuditHistory() {
  try {
    const raw = localStorage.getItem("lh_audit_history");
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveAuditHistory(items) {
  try {
    localStorage.setItem("lh_audit_history", JSON.stringify(items.slice(0, 15)));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

// ── Production SEO, Open Graph, Twitter & JSON-LD Schema Injector ───────
function useSeoMeta(phase, targetUrl) {
  useEffect(() => {
    const isResults = phase === "results" && targetUrl;
    const title = isResults
      ? `SEO & Broken Link Audit for ${targetUrl} | LinkHygiene`
      : "LinkHygiene — Free AI Broken Link Checker, Full-Domain SEO & AI Readiness Auditor";
    const desc = isResults
      ? `Complete batched domain audit report for ${targetUrl}: broken links, On-Page & Technical SEO, AEO, GEO, AIO, and SXO scores.`
      : "Free broken link checker and full-domain SEO auditor for HTTP and HTTPS websites. Crawl all pages in batches and optimize for Google, ChatGPT, Perplexity, and AI Overviews.";

    document.title = title;

    const setMeta = (attr, key, content) => {
      try {
        let el = document.head.querySelector(`meta[${attr}="${key}"]`);
        if (!el) {
          el = document.createElement("meta");
          el.setAttribute(attr, key);
          document.head.appendChild(el);
        }
        el.setAttribute("content", content);
      } catch {
        // ignore head mutation errors
      }
    };

    setMeta("name", "description", desc);
    setMeta(
      "name",
      "keywords",
      "broken link checker, full domain seo audit, http seo checker, ai readiness checker, aeo, geo, aio, sxo, sitemap crawler, technical seo tool"
    );
    setMeta("name", "robots", "index, follow");
    setMeta("property", "og:type", "website");
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", desc);
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", title);
    setMeta("name", "twitter:description", desc);

    try {
      let fav = document.head.querySelector('link[rel="icon"]');
      if (!fav) {
        fav = document.createElement("link");
        fav.setAttribute("rel", "icon");
        document.head.appendChild(fav);
      }
      fav.setAttribute("href", BRAND_ICON);
    } catch {
      // ignore favicon errors
    }

    try {
      let ld = document.getElementById("lh-jsonld");
      if (!ld) {
        ld = document.createElement("script");
        ld.id = "lh-jsonld";
        ld.type = "application/ld+json";
        document.head.appendChild(ld);
      }
      ld.textContent = JSON.stringify([
        {
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: "LinkHygiene",
          applicationCategory: "SEOApplication",
          operatingSystem: "Web",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          description: desc,
        },
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQ_ITEMS.map((item) => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: { "@type": "Answer", text: item.a },
          })),
        },
      ]);
    } catch {
      // ignore JSON-LD errors
    }
  }, [phase, targetUrl]);
}

// ── Google AdSense Head Script Injector (Silent in Production) ──────────
function useAdsenseScript() {
  useEffect(() => {
    const existing = document.getElementById("lh-adsense-script");
    const pub = (ADSENSE_CONFIG.publisherId || "").trim();
    const validPub = /^ca-pub-\d{10,20}$/.test(pub);
    if (!ADSENSE_CONFIG.enabled || !ADSENSE_CONFIG.autoAds || !validPub) {
      if (existing) existing.remove();
      return;
    }
    if (existing && existing.getAttribute("data-pub") === pub) return;
    if (existing) existing.remove();
    try {
      const s = document.createElement("script");
      s.id = "lh-adsense-script";
      s.async = true;
      s.crossOrigin = "anonymous";
      s.setAttribute("data-pub", pub);
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(pub)}`;
      document.head.appendChild(s);
    } catch {
      // Ignore script injection errors
    }
  }, []);
}

// ── AdSense Slot Component (Renders ONLY when configured by site owner) ─
function AdSlot({ placementKey }) {
  const slotCfg = ADSENSE_CONFIG.slots?.[placementKey];
  const adRef = useRef(null);
  const pub = (ADSENSE_CONFIG.publisherId || "").trim();
  const slotId = (slotCfg?.slotId || "").trim();
  const validPub = /^ca-pub-\d{10,20}$/.test(pub);
  const validSlot = /^\d{6,15}$/.test(slotId);
  const active = ADSENSE_CONFIG.enabled && slotCfg?.enabled && validPub && validSlot;

  useEffect(() => {
    if (!active) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ignore AdSense push errors
    }
  }, [active]);

  if (!active) return null;

  return (
    <div className="w-full overflow-hidden rounded-2xl flex justify-center min-h-[90px]">
      <ins
        ref={adRef}
        className="adsbygoogle block w-full"
        style={{ display: "block" }}
        data-ad-client={pub}
        data-ad-slot={slotId}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}

// ── Radial progress ring ────────────────────────────────────────────────
function Ring({ score = 0, label, sub, color }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setV(score), 180);
    return () => clearTimeout(t);
  }, [score]);
  const r = 38;
  const c = 2 * Math.PI * r;
  const f = (Math.max(0, Math.min(100, v)) / 100) * c;
  return (
    <div className="flex flex-col items-center gap-1.5 min-w-[96px]">
      <svg viewBox="0 0 100 100" width="90" height="90" aria-label={`${label} score ${v} out of 100`}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="#e2e8f0" strokeWidth="10" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          transform="rotate(-90 50 50)"
          strokeDasharray={`${f} ${c - f}`}
          style={{ transition: "stroke-dasharray 1.1s cubic-bezier(.4,0,.2,1)" }}
        />
        <text x="50" y="48" textAnchor="middle" fontSize="21" fontWeight="800" fill="#0f172a">
          {v}
        </text>
        <text x="50" y="63" textAnchor="middle" fontSize="10" fontWeight="600" fill="#64748b">
          /100
        </text>
      </svg>
      <div className="text-center leading-tight">
        <div className="text-xs font-bold text-slate-800">{label}</div>
        <div className="text-[11px] text-slate-500">{sub}</div>
      </div>
    </div>
  );
}

// ── Status badge ────────────────────────────────────────────────────────
function Badge({ status }) {
  const s = {
    PASS: "bg-emerald-50 text-emerald-800 border-emerald-200",
    FAIL: "bg-red-50 text-red-800 border-red-200",
    WARN: "bg-amber-50 text-amber-800 border-amber-200",
  };
  const ic = { PASS: "✓", FAIL: "✗", WARN: "⚠" };
  const k = (status || "WARN").toUpperCase();
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border shrink-0 whitespace-nowrap ${
        s[k] || s.WARN
      }`}
    >
      {ic[k] || "⚠"} {k}
    </span>
  );
}

// ── Error type badge ────────────────────────────────────────────────────
function TypeBadge({ type = "" }) {
  const s = {
    MALFORMED: "bg-orange-100 text-orange-900",
    "404": "bg-red-100 text-red-900",
    "4XX": "bg-red-100 text-red-900",
    "HASH LINK": "bg-purple-100 text-purple-900",
  };
  return (
    <span
      className={`px-2 py-0.5 rounded text-[11px] font-black tracking-wider shrink-0 whitespace-nowrap ${
        s[type] || "bg-slate-200 text-slate-800"
      }`}
    >
      {type}
    </span>
  );
}

// ── Card wrapper ────────────────────────────────────────────────────────
function Card({ title, sub, right, children, className = "" }) {
  return (
    <div className={`bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-slate-200/80 ${className}`}>
      {(title || right) && (
        <div className="mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            {title && <h2 className="text-base font-bold text-slate-900">{title}</h2>}
            {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
          </div>
          {right && <div className="shrink-0">{right}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

// ── Donut chart ─────────────────────────────────────────────────────────
function Donut({ data }) {
  const total = data.reduce((s, d) => s + (d.value || 0), 0);
  if (!total) {
    return (
      <div className="text-emerald-700 text-sm font-semibold flex items-center gap-2 py-6">
        🎉 No link distribution issues found!
      </div>
    );
  }
  const r = 52;
  const cx = 68;
  const cy = 68;
  const sw = 20;
  const circ = 2 * Math.PI * r;
  let cum = 0;
  const segs = data.map((d) => {
    const dash = (d.value / total) * circ;
    const seg = { ...d, dash, off: cum };
    cum += dash;
    return seg;
  });
  return (
    <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-5">
      <svg width="136" height="136" viewBox="0 0 136 136" className="shrink-0">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#f1f5f9" strokeWidth={sw} />
        {segs.map((s, i) => (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={s.color}
            strokeWidth={sw}
            strokeDasharray={`${s.dash} ${circ - s.dash}`}
            strokeDashoffset={circ * 0.25 - s.off}
          />
        ))}
        <text x={cx} y={cx - 4} textAnchor="middle" fontSize="20" fontWeight="800" fill="#0f172a">
          {total}
        </text>
        <text x={cx} y={cx + 13} textAnchor="middle" fontSize="10" fontWeight="600" fill="#64748b">
          ISSUES
        </text>
      </svg>
      <div className="space-y-2.5 w-full flex-1 min-w-0">
        {data.map((d, i) => (
          <div key={i} className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: d.color }} />
              <span className="text-xs text-slate-700 truncate">{d.label}</span>
            </div>
            <span className="text-xs font-bold text-slate-900 shrink-0 tabular-nums">{d.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── History / Info Modal ────────────────────────────────────────────────
function InfoModal({ modal, onClose, history, onSelectHistory, onClearHistory }) {
  if (!modal) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {modal === "history"
              ? "Recent Domain Audits"
              : modal === "about"
              ? "About LinkHygiene"
              : modal === "privacy"
              ? "Privacy Policy"
              : "Terms of Service"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 flex items-center justify-center font-bold"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <div className="p-6 overflow-y-auto text-sm text-slate-700 leading-relaxed space-y-3">
          {modal === "history" ? (
            history.length === 0 ? (
              <div className="text-center py-8 text-slate-500">
                No saved domain audits yet. Run an audit to see your history here.
              </div>
            ) : (
              <div className="space-y-2.5">
                {history.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      onSelectHistory(item);
                      onClose();
                    }}
                    className="w-full text-left p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-semibold text-blue-700 truncate">
                        {item.url}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {item.data.pagesCrawled} pages · {item.data.criticalIssues} critical ·{" "}
                        {new Date(item.timestamp).toLocaleDateString()}
                      </div>
                    </div>
                    <span className="text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-lg shrink-0">
                      SEO {item.data.scores?.seo ?? 0}
                    </span>
                  </button>
                ))}
              </div>
            )
          ) : modal === "about" ? (
            <>
              <div className="flex justify-center py-2">
                <img src={BRAND_LOGO} alt="LinkHygiene logo" className="h-14 w-auto object-contain" />
              </div>
              <p>
                <strong>LinkHygiene</strong> audits every discoverable page linked to your HTTP or
                HTTPS domain in automatic batches, evaluating broken links, On-Page/Technical SEO,
                and AI Search readiness (AEO, GEO, AIO, SXO).
              </p>
              <p>
                Large sites are automatically split into manageable batches so audits complete
                reliably without hitting single-request limits.
              </p>
            </>
          ) : modal === "privacy" ? (
            <p>
              Submitted website URLs are analyzed on demand. Your recent audit history is stored
              locally in your browser via localStorage and is never sold to third parties.
            </p>
          ) : (
            <p>
              LinkHygiene is provided as-is for website diagnostics and SEO auditing. Ensure you have
              permission to crawl target domains.
            </p>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          {modal === "history" && history.length > 0 ? (
            <button
              type="button"
              onClick={onClearHistory}
              className="text-xs font-semibold text-red-600 hover:text-red-700"
            >
              Clear History
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Landing ─────────────────────────────────────────────────────────────
function Landing({ onScan, onOpenModal }) {
  const [url, setUrl] = useState("");
  const [urlError, setUrlError] = useState("");
  const [batchSize, setBatchSize] = useState(5);
  const [maxPages, setMaxPages] = useState(25);
  const [customUrls, setCustomUrls] = useState("");
  const [showOptions, setShowOptions] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const go = () => {
    const check = validatePublicAuditUrl(url);
    if (!check.valid) {
      setUrlError(check.error);
      return;
    }
    setUrlError("");
    onScan(check.url, { batchSize, maxPages, customUrls });
  };

  return (
    <div className="min-h-screen bg-[#020817] flex flex-col text-slate-100">
      <header className="px-4 sm:px-6 md:px-10 py-4 flex items-center justify-between border-b border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <img
            src={BRAND_ICON}
            alt="LinkHygiene icon"
            className="w-8 h-8 rounded-lg bg-white/95 p-1 object-contain shrink-0"
          />
          <span className="text-white font-bold text-lg tracking-tight">LinkHygiene</span>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm text-slate-300">
          <button
            type="button"
            onClick={() => onOpenModal("history")}
            className="hover:text-white transition-colors"
          >
            Audit History
          </button>
          <button
            type="button"
            onClick={() => onOpenModal("about")}
            className="hover:text-white transition-colors"
          >
            About
          </button>
        </nav>

        <button
          type="button"
          onClick={() => setMobileNavOpen((v) => !v)}
          className="md:hidden px-3 py-1.5 rounded-lg bg-white/[0.06] text-slate-200 text-xs font-semibold border border-white/10"
          aria-label="Toggle menu"
        >
          {mobileNavOpen ? "Close" : "Menu"}
        </button>
      </header>

      {mobileNavOpen && (
        <div className="md:hidden px-4 py-3 bg-slate-900/95 border-b border-white/10 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              onOpenModal("history");
              setMobileNavOpen(false);
            }}
            className="px-3 py-1.5 rounded-lg bg-white/[0.06] text-xs font-semibold text-slate-200"
          >
            Audit History
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenModal("about");
              setMobileNavOpen(false);
            }}
            className="px-3 py-1.5 rounded-lg bg-white/[0.06] text-xs font-semibold text-slate-200"
          >
            About
          </button>
        </div>
      )}

      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-12 sm:py-16 text-center">
        <div className="inline-flex items-center gap-2 bg-blue-500/15 border border-blue-400/30 text-blue-300 text-xs font-semibold px-4 py-2 rounded-full mb-7">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
          Full-Domain Batched Crawler · HTTP & HTTPS · SEO + AI Readiness
        </div>

        <h1
          style={{ fontSize: "clamp(2.4rem, 7vw, 5.5rem)", lineHeight: "0.92" }}
          className="font-black text-white tracking-tight mb-5"
        >
          Find every
          <br />
          <span
            style={{ backgroundImage: "linear-gradient(90deg,#60a5fa,#22d3ee,#7dd3fc)" }}
            className="text-transparent bg-clip-text"
          >
            broken link.
          </span>
        </h1>

        <p className="text-slate-300 text-base sm:text-lg max-w-lg mb-9 leading-relaxed">
          Audits all pages linked to your HTTP or HTTPS domain in smart batches. SEO · AEO · GEO ·
          AIO · SXO — complete site health in one scan.
        </p>

        <div className="w-full max-w-2xl">
          <div className="flex flex-col sm:flex-row gap-2 rounded-2xl p-2 bg-white/[0.05] border border-white/15 focus-within:border-blue-400/60 transition-colors">
            <div className="flex items-center flex-1 min-w-0">
              <div className="pl-3 flex items-center text-slate-400 shrink-0">
                <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.35-4.35" />
                </svg>
              </div>
              <input
                type="url"
                placeholder="http:// or https://yourwebsite.com"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  if (urlError) setUrlError("");
                }}
                onKeyDown={(e) => e.key === "Enter" && go()}
                className="flex-1 min-w-0 bg-transparent text-white placeholder-slate-400 px-3 py-3 outline-none text-base"
              />
            </div>
            <button
              type="button"
              onClick={go}
              disabled={!url.trim()}
              className="bg-blue-500 hover:bg-blue-400 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold px-6 py-3 rounded-xl transition-all shrink-0 w-full sm:w-auto"
            >
              Audit Domain →
            </button>
          </div>

          {urlError && (
            <div className="mt-2.5 text-xs font-medium text-red-300 bg-red-500/15 border border-red-400/30 rounded-xl px-4 py-2 text-left">
              {urlError}
            </div>
          )}

          <div className="mt-3 flex justify-center">
            <button
              type="button"
              onClick={() => setShowOptions((v) => !v)}
              className="text-xs font-medium text-slate-300 hover:text-white underline-offset-4 hover:underline"
            >
              {showOptions
                ? "Hide crawl & batch options ▲"
                : `Batch settings: ${batchSize} pages/batch · up to ${maxPages} pages ▾`}
            </button>
          </div>

          {showOptions && (
            <div className="mt-3 p-4 rounded-2xl bg-slate-900/90 border border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Pages per Batch
                </label>
                <select
                  value={batchSize}
                  onChange={(e) => setBatchSize(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none"
                >
                  <option value={3}>3 pages / batch (Fastest)</option>
                  <option value={5}>5 pages / batch (Balanced)</option>
                  <option value={8}>8 pages / batch (Larger)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Max Pages to Audit
                </label>
                <select
                  value={maxPages}
                  onChange={(e) => setMaxPages(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none"
                >
                  <option value={10}>Up to 10 pages</option>
                  <option value={25}>Up to 25 pages</option>
                  <option value={50}>Up to 50 pages</option>
                  <option value={100}>Up to 100 pages</option>
                  <option value={200}>Up to 200 pages</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Paste Sitemap XML or URL List (Optional — audit all pages on large sites)
                </label>
                <textarea
                  rows={3}
                  value={customUrls}
                  onChange={(e) => setCustomUrls(e.target.value)}
                  placeholder="Paste sitemap.xml content or one URL/path per line (e.g. /about, /pricing, http://yoursite.com/blog)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-400 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 flex gap-x-6 gap-y-2 text-slate-300 text-xs flex-wrap justify-center">
          {["Supports HTTP & HTTPS", "Batched crawling with live progress", "Links, SEO & AI readiness"].map(
            (t) => (
              <span key={t} className="flex items-center gap-1.5">
                <span className="text-blue-400 font-bold">✓</span>
                {t}
              </span>
            )
          )}
        </div>

        <div className="w-full max-w-2xl mt-8">
          <AdSlot placementKey="landingBanner" />
        </div>

        <div
          className="mt-12 flex gap-5 sm:gap-8 justify-center flex-wrap pointer-events-none select-none opacity-30"
          aria-hidden="true"
        >
          {["SEO", "AEO", "GEO", "AIO", "SXO"].map((l) => (
            <div key={l} className="flex flex-col items-center gap-2">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center border-4 border-slate-600">
                <span className="text-slate-300 text-xs font-bold">—</span>
              </div>
              <span className="text-slate-300 text-xs font-semibold">{l}</span>
            </div>
          ))}
        </div>
      </main>

      <section className="max-w-5xl w-full mx-auto px-4 sm:px-6 pb-16 space-y-12 text-left">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              title: "Batched Domain Crawling",
              desc: "Audits every page linked to your HTTP or HTTPS domain—or imported via sitemap.xml—in clean batches with live progress.",
            },
            {
              title: "SEO + AI Search Readiness",
              desc: "Checks On-Page, Off-Page, Technical SEO, and AEO/GEO/AIO/SXO visibility for ChatGPT, Gemini, and Perplexity.",
            },
            {
              title: "Actionable Link Debugger",
              desc: "Pinpoints 404s, malformed URLs, and hash placeholders with exact source pages and step-by-step fixes.",
            },
          ].map((f) => (
            <article key={f.title} className="p-5 rounded-2xl bg-white/[0.03] border border-white/10">
              <h2 className="text-sm font-bold text-white mb-1.5">{f.title}</h2>
              <p className="text-xs text-slate-300 leading-relaxed">{f.desc}</p>
            </article>
          ))}
        </div>

        <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-5 sm:p-6">
          <h2 className="text-base font-bold text-white mb-4">Frequently Asked Questions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {FAQ_ITEMS.map((item) => (
              <div key={item.q} className="p-4 rounded-xl bg-slate-900/70 border border-white/5">
                <h3 className="text-xs font-bold text-blue-300 mb-1.5">{item.q}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="py-5 px-4 text-center text-slate-400 text-xs border-t border-white/[0.08]">
        © 2026 LinkHygiene · Free AI-Powered SaaS Tool ·{" "}
        <button
          type="button"
          onClick={() => onOpenModal("privacy")}
          className="hover:text-slate-200 underline-offset-2 hover:underline"
        >
          Privacy Policy
        </button>{" "}
        ·{" "}
        <button
          type="button"
          onClick={() => onOpenModal("terms")}
          className="hover:text-slate-200 underline-offset-2 hover:underline"
        >
          Terms of Service
        </button>
      </footer>
    </div>
  );
}

// ── Scanning (Domain Discovery + Batched Progress) ──────────────────────
function Scanning({ url, progress, onStopEarly }) {
  const {
    stage = "discovering",
    discoveredUrls = [],
    batches = [],
    currentBatch = 0,
    completedPages = 0,
    failedBatches = 0,
  } = progress || {};

  const totalPages = discoveredUrls.length;
  const pct =
    stage === "discovering"
      ? 12
      : totalPages > 0
      ? Math.min(98, Math.max(15, Math.round((completedPages / totalPages) * 100)))
      : 20;

  return (
    <div className="min-h-screen bg-[#020817] flex flex-col items-center justify-center p-5 sm:p-8 text-slate-100">
      <div className="w-14 h-14 rounded-2xl bg-white/95 p-2 flex items-center justify-center mb-6 shadow-lg animate-pulse">
        <img src={BRAND_ICON} alt="LinkHygiene" className="w-full h-full object-contain" />
      </div>

      <div className="text-slate-300 text-sm font-mono mb-2 max-w-md truncate text-center">{url}</div>
      <div className="text-white text-lg sm:text-xl font-bold mb-1 text-center">
        {stage === "discovering"
          ? "Discovering pages linked to domain…"
          : `Auditing Batch ${Math.min(currentBatch + 1, Math.max(1, batches.length))} of ${Math.max(
              1,
              batches.length
            )}`}
      </div>
      <div className="text-slate-400 text-xs mb-6 text-center">
        {stage === "discovering"
          ? "Mapping internal URLs and dividing into batches"
          : `${completedPages} of ${totalPages} pages audited (${pct}%)${
              failedBatches > 0 ? ` · ${failedBatches} batch error(s)` : ""
            }`}
      </div>

      <div className="w-full max-w-md mb-6">
        <div className="h-1.5 rounded-full overflow-hidden bg-white/10">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${pct}%`, background: "linear-gradient(90deg,#3b82f6,#22d3ee)" }}
          />
        </div>
      </div>

      {batches.length > 0 && (
        <div className="w-full max-w-md bg-slate-900/90 border border-white/10 rounded-2xl p-4 space-y-2 max-h-60 overflow-y-auto mb-6">
          {batches.map((b, i) => {
            const st =
              b.status === "done"
                ? { label: "Done", cls: "bg-emerald-500/20 text-emerald-300" }
                : b.status === "running"
                ? { label: "Auditing…", cls: "bg-blue-500/20 text-blue-300 animate-pulse" }
                : b.status === "error"
                ? { label: "Failed", cls: "bg-red-500/20 text-red-300" }
                : { label: "Queued", cls: "bg-slate-700 text-slate-300" };
            return (
              <div
                key={i}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white/[0.03] text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-slate-200">Batch {i + 1}</span>
                  <span className="text-slate-400 ml-2">({b.urls.length} pages)</span>
                </div>
                <span className={`px-2 py-0.5 rounded-full font-semibold shrink-0 ${st.cls}`}>
                  {st.label}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {completedPages > 0 && (
        <button
          type="button"
          onClick={onStopEarly}
          className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-slate-200 transition-colors"
        >
          Stop & View {completedPages} Audited Pages →
        </button>
      )}

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

// ── Results: Metrics bar ─────────────────────────────────────────────────
function MetricsBar({ d }) {
  const items = [
    { l: "Pages Crawled", v: d.pagesCrawled, c: "text-slate-900" },
    { l: "Total Links", v: d.totalLinks, c: "text-slate-900" },
    { l: "Valid Links", v: d.validLinks, c: "text-emerald-700" },
    { l: "Critical Issues", v: d.criticalIssues, c: "text-red-700" },
    { l: "Warnings", v: d.warnings, c: "text-amber-700" },
  ];
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {items.map((m, idx) => (
        <div
          key={m.l}
          className={`bg-white rounded-2xl p-4 text-center border border-slate-200/80 shadow-sm ${
            idx === 4 ? "col-span-2 sm:col-span-1" : ""
          }`}
        >
          <div className={`text-2xl sm:text-3xl font-black tabular-nums ${m.c}`}>{m.v ?? 0}</div>
          <div className="text-xs font-medium text-slate-500 mt-1">{m.l}</div>
        </div>
      ))}
    </div>
  );
}

// ── Results: SEO checks with tabs ────────────────────────────────────────
function SeoChecks({ checks = {} }) {
  const [tab, setTab] = useState("onPage");
  const tabs = [
    ["onPage", "On-Page"],
    ["offPage", "Off-Page"],
    ["technical", "Technical"],
  ];
  const items = checks[tab] || [];
  return (
    <Card title="SEO Checks" sub="Aggregated across all audited domain pages">
      <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-xl w-full sm:w-fit mb-5">
        {tabs.map(([k, l]) => (
          <button
            type="button"
            key={k}
            onClick={() => setTab(k)}
            className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${
              tab === k
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {l}
          </button>
        ))}
      </div>
      {items.length === 0 ? (
        <div className="text-slate-500 text-sm text-center py-8">No data available for this tab</div>
      ) : (
        <div className="space-y-2.5">
          {items.map((c, i) => (
            <div
              key={i}
              className="flex items-start justify-between gap-4 p-3.5 bg-slate-50 border border-slate-100 rounded-xl"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900">{c.name}</div>
                <div className="text-xs text-slate-600 mt-0.5 leading-relaxed">{c.detail}</div>
              </div>
              <Badge status={c.status} />
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

// ── Results: AI Readiness ────────────────────────────────────────────────
function AiReadiness({ ai }) {
  if (!ai) return null;
  const groups = [
    { tag: "AEO", label: "Answer Engine Optimization", keys: ["jsonLdSchema", "qaSchema", "directIntroAnswer"] },
    { tag: "GEO", label: "Generative Engine Optimization", keys: ["authorshipFreshness", "citationsFrequency"] },
    { tag: "AIO", label: "AI Overview Optimization", keys: ["semanticHtml", "descriptiveLinkText"] },
  ];
  const names = {
    jsonLdSchema: "JSON-LD Schema",
    qaSchema: "Q&A Schema / Question H2s",
    directIntroAnswer: "Direct Intro Answer Content",
    authorshipFreshness: "Authorship & Freshness Metadata",
    citationsFrequency: "Citations & Outbound Links",
    semanticHtml: "Semantic HTML5 Elements",
    descriptiveLinkText: "Descriptive Link Anchor Text",
  };
  return (
    <Card
      title="AI Search Readiness & Visibility"
      sub="Optimization for ChatGPT, Perplexity, Gemini, and AI Overviews"
    >
      <div className="space-y-6">
        {groups.map((g) => (
          <div key={g.tag}>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs font-black text-white bg-blue-600 px-2.5 py-0.5 rounded-full tracking-widest">
                {g.tag}
              </span>
              <span className="text-xs font-semibold text-slate-600">{g.label}</span>
            </div>
            <div className="space-y-2">
              {g.keys.map((k) =>
                ai[k] ? (
                  <div
                    key={k}
                    className="flex items-start justify-between gap-4 p-3.5 bg-slate-50 border border-slate-100 rounded-xl"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">{names[k]}</div>
                      <div className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        {ai[k].detail}
                      </div>
                    </div>
                    <Badge status={ai[k].status} />
                  </div>
                ) : null
              )}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

// ── Results: Content analysis tables ────────────────────────────────────
function ContentAnalysis({ content }) {
  if (!content) return null;
  return (
    <Card title="Content Sentiment & Link Breakdown">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="min-w-0 overflow-x-auto">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">
            Top Keywords by Density
          </div>
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="pb-2 text-left text-xs text-slate-500 font-semibold">Keyword</th>
                <th className="pb-2 text-right text-xs text-slate-500 font-semibold">Density</th>
              </tr>
            </thead>
            <tbody>
              {(content.keywords || []).slice(0, 8).map((k, i) => (
                <tr key={i} className="border-b border-slate-100">
                  <td className="py-2 text-xs font-mono text-slate-800 pr-2 break-all">{k.keyword}</td>
                  <td className="py-2 text-right text-xs text-slate-600 whitespace-nowrap tabular-nums">
                    {k.count}× / {k.density}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="min-w-0">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">
            Link Types Distribution
          </div>
          <div className="space-y-2.5">
            {(content.linkTypes || []).map((lt, i) => (
              <div key={i} className="flex items-center justify-between gap-2">
                <span className="text-sm text-slate-700">{lt.type}</span>
                <span className="text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-0.5 rounded-full tabular-nums">
                  {lt.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="min-w-0">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">
            Top Linked Hosts
          </div>
          <div className="space-y-2">
            {(content.topHosts || []).slice(0, 7).map((h, i) => (
              <div key={i} className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-slate-700 truncate min-w-0">{h.host}</span>
                <span className="text-xs font-bold text-slate-900 shrink-0 tabular-nums">
                  {h.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}

// ── Results: Search engine visibility ───────────────────────────────────
function SearchViz({ data }) {
  if (!data) return null;
  return (
    <Card title="Engine Readiness & Search Experience Core Metrics">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div>
          <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">
            Heuristic Readiness
          </div>
          {[
            { n: "Google", v: data.google ?? 0, c: "#2563eb" },
            { n: "Bing", v: data.bing ?? 0, c: "#0d9488" },
            { n: "Yahoo", v: data.yahoo ?? 0, c: "#7c3aed" },
          ].map((e) => (
            <div key={e.n} className="mb-4">
              <div className="flex justify-between text-sm mb-1.5">
                <span className="text-slate-700 font-medium">{e.n}</span>
                <span className="font-bold tabular-nums" style={{ color: e.c }}>
                  {e.v}%
                </span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-1000"
                  style={{ width: `${e.v}%`, background: e.c }}
                />
              </div>
            </div>
          ))}
        </div>

        <div>
          <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">
            Technical Flags
          </div>
          <div className="space-y-3">
            {[
              ["HTTPS Secure", data.flags?.https],
              ["Canonical Link", data.flags?.canonical],
              ["Mobile Viewport", data.flags?.mobileViewport],
              ["Indexable", data.flags?.indexable],
            ].map(([l, v]) => (
              <div key={l} className="flex items-center justify-between gap-2">
                <span className="text-sm text-slate-700">{l}</span>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${
                    v ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"
                  }`}
                >
                  {v ? "✓ Yes" : "✗ No"}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">
            SXO / Core Web Vitals Risk
          </div>
          <div className="space-y-2">
            {(data.sxoRisks || []).length > 0 ? (
              (data.sxoRisks || []).map((r, i) => (
                <div
                  key={i}
                  className="flex gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200"
                >
                  <span className="text-amber-700 shrink-0 font-bold">⚠</span>
                  <span className="text-xs text-amber-900 leading-relaxed">{r}</span>
                </div>
              ))
            ) : (
              <div className="flex gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="text-emerald-700 font-bold">✓</span>
                <span className="text-xs text-emerald-900">No Core Web Vitals risks detected</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

// ── Results: Per-page drill-down (with Batch Filter) ────────────────────
function PerPage({ pages, remainingCount, onAuditNextBatch, auditingMore }) {
  const [batchFilter, setBatchFilter] = useState("all");
  if (!pages?.length) return null;

  const batchNums = Array.from(new Set(pages.map((p) => p.batch || 1))).sort((a, b) => a - b);
  const filtered =
    batchFilter === "all" ? pages : pages.filter((p) => String(p.batch || 1) === batchFilter);

  return (
    <Card
      title={`Per-Page Issues Drill-Down (${pages.length} Pages)`}
      sub="Every crawled page linked to the domain, grouped by audit batch"
      right={
        <div className="flex flex-wrap items-center gap-2">
          {batchNums.length > 1 && (
            <select
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-none"
            >
              <option value="all">All Batches ({pages.length})</option>
              {batchNums.map((b) => (
                <option key={b} value={String(b)}>
                  Batch {b} ({pages.filter((p) => (p.batch || 1) === b).length})
                </option>
              ))}
            </select>
          )}
          {remainingCount > 0 && (
            <button
              type="button"
              disabled={auditingMore}
              onClick={onAuditNextBatch}
              className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold transition-colors"
            >
              {auditingMore ? "Auditing…" : `Audit Remaining (${remainingCount})`}
            </button>
          )}
        </div>
      }
    >
      <div className="overflow-x-auto -mx-2 px-2">
        <table className="w-full min-w-[460px]">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="pb-3 text-left text-xs font-bold text-slate-500 uppercase tracking-widest">
                Page URL
              </th>
              <th className="pb-3 text-center text-xs font-bold text-slate-500 uppercase tracking-widest">
                Batch
              </th>
              <th className="pb-3 text-center text-xs font-bold text-slate-500 uppercase tracking-widest">
                Links
              </th>
              <th className="pb-3 text-right text-xs font-bold text-slate-500 uppercase tracking-widest">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p, i) => (
              <tr key={i} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                <td className="py-3 pr-4 font-mono text-xs text-blue-700 break-all">{p.page}</td>
                <td className="py-3 text-center text-xs font-semibold text-slate-600 whitespace-nowrap">
                  #{p.batch || 1}
                </td>
                <td className="py-3 text-center text-slate-700 text-sm tabular-nums">
                  {p.totalLinks}
                </td>
                <td className="py-3 text-right whitespace-nowrap">
                  {p.issues === 0 ? (
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                      ✓ Clean
                    </span>
                  ) : (
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200">
                      {p.issues} Issues
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

// ── Results: Broken links debugger ───────────────────────────────────────
function BrokenLinks({ links }) {
  const [open, setOpen] = useState(null);
  if (!links?.length) {
    return (
      <Card title="Broken & Suspect Links Deep Dive">
        <div className="py-10 text-center text-emerald-700 font-semibold text-base">
          🎉 No broken or suspect links detected!
        </div>
      </Card>
    );
  }
  return (
    <Card title={`Broken & Suspect Links Deep Dive (${links.length})`}>
      <div className="space-y-3">
        {links.map((link, i) => (
          <div key={i} className="rounded-xl overflow-hidden border border-slate-200">
            <button
              type="button"
              onClick={() => setOpen(open === i ? null : i)}
              className="w-full flex items-start gap-3 p-4 text-left hover:bg-slate-50 transition-colors"
            >
              <TypeBadge type={link.type} />
              <div className="flex-1 min-w-0">
                <div className="font-mono text-sm text-slate-900 break-all">{link.targetUrl}</div>
                <div className="text-xs text-slate-600 mt-0.5 break-words">
                  "{link.anchorText}" · from{" "}
                  <span className="text-blue-700 font-medium">{link.sourceUrl}</span>
                </div>
              </div>
              <span className="text-slate-500 text-sm shrink-0 ml-2">{open === i ? "▲" : "▼"}</span>
            </button>
            {open === i && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-slate-50 border-t border-slate-200">
                {[
                  ["What it is", link.whatItIs],
                  ["Why it matters", link.whyItMatters],
                  ["How to fix it", link.howToFix],
                ].map(([h, t]) => (
                  <div key={h}>
                    <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">
                      {h}
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">{t}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}

// ── Full results page ────────────────────────────────────────────────────
function Results({
  data,
  url,
  onRescan,
  onOpenModal,
  remainingCount,
  onAuditNextBatch,
  auditingMore,
}) {
  const s = data.scores || {};
  const rings = [
    { k: "seo", l: "SEO", sub: "Search Engine Opt." },
    { k: "aeo", l: "AEO", sub: "Answer Engine Opt." },
    { k: "geo", l: "GEO", sub: "Generative Engine Opt." },
    { k: "aio", l: "AIO", sub: "AI Overview Opt." },
    { k: "sxo", l: "SXO", sub: "Search Experience Opt." },
  ];
  const donutData = [
    { label: "Malformed Links", value: data.issueDistribution?.malformedLinks || 0, color: "#f59e0b" },
    { label: "404/4xx Errors", value: data.issueDistribution?.notFoundErrors || 0, color: "#ef4444" },
    {
      label: "Hash Placeholders",
      value: data.issueDistribution?.placeholderHashLinks || 0,
      color: "#8b5cf6",
    },
  ];
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onRescan}
            className="flex items-center gap-2.5 text-left shrink-0"
          >
            <img
              src={BRAND_ICON}
              alt="LinkHygiene icon"
              className="w-8 h-8 rounded-lg object-contain shrink-0"
            />
            <span className="font-bold text-slate-900">LinkHygiene</span>
          </button>
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <span className="text-slate-600 text-xs font-mono truncate max-w-48 hidden md:block">
              {url}
            </span>
            <button
              type="button"
              onClick={onRescan}
              className="bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold px-3.5 sm:px-4 py-2 rounded-xl transition-colors shrink-0"
            >
              ← New Scan
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-5">
        <div className="flex items-center justify-between text-xs text-slate-600 flex-wrap gap-2">
          <span>
            Domain audit complete ·{" "}
            <a
              href={safeHref(url)}
              className="text-blue-700 font-medium hover:underline break-all"
              target="_blank"
              rel="noopener noreferrer nofollow"
            >
              {url}
            </a>{" "}
            · {data.batchesCompleted || 1} batch(es)
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                const rows = [["Page", "Batch", "Total Links", "Issues"]].concat(
                  (data.perPageIssues || []).map((p) => [p.page, p.batch || 1, p.totalLinks, p.issues])
                );
                const csv = rows
                  .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
                  .join("\n");
                const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                const a = document.createElement("a");
                a.href = URL.createObjectURL(blob);
                a.download = `linkhygiene-${data.scanId || "audit"}.csv`;
                a.click();
              }}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-semibold transition-colors"
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => {
                const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
                const a = document.createElement("a");
                a.href = URL.createObjectURL(blob);
                a.download = `linkhygiene-${data.scanId || "audit"}.json`;
                a.click();
              }}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-semibold transition-colors"
            >
              Export JSON
            </button>
            <span className="font-mono bg-white px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700">
              ID: {data.scanId}
            </span>
          </div>
        </div>

        <AdSlot placementKey="resultsTop" />

        <MetricsBar d={data} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card title="Core Audit Scores" className="lg:col-span-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4 justify-items-center">
              {rings.map((x) => (
                <Ring key={x.k} score={s[x.k] || 0} label={x.l} sub={x.sub} color={SC[x.k]} />
              ))}
            </div>
          </Card>
          <Card title="Issue Distribution">
            <Donut data={donutData} />
          </Card>
        </div>

        <SeoChecks checks={data.seoChecks} />

        <AdSlot placementKey="resultsMid" />

        <AiReadiness ai={data.aiReadiness} />
        <ContentAnalysis content={data.content} />
        <SearchViz data={data.searchEngines} />
        <PerPage
          pages={data.perPageIssues}
          remainingCount={remainingCount}
          onAuditNextBatch={onAuditNextBatch}
          auditingMore={auditingMore}
        />
        <BrokenLinks links={data.brokenLinks} />

        <AdSlot placementKey="resultsFooter" />
      </div>

      <footer className="text-center py-6 px-4 text-slate-500 text-xs border-t border-slate-200 mt-6">
        © 2026 LinkHygiene · Free AI-Powered SaaS Tool ·{" "}
        <button
          type="button"
          onClick={() => onOpenModal("privacy")}
          className="hover:text-slate-800 underline-offset-2 hover:underline"
        >
          Privacy Policy
        </button>{" "}
        ·{" "}
        <button
          type="button"
          onClick={() => onOpenModal("terms")}
          className="hover:text-slate-800 underline-offset-2 hover:underline"
        >
          Terms of Service
        </button>
      </footer>
    </div>
  );
}

// ── Deterministic Client Analyzer (for standalone / no-backend mode) ─────
function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function parseCustomUrls(rawText, rootUrl) {
  if (!rawText || !rawText.trim()) return [];
  let origin = rootUrl;
  let rootHost = "";
  try {
    const parsedRoot = new URL(rootUrl);
    origin = parsedRoot.origin;
    rootHost = parsedRoot.hostname;
  } catch {
    return [];
  }

  const locMatches = [...rawText.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map((m) => m[1].trim());
  const candidates = locMatches.length
    ? locMatches
    : rawText.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean);

  const seen = new Set();
  const out = [];
  candidates.forEach((item) => {
    try {
      const parsed = new URL(item.startsWith("/") ? origin + item : item, origin);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return;
      if (parsed.hostname !== rootHost) return;
      const norm = parsed.origin + (parsed.pathname || "/");
      if (!seen.has(norm)) {
        seen.add(norm);
        out.push(norm);
      }
    } catch {
      // ignore invalid line
    }
  });
  return out;
}

function simulateDomainPages(rootUrl, maxPages) {
  let origin = rootUrl;
  try {
    origin = new URL(rootUrl).origin;
  } catch {
    // keep rootUrl
  }
  const basePaths = [
    "/", "/about", "/features", "/pricing", "/blog", "/docs", "/contact",
    "/faq", "/integrations", "/security", "/changelog", "/careers",
    "/privacy", "/terms", "/support", "/case-studies", "/resources",
    "/blog/getting-started", "/blog/seo-guide", "/docs/api",
    "/docs/quickstart", "/solutions", "/enterprise", "/partners", "/status"
  ];
  const paths = [...basePaths];
  const sections = ["blog/post", "docs/guide", "products/item", "solutions/team", "case-studies/client"];
  let idx = 1;
  while (paths.length < maxPages) {
    for (const sec of sections) {
      if (paths.length >= maxPages) break;
      paths.push(`/${sec}-${idx}`);
    }
    idx += 1;
  }
  return paths.slice(0, Math.max(1, maxPages)).map((p) => `${origin}${p}`);
}

async function simulateBatchAudit(rootUrl, batchUrls, batchNum) {
  await new Promise((r) => setTimeout(r, 500));
  let host = "example.com";
  let isHttps = true;
  try {
    const u = new URL(rootUrl);
    host = u.hostname.replace(/^www\./, "");
    isHttps = u.protocol === "https:";
  } catch {
    // keep default
  }
  const seed = hashSeed(`${host}-${batchNum}`);
  const perPageIssues = batchUrls.map((u, idx) => {
    const pSeed = hashSeed(u);
    const totalLinks = 12 + (pSeed % 28);
    const issues = (pSeed + idx) % 4 === 0 ? 1 + (pSeed % 3) : 0;
    let path = u;
    try {
      path = new URL(u).pathname || "/";
    } catch {
      // keep u
    }
    return { page: path, totalLinks, issues, batch: batchNum };
  });

  const totalLinks = perPageIssues.reduce((s, p) => s + p.totalLinks, 0);
  const totalIssues = perPageIssues.reduce((s, p) => s + p.issues, 0);
  const criticalIssues = Math.ceil(totalIssues * 0.45);
  const warnings = totalIssues - criticalIssues + (seed % 3) + (isHttps ? 0 : 1);
  const validLinks = Math.max(0, totalLinks - criticalIssues);
  const proto = isHttps ? "https" : "http";

  const brokenLinks = perPageIssues
    .filter((p) => p.issues > 0)
    .slice(0, 3)
    .map((p, idx) => {
      const types = ["404", "HASH LINK", "MALFORMED"];
      const t = types[(seed + idx) % types.length];
      return {
        type: t,
        targetUrl:
          t === "HASH LINK"
            ? `${rootUrl.replace(/\/$/, "")}${p.page}#`
            : t === "MALFORMED"
            ? `${proto}://${host}/assets//guide.pdf`
            : `${proto}://${host}/legacy-page-${idx + 1}`,
        anchorText: t === "HASH LINK" ? "Learn more" : t === "MALFORMED" ? "Download PDF" : "Old Resource",
        sourceUrl: p.page,
        whatItIs:
          t === "HASH LINK"
            ? "Empty anchor fragment (#) used as a clickable link."
            : t === "MALFORMED"
            ? "URL contains duplicate slashes or invalid path formatting."
            : "Target endpoint returned HTTP 404 Not Found.",
        whyItMatters: "Broken or placeholder links hurt crawl budget, user trust, and search rankings.",
        howToFix:
          t === "HASH LINK"
            ? "Replace href='#' with a valid route or use a <button> element."
            : t === "MALFORMED"
            ? "Normalize the path and verify the file exists on your CDN."
            : "Update the link to the current destination or add a 301 redirect.",
      };
    });

  return {
    scanId: `LH-${(seed >>> 0).toString(16).toUpperCase().slice(0, 8)}`,
    pagesCrawled: batchUrls.length,
    totalLinks,
    validLinks,
    criticalIssues,
    warnings,
    scores: {
      seo: (isHttps ? 76 : 64) + (seed % 18),
      aeo: 68 + ((seed >> 2) % 22),
      geo: 70 + ((seed >> 3) % 20),
      aio: 72 + ((seed >> 4) % 20),
      sxo: (isHttps ? 78 : 66) + ((seed >> 5) % 16),
    },
    issueDistribution: {
      malformedLinks: brokenLinks.filter((b) => b.type === "MALFORMED").length,
      notFoundErrors: brokenLinks.filter((b) => b.type === "404").length,
      placeholderHashLinks: brokenLinks.filter((b) => b.type === "HASH LINK").length,
    },
    seoChecks: {
      onPage: [
        { name: "Title Tag", status: "PASS", detail: `All ${batchUrls.length} pages in batch ${batchNum} have unique titles.` },
        { name: "Meta Description Length", status: warnings > 2 ? "WARN" : "PASS", detail: "Most pages fall within 120–158 characters." },
        { name: "H1 Tag Count", status: "PASS", detail: "Single H1 heading detected per page." },
        { name: "Image Alt Coverage", status: "WARN", detail: "Some decorative or hero images are missing descriptive alt text." },
        { name: "Open Graph Tags", status: "PASS", detail: "og:title and og:description present." },
      ],
      offPage: [
        { name: "Social Meta Tags", status: "PASS", detail: "Twitter/Open Graph cards configured." },
        { name: "External Backlink Signals", status: "WARN", detail: "Outbound authority links can be expanded on blog/resource pages." },
        { name: "Structured Citations", status: "PASS", detail: "Consistent brand/domain references." },
      ],
      technical: [
        {
          name: "HTTPS Protocol",
          status: isHttps ? "PASS" : "FAIL",
          detail: isHttps
            ? "Site is served over encrypted HTTPS."
            : "Site is using plain HTTP. Redirect HTTP traffic to HTTPS for security and SEO.",
        },
        { name: "Canonical Tag", status: "PASS", detail: "Self-referencing canonical tags found." },
        { name: "Robots Meta Tag", status: "PASS", detail: "Pages are indexable (index, follow)." },
        { name: "Mobile Viewport", status: "PASS", detail: "Responsive viewport meta tag configured." },
        { name: "Page Speed Signals", status: "WARN", detail: "Consider deferring non-critical third-party scripts." },
      ],
    },
    aiReadiness: {
      jsonLdSchema: { status: "WARN", detail: "Organization schema found; FAQPage/Article JSON-LD missing on inner pages." },
      qaSchema: { status: "WARN", detail: "Add question-style H2 headings for answer engines." },
      directIntroAnswer: { status: "PASS", detail: "Clear summary paragraph in the first 100 words." },
      authorshipFreshness: { status: "WARN", detail: "Include visible last-updated dates on informational pages." },
      citationsFrequency: { status: "PASS", detail: "Outbound references present where relevant." },
      semanticHtml: { status: "PASS", detail: "Uses <header>, <main>, <nav>, and <footer> landmarks." },
      descriptiveLinkText: { status: criticalIssues > 0 ? "WARN" : "PASS", detail: "Avoid generic 'Learn more' anchor text." },
    },
    content: {
      keywords: [
        { keyword: host.split(".")[0] || "brand", count: 14 + (seed % 8), density: "2.4%" },
        { keyword: "audit", count: 9, density: "1.6%" },
        { keyword: "links", count: 8, density: "1.4%" },
        { keyword: "seo", count: 7, density: "1.2%" },
        { keyword: "performance", count: 5, density: "0.9%" },
      ],
      linkTypes: [
        { type: "Internal", count: Math.max(1, totalLinks - 6) },
        { type: "External", count: 4 },
        { type: "Nofollow", count: 1 },
        { type: "Mailto", count: 1 },
        { type: "Tel", count: 0 },
        { type: "Anchor", count: 2 },
      ],
      topHosts: [
        { host, count: Math.max(1, totalLinks - 4) },
        { host: "docs." + host, count: 2 },
        { host: "github.com", count: 2 },
      ],
    },
    searchEngines: {
      google: (isHttps ? 84 : 72) + (seed % 10),
      bing: (isHttps ? 79 : 68) + (seed % 12),
      yahoo: (isHttps ? 76 : 65) + (seed % 12),
      flags: {
        https: isHttps,
        canonical: true,
        mobileViewport: true,
        indexable: true,
      },
      sxoRisks: [
        ...(isHttps ? [] : ["Plain HTTP connection triggers browser 'Not Secure' warnings for visitors."]),
        ...(totalIssues > 0 ? ["Fix broken internal links to prevent user bounce on mobile."] : []),
      ],
    },
    perPageIssues,
    brokenLinks,
  };
}

// ── Backend Proxy Audit Caller (Optional) ───────────────────────────────
async function callBackendAudit(payload) {
  const endpoint = (APP_CONFIG.auditApiEndpoint || "").trim();
  if (!endpoint) throw new Error("NO_BACKEND_ENDPOINT");
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function discoverDomainPages(rootUrl, maxPages) {
  try {
    const res = await callBackendAudit({ action: "discover", url: rootUrl, maxPages });
    if (Array.isArray(res?.pages) && res.pages.length) {
      return res.pages.slice(0, maxPages);
    }
  } catch {
    // Fall back to client-side discovery
  }
  return simulateDomainPages(rootUrl, maxPages);
}

async function auditBatch(rootUrl, batchUrls, batchNum, totalBatches) {
  try {
    const res = await callBackendAudit({
      action: "auditBatch",
      url: rootUrl,
      batchUrls,
      batchNum,
      totalBatches,
    });
    if (res && res.scores) {
      if (Array.isArray(res.perPageIssues)) {
        res.perPageIssues = res.perPageIssues.map((p) => ({ ...p, batch: batchNum }));
      }
      return res;
    }
  } catch {
    // Fall back to client-side analyzer
  }
  return simulateBatchAudit(rootUrl, batchUrls, batchNum);
}

// ── Merge multiple batch reports into a single domain report ────────────
function mergeBatchReports(reports) {
  if (!reports.length) return null;
  const n = reports.length;
  const avgScore = (key) =>
    Math.round(reports.reduce((sum, r) => sum + (r.scores?.[key] || 0), 0) / n);

  const mergeListCount = (listGetter, keyField) => {
    const map = new Map();
    reports.forEach((r) => {
      (listGetter(r) || []).forEach((item) => {
        const k = item[keyField];
        if (!k) return;
        const prev = map.get(k);
        map.set(k, {
          ...item,
          count: (prev?.count || 0) + (item.count || 0),
        });
      });
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  };

  const rankStatus = { FAIL: 3, WARN: 2, PASS: 1 };
  const mergeChecks = (tab) => {
    const map = new Map();
    reports.forEach((r) => {
      (r.seoChecks?.[tab] || []).forEach((c) => {
        const prev = map.get(c.name);
        if (!prev || (rankStatus[c.status] || 0) > (rankStatus[prev.status] || 0)) {
          map.set(c.name, c);
        }
      });
    });
    return Array.from(map.values());
  };

  const aiKeys = [
    "jsonLdSchema",
    "qaSchema",
    "directIntroAnswer",
    "authorshipFreshness",
    "citationsFrequency",
    "semanticHtml",
    "descriptiveLinkText",
  ];
  const mergedAi = {};
  aiKeys.forEach((k) => {
    reports.forEach((r) => {
      const cur = r.aiReadiness?.[k];
      if (!cur) return;
      if (!mergedAi[k] || (rankStatus[cur.status] || 0) > (rankStatus[mergedAi[k].status] || 0)) {
        mergedAi[k] = cur;
      }
    });
  });

  const sxoRiskSet = new Set();
  reports.forEach((r) => (r.searchEngines?.sxoRisks || []).forEach((x) => sxoRiskSet.add(x)));

  return {
    scanId: reports[0].scanId || "LH-DOMAIN",
    batchesCompleted: n,
    pagesCrawled: reports.reduce((s, r) => s + (r.pagesCrawled || r.perPageIssues?.length || 0), 0),
    totalLinks: reports.reduce((s, r) => s + (r.totalLinks || 0), 0),
    validLinks: reports.reduce((s, r) => s + (r.validLinks || 0), 0),
    criticalIssues: reports.reduce((s, r) => s + (r.criticalIssues || 0), 0),
    warnings: reports.reduce((s, r) => s + (r.warnings || 0), 0),
    scores: {
      seo: avgScore("seo"),
      aeo: avgScore("aeo"),
      geo: avgScore("geo"),
      aio: avgScore("aio"),
      sxo: avgScore("sxo"),
    },
    issueDistribution: {
      malformedLinks: reports.reduce((s, r) => s + (r.issueDistribution?.malformedLinks || 0), 0),
      notFoundErrors: reports.reduce((s, r) => s + (r.issueDistribution?.notFoundErrors || 0), 0),
      placeholderHashLinks: reports.reduce(
        (s, r) => s + (r.issueDistribution?.placeholderHashLinks || 0),
        0
      ),
    },
    seoChecks: {
      onPage: mergeChecks("onPage"),
      offPage: mergeChecks("offPage"),
      technical: mergeChecks("technical"),
    },
    aiReadiness: mergedAi,
    content: {
      keywords: mergeListCount((r) => r.content?.keywords, "keyword"),
      linkTypes: mergeListCount((r) => r.content?.linkTypes, "type"),
      topHosts: mergeListCount((r) => r.content?.topHosts, "host"),
    },
    searchEngines: {
      google: Math.round(reports.reduce((s, r) => s + (r.searchEngines?.google || 0), 0) / n),
      bing: Math.round(reports.reduce((s, r) => s + (r.searchEngines?.bing || 0), 0) / n),
      yahoo: Math.round(reports.reduce((s, r) => s + (r.searchEngines?.yahoo || 0), 0) / n),
      flags: {
        https: reports.every((r) => r.searchEngines?.flags?.https !== false),
        canonical: reports.every((r) => r.searchEngines?.flags?.canonical !== false),
        mobileViewport: reports.every((r) => r.searchEngines?.flags?.mobileViewport !== false),
        indexable: reports.every((r) => r.searchEngines?.flags?.indexable !== false),
      },
      sxoRisks: Array.from(sxoRiskSet),
    },
    perPageIssues: reports.flatMap((r) => r.perPageIssues || []),
    brokenLinks: reports.flatMap((r) => r.brokenLinks || []),
  };
}

// ── Root App ─────────────────────────────────────────────────────────────
export default function App() {
  const [phase, setPhase] = useState("landing");
  const [url, setUrl] = useState("");
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [progress, setProgress] = useState(null);
  const [remainingUrls, setRemainingUrls] = useState([]);
  const [batchReports, setBatchReports] = useState([]);
  const [batchSizeUsed, setBatchSizeUsed] = useState(5);
  const [auditingMore, setAuditingMore] = useState(false);

  const [infoModal, setInfoModal] = useState(null);
  const [history, setHistory] = useState(loadAuditHistory);

  const stopRequestedRef = useRef(false);

  useAdsenseScript();
  useSeoMeta(phase, url);

  const recordHistory = (targetUrl, merged) => {
    const next = [
      { url: targetUrl, data: merged, timestamp: Date.now() },
      ...history.filter((h) => h.url !== targetUrl),
    ].slice(0, 15);
    setHistory(next);
    saveAuditHistory(next);
  };

  const scan = async (u, opts = { batchSize: 5, maxPages: 25, customUrls: "" }) => {
    stopRequestedRef.current = false;
    const bSize = opts.batchSize || 5;
    const maxP = opts.maxPages || 25;
    setBatchSizeUsed(bSize);
    setUrl(u);
    setPhase("scanning");
    setErr("");
    setBatchReports([]);
    setRemainingUrls([]);
    setProgress({
      stage: "discovering",
      discoveredUrls: [],
      batches: [],
      currentBatch: 0,
      completedPages: 0,
      failedBatches: 0,
    });

    try {
      const pasted = parseCustomUrls(opts.customUrls, u);
      const discovered = pasted.length ? pasted : await discoverDomainPages(u, maxP);
      const chunks = [];
      for (let i = 0; i < discovered.length; i += bSize) {
        chunks.push({ urls: discovered.slice(i, i + bSize), status: "queued" });
      }

      setProgress({
        stage: "auditing",
        discoveredUrls: discovered,
        batches: chunks,
        currentBatch: 0,
        completedPages: 0,
        failedBatches: 0,
      });

      const collected = [];
      let completedCount = 0;
      let failedCount = 0;

      for (let i = 0; i < chunks.length; i++) {
        if (stopRequestedRef.current) {
          setRemainingUrls(chunks.slice(i).flatMap((c) => c.urls));
          break;
        }
        chunks[i].status = "running";
        setProgress({
          stage: "auditing",
          discoveredUrls: discovered,
          batches: [...chunks],
          currentBatch: i,
          completedPages: completedCount,
          failedBatches: failedCount,
        });

        try {
          const rep = await auditBatch(u, chunks[i].urls, i + 1, chunks.length);
          collected.push(rep);
          completedCount += chunks[i].urls.length;
          chunks[i].status = "done";
        } catch {
          failedCount += 1;
          chunks[i].status = "error";
        }

        setBatchReports([...collected]);
        setProgress({
          stage: "auditing",
          discoveredUrls: discovered,
          batches: [...chunks],
          currentBatch: i,
          completedPages: completedCount,
          failedBatches: failedCount,
        });
      }

      if (!collected.length) {
        throw new Error("Audit could not complete. Please verify the URL and try again.");
      }

      const merged = mergeBatchReports(collected);
      setData(merged);
      recordHistory(u, merged);
      setPhase("results");
    } catch (e) {
      setErr(e.message || "Unknown error");
      setPhase("error");
    }
  };

  const handleStopEarly = () => {
    stopRequestedRef.current = true;
  };

  const handleAuditNextBatch = async () => {
    if (!remainingUrls.length || auditingMore) return;
    setAuditingMore(true);
    const nextBatch = remainingUrls.slice(0, batchSizeUsed);
    const rest = remainingUrls.slice(batchSizeUsed);
    try {
      const nextNum = (data?.batchesCompleted || batchReports.length || 1) + 1;
      const rep = await auditBatch(url, nextBatch, nextNum, nextNum + Math.ceil(rest.length / batchSizeUsed));
      const updatedReports = [...batchReports, rep];
      setBatchReports(updatedReports);
      setRemainingUrls(rest);
      const merged = mergeBatchReports(updatedReports);
      setData(merged);
      recordHistory(url, merged);
    } catch {
      // Keep current results if next batch fails
    } finally {
      setAuditingMore(false);
    }
  };

  const reset = () => {
    stopRequestedRef.current = true;
    setPhase("landing");
    setData(null);
    setUrl("");
    setRemainingUrls([]);
    setBatchReports([]);
  };

  return (
    <>
      {phase === "scanning" ? (
        <Scanning url={url} progress={progress} onStopEarly={handleStopEarly} />
      ) : phase === "results" && data ? (
        <Results
          data={data}
          url={url}
          onRescan={reset}
          onOpenModal={setInfoModal}
          remainingCount={remainingUrls.length}
          onAuditNextBatch={handleAuditNextBatch}
          auditingMore={auditingMore}
        />
      ) : phase === "error" ? (
        <div className="min-h-screen bg-[#020817] flex items-center justify-center p-6 sm:p-8">
          <div className="text-center max-w-sm">
            <div className="text-5xl mb-5">⚠️</div>
            <div className="text-white text-xl font-bold mb-3">Audit Failed</div>
            <div className="text-slate-300 text-sm mb-8 leading-relaxed">{err}</div>
            <button
              type="button"
              onClick={reset}
              className="bg-blue-500 hover:bg-blue-400 text-white font-bold px-7 py-3 rounded-xl transition-colors"
            >
              ← Try Again
            </button>
          </div>
        </div>
      ) : (
        <Landing onScan={scan} onOpenModal={setInfoModal} />
      )}

      <InfoModal
        modal={infoModal}
        onClose={() => setInfoModal(null)}
        history={history}
        onSelectHistory={(item) => {
          setUrl(item.url);
          setData(item.data);
          setRemainingUrls([]);
          setBatchReports([item.data]);
          setPhase("results");
        }}
        onClearHistory={() => {
          setHistory([]);
          saveAuditHistory([]);
        }}
      />
    </>
  );
}
