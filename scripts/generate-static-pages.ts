import fs from "node:fs";
import path from "node:path";
import { homepageFaqs } from "../src/content/homepageFaqs";
import { syncHomepageFaqs } from "./sync-homepage-faqs";
import { homepageSchema, contentPageSchema, socialImage } from "../src/lib/seo";

import { categories } from "../src/content/categories";
import { docs } from "../src/content/docs";
import { features } from "../src/content/features";
import {
  seoPages,
  seoPagesByRoute,
  type SeoFaq,
  type SeoPage,
} from "../src/content/seoPages";
import { product, site } from "../src/config/product";
import { getPricingNavigation } from "../src/lib/pricingNavigation";

const SITE_URL = site.url;
const OUTPUT_DIR = path.resolve("public");
const UPDATED_AT = "2026-09-08";
const HOMEPAGE_UPDATED_AT = "2026-12-26";

interface SupportPage {
  route: string;
  title: string;
  description: string;
  kind: "docs" | "feature";
  indexable: boolean;
  canonicalTarget?: string;
  sections: Array<{ title: string; content: string }>;
}

const supportPages: SupportPage[] = [
  ...Object.entries(docs).map(([slug, page]) => ({
    route: `docs/${slug}`,
    title: page.title,
    description: page.description,
    kind: "docs" as const,
    indexable: true,
    sections: page.sections,
  })),
  ...Object.entries(features).map(([slug, page]) => ({
    route: `features/${slug}`,
    title: page.title,
    description: page.description,
    kind: "feature" as const,
    indexable: false,
    canonicalTarget:
      slug === "editable-photo-categories"
        ? "organize-photos-with-ai"
        : slug === "downloads-cleanup"
          ? "automatic-photo-organizer"
          : "offline-ai-photo-organizer",
    sections: page.sections,
  })),
];

const redirects: Record<string, string> = {
  "blog/rename-files-automatically": "organize-photos-with-ai",
  "blog/ai-file-organizer-for-windows": "photo-organizer-windows",
  "blog/organize-work-files": "automatic-photo-organizer",
  "alternatives/dropit": "photo-organizer-windows",
};

const allKnownRoutes = new Set([
  ...seoPages.map((page) => page.route),
  ...supportPages.map((page) => page.route),
  ...Object.keys(categories).map((slug) => `category/${slug}`),
  ...Object.keys(redirects),
]);

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function stripIndent(value: string): string {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join(" ");
}

function absoluteUrl(route = ""): string {
  return `${SITE_URL}/${route ? `${route}/` : ""}`;
}

function cleanGeneratedDirectories(): void {
  for (const entry of fs.readdirSync(OUTPUT_DIR, { withFileTypes: true })) {
    if (entry.isDirectory() && entry.name !== "evidence" && entry.name !== "tools" && entry.name !== "sort-photos-by-date-taken" && entry.name !== "free-photo-organizer" && entry.name !== "legal" && entry.name !== "payment-methods") {
      fs.rmSync(path.join(OUTPUT_DIR, entry.name), {
        recursive: true,
        force: true,
      });
    }
  }
}

function writeRoute(route: string, html: string): void {
  const directory = path.join(OUTPUT_DIR, ...route.split("/"));
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, "index.html"), html, "utf8");
}

function words(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2);
}

function uniqueContent(page: SeoPage): string {
  return [
    page.title,
    page.h1,
    page.description,
    page.directAnswer,
    page.problemTitle,
    ...page.problem,
    ...page.steps,
    ...page.examples.flatMap((example) => [
      example.title,
      example.before,
      example.after,
    ]),
    page.comparison.title,
    page.comparison.summary,
    ...page.comparison.rows.flatMap((row) => [
      row.option,
      row.bestFor,
      row.tradeoff,
    ]),
    ...page.faqs.flatMap((faq) => [faq.question, faq.answer]),
  ].join(" ");
}

function shingleSet(value: string, size = 4): Set<string> {
  const tokens = words(value);
  const shingles = new Set<string>();
  for (let index = 0; index <= tokens.length - size; index += 1) {
    shingles.add(tokens.slice(index, index + size).join(" "));
  }
  return shingles;
}

function similarity(left: string, right: string): number {
  const a = shingleSet(left);
  const b = shingleSet(right);
  if (!a.size || !b.size) return 0;

  let intersection = 0;
  for (const value of a) {
    if (b.has(value)) intersection += 1;
  }

  return intersection / (a.size + b.size - intersection);
}

function validatePages(): void {
  const errors: string[] = [];
  const titles = new Map<string, string>();
  const descriptions = new Map<string, string>();

  for (const page of seoPages) {
    const pageWords = words(uniqueContent(page)).length;

    if (!/^[a-z0-9/-]+$/.test(page.route)) {
      errors.push(`${page.route}: route contains unsupported characters`);
    }
    if (pageWords < 180) {
      errors.push(`${page.route}: only ${pageWords} unique source words (minimum 180)`);
    }
    if (page.steps.length < 4) {
      errors.push(`${page.route}: needs at least 4 steps`);
    }
    if (page.examples.length < 2) {
      errors.push(`${page.route}: needs at least 2 examples`);
    }
    if (page.faqs.length < 3) {
      errors.push(`${page.route}: needs at least 3 FAQs`);
    }
    if (page.related.length + (page.contextualLinks?.length ?? 0) < 4) {
      errors.push(`${page.route}: needs at least 4 internal links`);
    }
    if (page.title.length > 65) {
      errors.push(`${page.route}: title is ${page.title.length} characters`);
    }
    if (page.description.length < 120 || page.description.length > 165) {
      errors.push(
        `${page.route}: description is ${page.description.length} characters (target 120-165)`,
      );
    }

    const previousTitle = titles.get(page.title.toLowerCase());
    if (previousTitle) {
      errors.push(`${page.route}: duplicate title also used by ${previousTitle}`);
    }
    titles.set(page.title.toLowerCase(), page.route);

    const previousDescription = descriptions.get(page.description.toLowerCase());
    if (previousDescription) {
      errors.push(
        `${page.route}: duplicate description also used by ${previousDescription}`,
      );
    }
    descriptions.set(page.description.toLowerCase(), page.route);

    for (const relatedRoute of page.related) {
      if (!allKnownRoutes.has(relatedRoute)) {
        errors.push(`${page.route}: broken related route ${relatedRoute}`);
      }
      if (relatedRoute === page.route) {
        errors.push(`${page.route}: links to itself`);
      }
    }
  }

  for (let left = 0; left < seoPages.length; left += 1) {
    for (let right = left + 1; right < seoPages.length; right += 1) {
      const score = similarity(
        uniqueContent(seoPages[left]),
        uniqueContent(seoPages[right]),
      );
      if (score >= 0.32) {
        errors.push(
          `${seoPages[left].route} and ${seoPages[right].route}: ${(score * 100).toFixed(1)}% shingle similarity`,
        );
      }
    }
  }

  if (errors.length) {
    throw new Error(`SEO quality gate failed:\n- ${errors.join("\n- ")}`);
  }
}

