import type { SeoPage } from "@/content/seoPages";
import { absoluteUrl, product, site } from "@/config/product";

const socialImagePath = "/social-preview.png";
export const socialImage = {
  url: site.url + socialImagePath,
  width: "1200",
  height: "630",
};

export interface FaqItem {
  q: string;
  a: string;
}

export const homepageMetadata = {
  title: "AI Photo Organizer for Windows | Galoria AI",
  description:
    "Organize photos, screenshots and receipts locally on Windows 10 or 11. Preview folder destinations and choose which originals move. Pay $14.99 once.",
};

export function organizationSchema() {
  return {
    "@type": "Organization",
    "@id": `${site.url}/#organization`,
    name: site.name,
    url: `${site.url}/`,
    sameAs: ["https://github.com/galoria-ai"],
    contactPoint: {
      "@type": "ContactPoint",
      email: site.supportEmail,
      contactType: "customer support",
    },
    parentOrganization: {
      "@type": "Organization",
      "@id": "https://computoraai.com/#organization",
      name: "Computora AI",
      url: "https://computoraai.com/",
    },
  };
}

export function websiteSchema() {
  return {
    "@type": "WebSite",
    "@id": `${site.url}/#website`,
    name: site.name,
    url: `${site.url}/`,
    publisher: { "@id": `${site.url}/#organization` },
    inLanguage: "en",
  };
}

export function homepagePageSchema() {
  return {
    "@type": "WebPage",
    "@id": `${site.url}/#webpage`,
    url: `${site.url}/`,
    name: homepageMetadata.title,
    description: homepageMetadata.description,
    isPartOf: { "@id": `${site.url}/#website` },
    about: { "@id": `${site.url}/#software` },
    inLanguage: "en",
  };
}

export function softwareApplicationSchema() {
  return {
    "@type": "SoftwareApplication",
    "@id": `${site.url}/#software`,
    name: product.productName ?? site.productName,
    url: `${site.url}/`,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: product.platforms.supported.join(", "),
    description: homepageMetadata.description,
    featureList: [
      "Local image analysis",
      "Destination preview with Move and Keep choices",
      "Approved moves into Windows folders",
      "Undo the latest operation with local history and a valid license",
    ],
    offers: {
      "@type": "Offer",
      price: product.price.amount.toFixed(2),
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
      url: product.checkoutUrl,
    },
    publisher: { "@id": "https://computoraai.com/#organization" },
  };
}

export function contentPageSchema(page: SeoPage) {
  const isProduct = page.route === "ai-photo-organizer";
  const isTest = page.route === "blog/ai-photo-organizer-classification-test";
  const pageUrl = absoluteUrl(page.route);
  const softwareRef = { "@id": `${site.url}/#software` };
  const publisher = { "@id": `${site.url}/#organization` };
  const article = ["guide", "comparison", "use-case"].includes(page.kind);

  return [
    {
      "@type": article ? "Article" : "WebPage",
      "@id": `${pageUrl}#page`,
      url: pageUrl,
      headline: page.h1,
      name: page.title,
      description: page.description,
      dateModified: page.updatedAt,
      inLanguage: "en",
      author: publisher,
      publisher,
      isPartOf: { "@id": `${site.url}/#website` },
      ...(isProduct && { mainEntity: softwareRef }),
      ...((isProduct || isTest) && {
        about: softwareRef,
        image: page.evidence?.media
          .filter(item => item.kind === "image")
          .map(item => ({
            "@type": "ImageObject",
            contentUrl: new URL(item.src, site.url).href,
            caption: item.caption,
            width: item.width,
            height: item.height,
          })),
      }),
    },
    ...(isProduct ? [softwareApplicationSchema()] : []),
  ];
}

export function faqSchema(faqs: FaqItem[], id?: string) {
  return {
    "@type": "FAQPage",
    ...(id ? { "@id": id } : {}),
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.a,
      },
    })),
  };
}

export function breadcrumbSchema(items: Array<{ name: string; route?: string }>) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.route ?? ""),
    })),
  };
}

export function homepageSchema(faqs: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      organizationSchema(),
      websiteSchema(),
      homepagePageSchema(),
      softwareApplicationSchema(),
      { ...faqSchema(faqs, `${site.url}/#faq`), isPartOf: { "@id": `${site.url}/#webpage` } },
    ],
  };
}