function breadcrumbItems(route: string, title: string) {
  if (route === "alternatives") {
    return [
      { name: "Home", url: absoluteUrl() },
      { name: title, url: absoluteUrl(route) },
    ];
  }

  const [section] = route.split("/");
  const sectionNames: Record<string, string> = {
    blog: "Guides",
    alternatives: "Comparisons",
    "use-cases": "Use Cases",
    docs: "Documentation",
    features: "Features",
    category: "Topics",
  };
  const sectionRoutes: Record<string, string> = {
    blog: "category/photos",
    alternatives: "alternatives",
    "use-cases": "category/photos",
    docs: "docs/how-it-works",
    features: "ai-photo-organizer",
    category: "",
  };

  if (!sectionNames[section]) {
    return [
      { name: "Home", url: absoluteUrl() },
      { name: title, url: absoluteUrl(route) },
    ];
  }

  return [
    { name: "Home", url: absoluteUrl() },
    { name: sectionNames[section], url: absoluteUrl(sectionRoutes[section]) },
    { name: title, url: absoluteUrl(route) },
  ];
}

function schemaForPage(page: SeoPage): object {
  const breadcrumbs = breadcrumbItems(page.route, page.h1);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "Galoria AI",
        url: `${SITE_URL}/`,
        sameAs: ["https://github.com/galoria-ai"],
        parentOrganization: {
          "@type": "Organization",
          "@id": "https://computoraai.com/#organization",
          name: "Computora AI",
          url: "https://computoraai.com/",
        },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: "Galoria AI",
        url: `${SITE_URL}/`,
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      ...contentPageSchema(page),
      {
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbs.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: item.name,
          item: item.url,
        })),
      },
      {
        "@type": "FAQPage",
        mainEntity: page.faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      },
    ],
  };
}

function basicSchema(route: string, title: string, description: string): object {
  const breadcrumbs = breadcrumbItems(route, title);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "Galoria AI",
        url: `${SITE_URL}/`,
        sameAs: ["https://github.com/galoria-ai"],
        parentOrganization: {
          "@type": "Organization",
          "@id": "https://computoraai.com/#organization",
          name: "Computora AI",
          url: "https://computoraai.com/",
        },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: "Galoria AI",
        url: `${SITE_URL}/`,
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "WebPage",
        "@id": `${absoluteUrl(route)}#page`,
        url: absoluteUrl(route),
        name: title,
        description,
        dateModified: UPDATED_AT,
        inLanguage: "en",
        isPartOf: { "@id": `${SITE_URL}/#website` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbs.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: item.name,
          item: item.url,
        })),
      },
    ],
  };
}

function analyticsHead(): string {
  const consentScript = '<script src="/privacy-consent.js"></script>';
  if (!site.analyticsMeasurementId) return consentScript;
  return `${consentScript}
    <script>
      (function () {
        function loadAnalytics() {
          if (!window.SitePrivacy?.optionalServicesAllowed() || window.gtag) return;
          window.dataLayer = window.dataLayer || [];
          window.gtag = function () { window.dataLayer.push(arguments); };
          window.gtag('js', new Date());
          window.gtag('config', '${site.analyticsMeasurementId}', {'anonymize_ip': true});
          var script = document.createElement('script');
          script.async = true;
          script.src = 'https://www.googletagmanager.com/gtag/js?id=${site.analyticsMeasurementId}';
          document.head.appendChild(script);
        }
        loadAnalytics();
        document.addEventListener('galoria:consent-change', loadAnalytics);
      })();
    </script>`;
}

function renderPricingRoute(route: string, prefix = ""): string {
  const navigation = getPricingNavigation(route);
  if (!navigation) return "";
  return `${prefix}<section data-pricing-route aria-label="Galoria pricing" style="border-top:1px solid var(--line);padding-top:24px"><p style="color:var(--muted);margin:0 0 8px">${escapeHtml(navigation.context)}</p><a href="${navigation.href}" style="display:inline-flex;align-items:center;min-height:44px">See pricing</a></section>`;
}

function pageStyles(): string {
  return `
    :root{color-scheme:dark;--bg:#0d0b12;--card:#191521;--line:#332d3e;--text:#f5f1f7;--muted:#b8aebf;--primary:#bb8ff0;--accent:#ed83bb;--gradient:linear-gradient(135deg,var(--primary),var(--accent))}
    *{box-sizing:border-box}
    body{margin:0;padding-top:64px;background:var(--bg);color:var(--text);font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;line-height:1.7;-webkit-font-smoothing:antialiased}
    a{color:#d0a7ff}a:focus-visible{outline:2px solid var(--primary);outline-offset:3px}
    .container{width:min(calc(100% - 40px),1024px);margin-inline:auto}
    .site-header{position:fixed;z-index:50;inset:0 0 auto;border-bottom:1px solid rgba(51,45,62,.8);background:rgba(13,11,18,.86);backdrop-filter:blur(18px)}
    .site-nav{display:flex;align-items:center;justify-content:space-between;min-height:64px;gap:24px}
    .site-nav a{text-decoration:none}.brand{display:flex;align-items:center;gap:9px;color:var(--text);font-size:1.05rem;font-weight:800;white-space:nowrap}.brand img{width:32px;height:32px;object-fit:contain}
    .nav-links{display:flex;align-items:center;gap:26px}.nav-links a{color:var(--muted);font-size:.875rem}.nav-links a:hover{color:white}
    .nav-cta{padding:9px 18px;border-radius:8px;background:var(--gradient);color:#21172b!important;font-size:.875rem;font-weight:800;white-space:nowrap}.mobile-menu{display:none;padding:7px 11px;border:1px solid var(--line);border-radius:8px;color:var(--muted)!important;font-size:1.1rem}
    .hero{padding:56px 0 64px;border-bottom:1px solid var(--line)}
    .eyebrow{color:#d0a7ff;font-size:.8rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
    h1{max-width:850px;margin:16px 0 20px;color:white;font-size:4rem;line-height:1.08;letter-spacing:0}
    h2{margin:0 0 18px;color:white;font-size:2rem;line-height:1.25;letter-spacing:0}
    h3{margin:0 0 10px;color:white;font-size:1.2rem;line-height:1.35;letter-spacing:0}
    p{margin:0 0 18px}.lede{max-width:760px;margin:0;color:var(--muted);font-size:1.2rem;line-height:1.75}
    .breadcrumbs{padding-top:24px;color:var(--muted);font-size:.875rem}
    .breadcrumbs a{color:var(--muted)}
    main{width:min(calc(100% - 40px),900px);margin:auto;padding:64px 0 96px}
    section{margin-bottom:72px}section>p,section>ol{max-width:760px;color:var(--muted)}
    .answer,.card,.cta{border:1px solid var(--line);border-radius:12px;background:var(--card);padding:28px}
    .answer{border-color:rgba(187,143,240,.48)}
    .answer p{font-size:1.1rem;margin:0}
    .updated{margin-top:16px;color:#7f8ba0;font-size:.85rem}
    ol,ul{padding-left:26px}
    li{margin-bottom:12px}
    .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
    .card p{color:var(--muted)}
    .label{margin-bottom:4px;color:#7f8ba0;font-size:.78rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase}
    .table-wrap{max-width:100%;overflow-x:auto;border:1px solid var(--line);border-radius:12px}
    table{width:100%;min-width:680px;border-collapse:collapse;background:var(--card)}
    th,td{padding:16px;text-align:left;vertical-align:top;border-bottom:1px solid var(--line)}
    tr:last-child th,tr:last-child td{border-bottom:0}th{color:white;font-size:.9rem}
    td{color:var(--muted)}
    .comparison-sources{margin-top:10px;font-size:.82rem;line-height:1.5}
    .comparison-sources a{color:var(--accent);text-decoration:underline;text-underline-offset:3px}
    .table-hint{color:var(--muted);font-size:.85rem}
    @media(min-width:701px){.table-hint{display:none}}
    .faq{padding:22px 0;border-bottom:1px solid var(--line)}
    .faq h3{margin:0 0 8px}
    .faq p{margin:0;color:var(--muted)}
    .evidence-facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:24px 0}
    .evidence-fact{padding:18px;border:1px solid var(--line);border-radius:12px;background:var(--card)}
    .evidence-fact dt{color:#d0a7ff;font-size:.75rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
    .evidence-fact dd{margin:8px 0 0;color:white;font-size:1.05rem;font-weight:700}
    .evidence-media{display:grid;gap:18px;margin-top:24px}
    .evidence-media figure{margin:0;overflow:hidden;border:1px solid var(--line);border-radius:12px;background:var(--card)}
    .evidence-media img,.evidence-media video{display:block;width:100%;height:auto;background:#000}
    .evidence-media figcaption{padding:14px 18px;border-top:1px solid var(--line);color:var(--muted);font-size:.9rem}
    .evidence-note{padding:16px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--muted);font-size:.9rem}
    .related{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
    .related a{display:block;padding:18px;border:1px solid var(--line);border-radius:10px;background:var(--card);text-decoration:none;color:white}
    .cta{text-align:center}
    .button{display:inline-flex;align-items:center;justify-content:center;min-height:48px;margin-top:16px;padding:12px 22px;border-radius:8px;background:var(--gradient);color:#21172b;text-decoration:none;font-weight:800}.button.secondary{margin-left:8px;background:transparent;color:var(--text);border:1px solid rgba(187,143,240,.55)}
    footer{padding:48px 0;border-top:1px solid var(--line);color:var(--muted)}footer a{color:var(--muted)}
    .footer-inner{display:flex;align-items:center;justify-content:space-between;gap:28px;flex-wrap:wrap}.publisher{display:inline-flex;padding:6px 12px;border:1px solid var(--line);border-radius:999px;color:var(--muted);font-size:.7rem;font-weight:700;text-transform:uppercase;letter-spacing:.12em;text-decoration:none}
    .footer-links{display:flex;flex-wrap:wrap;justify-content:center;gap:14px;font-size:.875rem}.copyright{margin:28px 0 0;text-align:center;font-size:.75rem}
    @media(max-width:800px){.nav-links,.nav-cta{display:none}.mobile-menu{display:inline-flex}.footer-inner{flex-direction:column;text-align:center}}
    @media(max-width:700px){.container,main{width:min(calc(100% - 32px),900px)}.hero{padding:42px 0 48px}h1{font-size:2.5rem}h2{font-size:1.65rem}.lede{font-size:1.08rem}main{padding-top:48px}section{margin-bottom:56px}.answer,.card,.cta{padding:22px}.grid,.related,.evidence-facts{grid-template-columns:1fr}th,td{padding:13px;font-size:.88rem}.button.secondary{margin-left:0}.cta .button{width:100%}}`;
}

function renderPageHeader(downloadHref: string, downloadLabel: string): string {
  return `<header class="site-header"><nav class="container site-nav" aria-label="Primary navigation">
    <a class="brand" href="/"><img src="/icon-192.png" alt="" width="32" height="32">Galoria AI</a>
    <div class="nav-links"><a href="https://computoraai.com/">Computora AI</a><a href="/#features">Features</a><a href="/#how-it-works">How It Works</a><a href="/alternatives/">Comparisons</a><a href="/#download">Download</a><a href="/#faq">FAQ</a></div>
    <a class="mobile-menu" href="/#download" aria-label="Open download section">&#9776;</a>
    <a class="nav-cta" href="${downloadHref}">${downloadLabel}</a>
  </nav></header>`;
}

function renderPageFooter(): string {
  return `<footer><div class="container"><div class="footer-inner"><a class="brand" href="/"><img src="/icon-192.png" alt="" width="32" height="32">Galoria AI</a><a class="publisher" href="https://computoraai.com/">By Computora AI</a><div class="footer-links"><a href="/#download">Download</a><a href="/#features">Features</a><a href="/category/photos/">Photo guides</a><a href="/category/screenshots/">Screenshot guides</a><a href="/category/windows/">Windows guides</a><a href="/category/privacy/">Privacy guides</a><a href="/docs/install/">Install</a><a href="/docs/how-it-works/">How it works</a><a href="/docs/supported-file-types/">Supported types</a><a href="/docs/privacy/">Privacy details</a><a href="/legal/licensing/">Licensing policy</a> &middot; <a href="/legal/terms/">Terms of Service</a> &middot; <a href="/legal/privacy/">Privacy Policy</a> &middot; <a href="/legal/refunds/">Refund Policy</a><a href="/docs/troubleshooting/">Support</a><a href="https://computoraai.com/">Computora AI</a><a href="https://foldoraai.com/">Foldora AI</a><a href="https://cleanoraai.com/">Cleanora AI</a></div></div><p class="copyright">Copyright ${new Date().getFullYear()} Galoria AI. All rights reserved.</p></div><button type="button" data-galoria-privacy-open style="display:block;margin:12px auto 0;background:none;border:0;color:inherit;font:inherit;cursor:pointer;text-decoration:underline">Privacy settings</button></footer>`;
}

function relatedTitle(route: string): string {
  const page = seoPagesByRoute[route];
  if (page) return page.h1;

  const support = supportPages.find((item) => item.route === route);
  if (support) return support.title;

  const categorySlug = route.replace("category/", "");
  const category = categories[categorySlug as keyof typeof categories];
  if (category) return category.title;

  return route
    .split("/")
    .at(-1)!
    .split("-")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

function renderEvidence(page: SeoPage): string {
  if (!page.evidence) return "";

  return `<section aria-labelledby="evidence-title">
    <h2 id="evidence-title">${escapeHtml(page.evidence.title)}</h2>
    <p>${escapeHtml(page.evidence.summary)}</p>
${page.evidence.facts.length ? `<dl class="evidence-facts">
      ${page.evidence.facts
        .map(
          (fact) => `<div class="evidence-fact"><dt>${escapeHtml(fact.label)}</dt><dd>${escapeHtml(fact.value)}</dd></div>`,
        )
        .join("")}
    </dl>` : ""}
    <div class="evidence-media">
      ${page.evidence.media
        .map(
          (item) => `<figure>${
            item.kind === "video"
              ? `<video controls preload="metadata" playsinline aria-label="${escapeHtml(item.alt)}"><source src="${escapeHtml(item.src)}" type="video/mp4"></video>`
              : `<a href="${escapeHtml(item.src)}" target="_blank" rel="noopener" aria-label="Open full-size image: ${escapeHtml(item.alt)}"><img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.alt)}" width="${item.width}" height="${item.height}" loading="lazy" decoding="async"></a>`
          }<figcaption>${escapeHtml(item.caption)}</figcaption></figure>`,
        )
        .join("")}
    </div>
    <p class="evidence-note">${escapeHtml(page.evidence.note)}</p>
  </section>`;
}

function renderComparison(page: SeoPage): string {
  return `<section aria-label="Photo organizer decision table">
      <h2>${escapeHtml(page.comparison.title)}</h2>
      <p>${escapeHtml(page.comparison.summary)}</p>
${page.comparisonFirst ? '<p class="table-hint">Swipe sideways to read each tradeoff.</p>' : ""}
      <div class="table-wrap" role="region" aria-label="Compare photo organizers" tabindex="0">
        <table>
          <thead><tr><th>${escapeHtml(page.comparison.headers?.option ?? "Option")}</th><th>${escapeHtml(page.comparison.headers?.bestFor ?? "Best for")}</th><th>${escapeHtml(page.comparison.headers?.tradeoff ?? "Tradeoff")}</th></tr></thead>
          <tbody>
            ${page.comparison.rows.map((row) => `<tr><th scope="row">${escapeHtml(row.option)}</th><td>${escapeHtml(row.bestFor)}</td><td>${escapeHtml(row.tradeoff)}${row.sources ? `<div class="comparison-sources">Sources: ${row.sources.map((source) => `<a href="${escapeHtml(source.url)}">${escapeHtml(source.label)}</a>`).join(", ")}</div>` : ""}</td></tr>`).join("")}
          </tbody>
        </table>
      </div>
    </section>`;
}

function renderMainPage(page: SeoPage): string {
  const canonical = absoluteUrl(page.route);
  const breadcrumbs = breadcrumbItems(page.route, page.h1);
  const schema = JSON.stringify(schemaForPage(page)).replaceAll("<", "\\u003c");
  const isPrimaryProductPage = page.route === "ai-photo-organizer";
  const downloadHref = isPrimaryProductPage ? product.checkoutUrl : "/#download";
  const downloadLabel = isPrimaryProductPage
    ? `Buy Galoria for Windows — ${product.price.display}`
    : "Download for Windows";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(page.title)} | Galoria AI</title>
  <meta name="description" content="${escapeHtml(page.description)}">
  <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1">
  <link rel="canonical" href="${canonical}">
  <link rel="icon" href="/favicon.ico">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <meta property="og:type" content="${page.kind === "landing" ? "website" : "article"}">
  <meta property="og:title" content="${escapeHtml(page.title)}">
  <meta property="og:description" content="${escapeHtml(page.description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:site_name" content="${escapeHtml(site.name)}">
  <meta property="og:image" content="${socialImage.url}">
  <meta property="og:image:alt" content="${escapeHtml(page.title)} — ${escapeHtml(site.name)}">
  <meta property="og:image:width" content="${socialImage.width}">
  <meta property="og:image:height" content="${socialImage.height}">
  <meta property="og:locale" content="en_US">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(page.title)}">
  <meta name="twitter:image" content="${socialImage.url}">
  <meta name="twitter:description" content="${escapeHtml(page.description)}">
  <script type="application/ld+json">${schema}</script>
${analyticsHead()}
  <style>${pageStyles()}</style>
</head>
<body>
  ${renderPageHeader(downloadHref, downloadLabel)}
  <div class="container breadcrumbs" aria-label="Breadcrumb">
    ${breadcrumbs
      .map((item, index) =>
        index === breadcrumbs.length - 1
          ? `<span aria-current="page">${escapeHtml(item.name)}</span>`
          : `<a href="${item.url.replace(SITE_URL, "") || "/"}">${escapeHtml(item.name)}</a> <span aria-hidden="true">/</span> `,
      )
      .join("")}
  </div>
  <section class="hero">
    <div class="container">
      <div class="eyebrow">${escapeHtml(page.eyebrow)}</div>
      <h1>${escapeHtml(page.h1)}</h1>
      <p class="lede">${escapeHtml(page.description)}</p>
    </div>
  </section>
  <main class="container">
    <section class="answer" aria-labelledby="direct-answer">
      <h2 id="direct-answer">Direct answer</h2>
      <p>${escapeHtml(page.directAnswer)}</p>
      <div class="updated">Reviewed and updated ${escapeHtml(page.updatedAt)}</div>
    </section>
${page.comparisonFirst ? renderComparison(page) : ""}
${renderEvidence(page)}
    <section>
      <h2>${escapeHtml(page.problemTitle)}</h2>
      ${page.problem.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("")}${page.contextualLinks?.map((link) => `<p>${escapeHtml(link.before)}<a href="${escapeHtml(link.href)}">${escapeHtml(link.anchor)}</a>${escapeHtml(link.after)}</p>`).join("") ?? ""}
    </section>
    <section>
      <h2>Step-by-step workflow</h2>
      <ol>${page.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol>
    </section>
    <section>
      <h2>Use-case examples</h2>
      <div class="grid">
        ${page.examples
          .map(
            (example) => `<article class="card">
              <h3>${escapeHtml(example.title)}</h3>
              <div class="label">Before</div>
              <p>${escapeHtml(example.before)}</p>
              <div class="label">After</div>
              <p>${escapeHtml(example.after)}</p>
            </article>`,
          )
          .join("")}
      </div>
    </section>
${!page.comparisonFirst ? renderComparison(page) : ""}
    <section>
      <h2>Frequently asked questions</h2>
      ${page.faqs
        .map(
          (faq) => `<article class="faq"><h3>${escapeHtml(faq.question)}</h3><p>${escapeHtml(faq.answer)}</p></article>`,
        )
        .join("")}
    </section>
${page.sources ? `<section aria-label="Official sources"><h2>Official sources</h2><ul>${page.sources.map((source) => `<li><a href="${escapeHtml(source.url)}">${escapeHtml(source.label)}</a><p>${escapeHtml(source.note)}</p></li>`).join("")}</ul></section>` : ""}
    <section>
      <h2>Related guides</h2>
      <div class="related">
        ${page.related
          .map(
            (route) => `<a href="/${route}/">${escapeHtml(relatedTitle(route))}</a>`,
          )
          .join("")}
      </div>
    </section>
    ${renderPricingRoute(page.route) || `<section class="cta">
      <h2>Organize a folder with Galoria</h2>
      <p>Run local AI on Windows, review the proposed structure and filenames, then apply the changes you approve.</p>
      <a class="button" href="${downloadHref}">${downloadLabel}</a>
    </section>`}
  </main>
  ${renderPageFooter()}
</body>
</html>`;
}

function supportFaqs(page: SupportPage): SeoFaq[] {
  if (page.kind === "feature") {
    return [
      {
        question: `What does ${page.title.toLowerCase()} mean in Galoria?`,
        answer: page.description,
      },
      {
        question: "Can I review the result before applying changes?",
        answer:
          "Yes. Galoria is designed to show proposed organization and naming changes for review.",
      },
      {
        question: "Does this workflow require cloud file uploads?",
        answer:
          "No. Galoria performs its file organization workflow locally.",
      },
    ];
  }

  return [
    {
      question: `Where can I learn more about ${page.title.toLowerCase()}?`,
      answer:
        "Use this documentation page as the starting point and contact Galoria support if the described steps do not resolve the issue.",
    },
    {
      question: "Does Galoria work locally?",
      answer:
        "Yes. File analysis and organization are designed to run on the local device.",
    },
    {
      question: "Should I back up files before a large change?",
      answer:
        "Yes. Keep a current backup before any bulk file move operation.",
    },
  ];
}

function renderSupportPage(page: SupportPage): string {
  const canonicalRoute = page.canonicalTarget ?? page.route;
  const canonical = absoluteUrl(canonicalRoute);
  const metaDescription =
    page.description.length >= 80
      ? page.description
      : `${page.description} Review the verified formats before organizing an image folder.`;
  const robots = page.indexable
    ? "index,follow,max-snippet:-1"
    : "noindex,follow";
  const faqs = supportFaqs(page);
  const steps = page.sections.map((section) => stripIndent(section.content));
  const supportSchema = basicSchema(page.route, page.title, metaDescription) as {
    "@context": string;
    "@graph": object[];
  };
  supportSchema["@graph"].push({
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  });
  const schema = JSON.stringify(supportSchema).replaceAll("<", "\\u003c");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(page.title)} | Galoria AI</title>
  <meta name="description" content="${escapeHtml(metaDescription)}">
  <meta name="robots" content="${robots}">
  <link rel="canonical" href="${canonical}">
  <link rel="icon" href="/favicon.ico">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(page.title)}">
  <meta property="og:description" content="${escapeHtml(metaDescription)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:site_name" content="${escapeHtml(site.name)}">
  <meta property="og:image" content="${socialImage.url}">
  <meta property="og:image:alt" content="Galoria previewing a local photo-organization plan">
  <meta property="og:image:width" content="${socialImage.width}">
  <meta property="og:image:height" content="${socialImage.height}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(page.title)}">
  <meta name="twitter:image" content="${socialImage.url}">
  <meta name="twitter:description" content="${escapeHtml(metaDescription)}">
  <script type="application/ld+json">${schema}</script>
${analyticsHead()}
  <style>${pageStyles()}</style>
</head>
<body>
  ${renderPageHeader("/#download", "Download for Windows")}
  <div class="container breadcrumbs"><a href="/">Home</a> / <span>${escapeHtml(page.title)}</span></div>
  <section class="hero"><div class="container"><div class="eyebrow">${escapeHtml(page.kind)}</div><h1>${escapeHtml(page.title)}</h1><p class="lede">${escapeHtml(page.description)}</p></div></section>
  <main class="container">
    <section class="answer"><h2>Direct answer</h2><p>${escapeHtml(page.description)} Galoria keeps the organization workflow local and lets you review changes before applying them.</p></section>
    <section><h2>What to know</h2>${page.sections.map((section) => `<h3>${escapeHtml(section.title)}</h3><p>${escapeHtml(stripIndent(section.content))}</p>`).join("")}</section>
    <section><h2>Step-by-step</h2><ol>${steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol></section>
${page.route === "docs/how-it-works" ? `    <section aria-labelledby="workflow-images"><h2 id="workflow-images">What the genuine images show</h2><div class="evidence-media">
      <figure><a href="/evidence/galoria-folder-step.png" target="_blank" rel="noopener"><img src="/evidence/galoria-folder-step.png" alt="Galoria start screen with Choose folder, Analyze, Review, and Move pictures steps; no folder is selected" width="1280" height="900" loading="lazy" decoding="async"></a><figcaption>Application start screen before analysis. The four stages are visible, but no images have been analyzed or moved.</figcaption></figure>
      <figure><a href="/evidence/galoria-output.png" target="_blank" rel="noopener"><img src="/evidence/galoria-output.png" alt="Windows File Explorer showing Design Assets, Documents, Miscellaneous, Photos, and Screenshots inside Image Organizer Output" width="1875" height="961" loading="lazy" decoding="async"></a><figcaption>Demonstration output after an applied run. This shows physical folders; it does not show the per-image review screen or prove classification accuracy.</figcaption></figure>
    </div><p>The available authentic screenshots do not capture the Analyze or Review screens. The steps above describe those stages from product documentation.</p></section>` : ""}
    <section><h2>Example</h2><div class="card"><p>Start with a small representative folder, confirm that the resulting names and locations match your workflow, and only then process a larger collection.</p></div></section>
    <section><h2>Frequently asked questions</h2>${faqs.map((faq) => `<article class="faq"><h3>${escapeHtml(faq.question)}</h3><p>${escapeHtml(faq.answer)}</p></article>`).join("")}</section>
    <section><h2>Related resources</h2><div class="related"><a href="/ai-photo-organizer/">AI Photo Organizer</a><a href="/photo-organizer-windows/">Photo Organizer for Windows</a><a href="/features/offline-processing/">Offline Processing</a><a href="/docs/privacy/">Galoria Privacy</a></div></section>${renderPricingRoute(page.route, "\n    ")}
  </main>
  ${renderPageFooter()}
</body>
</html>`;
}

function renderCategoryPage(slug: string): string {
  const category = categories[slug as keyof typeof categories];
  const route = `category/${slug}`;
  const metaDescription = `${category.description} Find focused Galoria guides and comparisons.`;
  const topicPages = seoPages.filter((page) => page.topic === slug);
  const listedPages = topicPages.length ? topicPages : seoPages.slice(0, 6);
  const schema = JSON.stringify(
    basicSchema(route, category.title, metaDescription),
  ).replaceAll("<", "\\u003c");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(category.title)} | Galoria AI</title>
  <meta name="description" content="${escapeHtml(metaDescription)}">
  <meta name="robots" content="index,follow,max-snippet:-1">
  <link rel="canonical" href="${absoluteUrl(route)}">
  <link rel="icon" href="/favicon.ico">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(category.title)}">
  <meta property="og:description" content="${escapeHtml(metaDescription)}">
  <meta property="og:url" content="${absoluteUrl(route)}">
  <meta property="og:site_name" content="${escapeHtml(site.name)}">
  <meta property="og:image" content="${socialImage.url}">
  <meta property="og:image:alt" content="Galoria previewing a local photo-organization plan">
  <meta property="og:image:width" content="${socialImage.width}">
  <meta property="og:image:height" content="${socialImage.height}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(category.title)}">
  <meta name="twitter:image" content="${socialImage.url}">
  <meta name="twitter:description" content="${escapeHtml(metaDescription)}">
  <script type="application/ld+json">${schema}</script>
${analyticsHead()}
  <style>${pageStyles()}</style>
</head>
<body>
  ${renderPageHeader("/#download", "Download for Windows")}
  <div class="container breadcrumbs"><a href="/">Home</a> / <span>Topics</span> / <span>${escapeHtml(category.title)}</span></div>
  <section class="hero"><div class="container"><div class="eyebrow">Topic hub</div><h1>${escapeHtml(category.title)}</h1><p class="lede">${escapeHtml(category.description)} Start with the guide that matches your folder, image type, or workflow.</p></div></section>
  <main class="container">
    <section class="answer"><h2>Direct answer</h2><p>${escapeHtml(category.description)} The resources below cover practical steps, examples, tool comparisons, and related workflows rather than repeating one generic organization template.</p></section>
    <section><h2>Guides in this topic</h2><div class="grid">${listedPages
      .map(
        (page) => `<article class="card"><h3><a href="/${page.route}/">${escapeHtml(page.h1)}</a></h3><p>${escapeHtml(page.description)}</p></article>`,
      )
      .join("")}</div></section>
    <section><h2>How to choose a guide</h2><ol><li>Start with the folder or file type causing the most repeated work.</li><li>Use a persona guide when retention, privacy, or project structure matters.</li><li>Read a comparison page before adopting a new automation tool.</li><li>Test every workflow on a small backed-up folder.</li></ol></section>${renderPricingRoute(route, "\n    ")}
  </main>
  ${renderPageFooter()}
</body>
</html>`;
}

function renderRedirect(from: string, to: string): string {
  const target = `/${to}/`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="robots" content="noindex,follow">
  <link rel="canonical" href="${absoluteUrl(to)}">
  <meta http-equiv="refresh" content="0;url=${target}">
  <title>Moved | Galoria AI</title>
</head>
<body>
  <p>This page moved to <a href="${target}">${escapeHtml(relatedTitle(to))}</a>.</p>
  <script>window.location.replace(${JSON.stringify(target)});</script>
</body>
</html>`;
}

function renderFreeToolsPage(): string {
  const url = absoluteUrl("tools");
  const title = "Free Photo Folder Cleanup Checklist and Guides";
  const description = "Plan a safer cleanup of screenshots, camera photos, scans, and mixed image folders with a free checklist. Review each step before moving anything.";
  const schema = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: title,
    url,
    description,
    inLanguage: "en",
    dateModified: "2026-11-13",
    isPartOf: { "@id": `${SITE_URL}/#website` },
  }).replaceAll("<", "\\u003c");
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} | Galoria</title>
  <meta name="description" content="${description}">
  <meta name="robots" content="index,follow">
  <link rel="canonical" href="${url}">
  <link rel="icon" href="/favicon.ico">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${socialImage.url}">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">${schema}</script>
${analyticsHead()}
  <style>${pageStyles()}
    .tool-panel{padding:28px;border:1px solid var(--line);border-radius:12px;background:var(--card)}
    .tool-list{list-style:none;padding:0;margin:18px 0}
    .tool-list li{margin:0;border-top:1px solid var(--line)}
    .tool-list label{display:flex;align-items:flex-start;gap:14px;padding:17px 0;cursor:pointer}
    .tool-list input{flex:none;width:20px;height:20px;margin:4px 0 0;accent-color:var(--primary)}
    .tool-list strong{display:block;color:var(--text)}
    .tool-list span{color:var(--muted)}
    .tool-progress{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
    .tool-progress button{min-height:44px;padding:9px 16px;border:1px solid var(--primary);border-radius:8px;background:transparent;color:var(--text);font:inherit;cursor:pointer}
    .tool-progress button:focus-visible{outline:2px solid var(--primary);outline-offset:3px}
    .tool-links{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
    .tool-links a{display:block;min-height:44px;padding:16px;border:1px solid var(--line);border-radius:10px;background:var(--card)}
    @media(max-width:700px){.tool-panel{padding:20px}.tool-links{grid-template-columns:1fr}}
  </style>
</head>
<body>
  ${renderPageHeader("/#download", "Download for Windows")}
  <div class="container breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <span aria-current="page">Free tool</span></div>
  <section class="hero"><div class="container"><div class="eyebrow">Free photo organization resource</div><h1>Plan a photo folder cleanup</h1><p class="lede">Use this checklist to decide what should stay, be archived, or need a closer look before you move images. The checklist tracks only your progress in this browser.</p></div></section>
  <main class="container">
    <section class="answer" aria-labelledby="quick-answer"><h2 id="quick-answer">Where should I start?</h2><p>Make a copy of important photos, choose one folder, and separate obvious groups such as screenshots, camera photos, scans, and design assets. Review ambiguous images individually. Organizing means choosing useful destinations; it does not require deleting anything.</p></section>
    <section class="tool-panel" aria-labelledby="checklist-title">
      <h2 id="checklist-title">Photo folder cleanup checklist</h2>
      <p>Check a step only after you have done it in File Explorer. This page cannot see, upload, move, rename, or delete your images.</p>
      <div class="tool-progress"><output id="tool-progress" aria-live="polite">0 of 6 steps complete</output><button id="tool-reset" type="button">Reset checklist</button></div>
      <ol class="tool-list" id="tool-list">
        <li><label><input type="checkbox"><span><strong>Protect originals first.</strong> Copy irreplaceable photos to a separate location and verify that the copy opens.</span></label></li>
        <li><label><input type="checkbox"><span><strong>Choose one folder.</strong> Start with Pictures, Screenshots, or one mixed project folder so you can review a small batch.</span></label></li>
        <li><label><input type="checkbox"><span><strong>Group obvious images.</strong> Set aside screenshots, camera photos, scans, receipts, and design assets using what you can verify visually.</span></label></li>
        <li><label><input type="checkbox"><span><strong>Review similar names carefully.</strong> Numbered copies and edited versions may differ; compare them before deciding what to keep. This checklist does not detect duplicates.</span></label></li>
        <li><label><input type="checkbox"><span><strong>Keep uncertain items for review.</strong> Leave unfamiliar, application-linked, or hard-to-identify images in place until their purpose is clear.</span></label></li>
        <li><label><input type="checkbox"><span><strong>Check the result.</strong> After any manual moves, open a few files in their new folders and keep the backup until you are satisfied.</span></label></li>
      </ol>
      <noscript><p>The steps remain readable without JavaScript. Enable JavaScript to track and reset progress.</p></noscript>
    </section>
    <section aria-labelledby="more-guidance"><h2 id="more-guidance">More free resources</h2><div class="tool-links"><a href="/sort-photos-by-date-taken/">Sort JPEGs by date taken</a><a href="/free-photo-organizer/">Free Photo Organizer</a><a href="/tools/photo-folder-planner/">Preview folders from photo filenames</a><a href="/organize-screenshots-automatically/">Plan a repeatable screenshot workflow</a><a href="/docs/supported-file-types/">Check Galoria's supported image formats</a></div></section>
    <section class="cta" aria-labelledby="product-step"><h2 id="product-step">When a reviewed organizer helps</h2><p>Manual grouping works for a small folder. For a larger mixed image folder on Windows 10 or 11, Galoria analyzes supported images locally and proposes destinations for you to review before moving them. It can still misclassify ambiguous images, so reassign or exclude those items. It does not delete photos or detect duplicates. The desktop app costs ${product.price.display} once; download, activation, and periodic license validation require internet access.</p><a class="button" href="/ai-photo-organizer/">See Galoria's workflow and purchase options</a></section>
  </main>
  ${renderPageFooter()}
  <script>(function(){var items=Array.from(document.querySelectorAll('#tool-list input[type="checkbox"]'));var output=document.getElementById('tool-progress');var reset=document.getElementById('tool-reset');var key='galoria-photo-cleanup-v1';try{var saved=JSON.parse(localStorage.getItem(key)||'[]');items.forEach(function(item,index){item.checked=saved.includes(index)})}catch(error){}function update(){var checked=items.map(function(item,index){return item.checked?index:-1}).filter(function(index){return index>=0});output.textContent=checked.length+' of '+items.length+' steps complete';reset.disabled=checked.length===0;try{localStorage.setItem(key,JSON.stringify(checked))}catch(error){}}items.forEach(function(item){item.addEventListener('change',update)});reset.addEventListener('click',function(){items.forEach(function(item){item.checked=false});update()});update()})();</script>
</body>
</html>`;
}

function writeSitemap(): void {
  const entries = [
    { route: "", updatedAt: HOMEPAGE_UPDATED_AT },
    { route: "free-photo-organizer", updatedAt: "2026-12-27" },
    { route: "sort-photos-by-date-taken", updatedAt: "2027-01-01" },
    { route: "tools", updatedAt: "2026-11-13" },
    { route: "tools/photo-folder-planner", updatedAt: "2026-11-13" },
    ...seoPages
      .filter((page) => page.indexable !== false)
      .map((page) => ({ route: page.route, updatedAt: page.updatedAt })),
    ...supportPages
      .filter((page) => page.indexable && !page.canonicalTarget)
      .map((page) => ({ route: page.route, updatedAt: UPDATED_AT })),
    ...Object.keys(categories).map((slug) => ({
      route: `category/${slug}`,
      updatedAt: UPDATED_AT,
    })),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (entry) => `  <url>
    <loc>${absoluteUrl(entry.route)}</loc>
    <lastmod>${entry.updatedAt}</lastmod>
  </url>`,
  )
  .join("\n")}
</urlset>
`;
  fs.writeFileSync(path.join(OUTPUT_DIR, "sitemap.xml"), xml, "utf8");
}

function writeRobots(): void {
  const robots = `User-agent: *
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: GPTBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: Google-Extended
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`;
  fs.writeFileSync(path.join(OUTPUT_DIR, "robots.txt"), robots, "utf8");
}

function writeLlmsTxt(): void {
  const featured = seoPages
    .filter((page) => ["landing", "comparison", "use-case"].includes(page.kind))
    .map(
      (page) =>
        `- [${page.h1}](${absoluteUrl(page.route)}): ${page.description}`,
    )
    .join("\n");

  const content = `# Galoria AI

> Galoria is a local AI photo organizer for Windows. It suggests destinations for photos, screenshots and receipts. Approved moves relocate originals to ordinary folders under Image Organizer Output. Choose Keep to leave a file in place.

## Official product facts

- Canonical website: ${SITE_URL}/
- Product category: Local AI photo organizer for Windows
- Supported platforms: ${product.platforms.supported.join(", ")}
- Current one-time price: USD ${product.price.amount.toFixed(2)}
- Official purchase page: ${product.checkoutUrl}
- Publisher: Computora AI (https://computoraai.com/)
- Official GitHub organization: https://github.com/galoria-ai
- Support: ${site.supportEmail}
- Privacy model: Image analysis and organization run locally without uploading the image library to a cloud organizer.
- Connectivity: Purchase, download, license activation and periodic license validation need internet access; file analysis remains local.
- Safety model: Users review proposed image categories and destinations before applying moves; Galoria never deletes photos automatically.

## Core pages

- [Sort Photos by Date Taken](https://galoriaai.com/sort-photos-by-date-taken/): Group JPEG copies by EXIF capture date and download a ZIP.
- [Free Photo Organizer](https://galoriaai.com/free-photo-organizer/): Preview photo folders by modified date, filename or image format. Flag likely screenshots by name and export a sorting plan locally in your browser. The free browser planner exports JSON only. The paid Galoria app can move approved files on Windows.

${featured}

## Product evidence

- [Classification cases and test limits](${absoluteUrl("blog/ai-photo-organizer-classification-test")}): Computora AI's September 6, 2026 regression checks and demonstration images.
- [Folder selection and Windows output](${absoluteUrl("ai-photo-organizer")}#evidence-title): See the product screen and the resulting folders in File Explorer.

## Documentation

- [Privacy](${absoluteUrl("docs/privacy")})
- [How Galoria works](${absoluteUrl("docs/how-it-works")})
- [Supported image types](${absoluteUrl("docs/supported-file-types")})
`;
  fs.writeFileSync(path.join(OUTPUT_DIR, "llms.txt"), content, "utf8");
}

syncHomepageFaqs(homepageFaqs, homepageSchema(homepageFaqs));
validatePages();

cleanGeneratedDirectories();
writeRoute("tools", renderFreeToolsPage());

for (const page of seoPages) {
  writeRoute(page.route, renderMainPage(page));
}

for (const page of supportPages) {
  writeRoute(page.route, renderSupportPage(page));
}

for (const slug of Object.keys(categories)) {
  writeRoute(`category/${slug}`, renderCategoryPage(slug));
}

for (const [from, to] of Object.entries(redirects)) {
  writeRoute(from, renderRedirect(from, to));
}

writeSitemap();
writeRobots();
writeLlmsTxt();

console.log(
  `Generated ${seoPages.length} quality-gated SEO pages, ${supportPages.length} support pages, ${Object.keys(categories).length} topic hubs, and ${Object.keys(redirects).length} consolidating redirects.`,
);

