import { useLocation } from "react-router-dom";

import Footer from "@/components/Footer";
import PricingRoute from "@/components/PricingRoute";
import { getPricingNavigation } from "@/lib/pricingNavigation";
import Navbar from "@/components/Navbar";
import SeoHead from "@/components/SeoHead";
import { seoPagesByRoute } from "@/content/seoPages";
import { absoluteUrl } from "@/config/product";
import { trackEvent } from "@/lib/analytics";
import { breadcrumbSchema, faqSchema, contentPageSchema } from "@/lib/seo";


const SeoContentPage = () => {
  const location = useLocation();
  const route = location.pathname.replace(/^\/|\/$/g, "");
  const page = seoPagesByRoute[route];

  if (!page) {
    return (
      <>
        <Navbar />
        <main className="min-h-screen bg-background">
          <div className="container py-32">
            <h1 className="text-5xl font-bold">Page not found</h1>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  const comparisonSection = (
    <section aria-label="Photo organizer decision table">
      <h2 className="text-3xl font-bold">{page.comparison.title}</h2>
      <p className="mt-4 text-muted-foreground">{page.comparison.summary}</p>
      {page.comparisonFirst && <p className="mt-3 text-sm text-muted-foreground sm:hidden">Swipe sideways to read each tradeoff.</p>}
      <div className="mt-6 overflow-x-auto rounded-2xl border border-border" role="region" aria-label="Compare photo organizers" tabIndex={0}>
        <table className="w-full min-w-[640px] border-collapse bg-card text-left">
          <thead>
            <tr className="border-b border-border">
              <th className="p-4 text-sm font-semibold text-foreground">{page.comparison.headers?.option ?? "Option"}</th>
              <th className="p-4 text-sm font-semibold text-foreground">{page.comparison.headers?.bestFor ?? "Best for"}</th>
              <th className="p-4 text-sm font-semibold text-foreground">{page.comparison.headers?.tradeoff ?? "Tradeoff"}</th>
            </tr>
          </thead>
          <tbody>
            {page.comparison.rows.map((row) => (
              <tr key={row.option} className="border-b border-border last:border-b-0">
                <th scope="row" className="p-4 align-top text-sm font-semibold text-foreground">{row.option}</th>
                <td className="p-4 align-top text-sm text-muted-foreground">{row.bestFor}</td>
                <td className="p-4 align-top text-sm text-muted-foreground">
                  {row.tradeoff}
                  {row.sources && <span className="mt-2 block">Sources: {row.sources.map((source, index) => (
                    <span key={source.url}>{index > 0 && ", "}<a className="text-primary underline underline-offset-4" href={source.url}>{source.label}</a></span>
                  ))}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );

  return (
    <>
      <SeoHead
        title={`${page.title} | Galoria AI`}
        description={page.description}
        canonical={absoluteUrl(page.route)}
        schema={{
          "@context": "https://schema.org",
          "@graph": [
            ...contentPageSchema(page),
            breadcrumbSchema([
              { name: "Home" },
              { name: page.h1, route: page.route },
            ]),
            faqSchema(page.faqs.map((faq) => ({ q: faq.question, a: faq.answer }))),
          ],
        }}
      />
      <Navbar />
      <main className="min-h-screen bg-background">
        <section className="border-b border-border">
          <div className="container max-w-4xl py-32">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">
              {page.eyebrow}
            </p>
            <h1 className="mt-6 text-5xl font-extrabold leading-tight md:text-6xl">
              {page.h1}
            </h1>
            <p className="mt-6 text-xl leading-relaxed text-muted-foreground">
              {page.description}
            </p>
          </div>
        </section>

        <div className="container max-w-4xl space-y-20 py-20">
          <section className="rounded-3xl border border-primary/30 bg-card p-8">
            <h2 className="text-3xl font-bold">Direct answer</h2>
            <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
              {page.directAnswer}
            </p>
          </section>

          {page.comparisonFirst && comparisonSection}

          {page.evidence && (
            <section aria-labelledby="evidence-title">
              <h2 id="evidence-title" className="text-3xl font-bold">
                {page.evidence.title}
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
                {page.evidence.summary}
              </p>
              {page.evidence.facts.length > 0 && <dl className="mt-8 grid gap-4 sm:grid-cols-2">
                {page.evidence.facts.map((fact) => (
                  <div key={fact.label} className="rounded-2xl border border-border bg-card p-5">
                    <dt className="text-xs font-semibold uppercase tracking-wider text-primary">
                      {fact.label}
                    </dt>
                    <dd className="mt-2 text-lg font-semibold text-foreground">{fact.value}</dd>
                  </div>
                ))}
              </dl>}
              <div className="mt-8 grid gap-6">
                {page.evidence.media.map((item) => (
                  <figure key={item.src} className="overflow-hidden rounded-2xl border border-border bg-card">
                    {item.kind === "video" ? (
                      <video controls preload="metadata" playsInline aria-label={item.alt} className="w-full bg-black">
                        <source src={item.src} type="video/mp4" />
                      </video>
                    ) : (
                      <a href={item.src} target="_blank" rel="noopener" aria-label={`Open full-size image: ${item.alt}`}>
                        <img src={item.src} alt={item.alt} width={item.width} height={item.height} loading="lazy" decoding="async" className="h-auto w-full" />
                      </a>
                    )}
                    <figcaption className="border-t border-border px-5 py-4 text-sm text-muted-foreground">
                      {item.caption}
                    </figcaption>
                  </figure>
                ))}
              </div>
              <p className="mt-5 rounded-xl border border-border bg-secondary/40 p-4 text-sm leading-relaxed text-muted-foreground">
                {page.evidence.note}
              </p>
            </section>
          )}

          <section>
            <h2 className="text-3xl font-bold">{page.problemTitle}</h2>
            {page.problem.map((paragraph) => (
              <p
                key={paragraph}
                className="mt-5 text-lg leading-relaxed text-muted-foreground"
              >
                {paragraph}
              </p>
            ))}
            {page.contextualLinks?.map((link) => (
              <p key={link.href} className="mt-5 text-lg leading-relaxed text-muted-foreground">
                {link.before}<a className="text-primary underline underline-offset-4" href={link.href}>{link.anchor}</a>{link.after}
              </p>
            ))}
          </section>

          <section>
            <h2 className="text-3xl font-bold">Step-by-step workflow</h2>
            <ol className="mt-6 list-decimal space-y-4 pl-6 text-lg text-muted-foreground">
              {page.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>

          <section>
            <h2 className="text-3xl font-bold">Use-case examples</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-2">
              {page.examples.map((example) => (
                <article
                  key={example.title}
                  className="rounded-2xl border border-border bg-card p-6"
                >
                  <h3 className="text-xl font-semibold">{example.title}</h3>
                  <p className="mt-4 text-muted-foreground">
                    <strong>Before:</strong> {example.before}
                  </p>
                  <p className="mt-3 text-muted-foreground">
                    <strong>After:</strong> {example.after}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-3xl font-bold">Frequently asked questions</h2>
            <div className="mt-8 space-y-6">
              {page.faqs.map((faq) => (
                <article key={faq.question}>
                  <h3 className="text-xl font-semibold">{faq.question}</h3>
                  <p className="mt-2 text-muted-foreground">{faq.answer}</p>
                </article>
              ))}
            </div>
          </section>

          {!page.comparisonFirst && comparisonSection}

          {page.sources && (
            <section aria-label="Official sources">
              <h2 className="text-3xl font-bold">Official sources</h2>
              <ul className="mt-6 space-y-4">
                {page.sources.map((source) => (
                  <li key={source.url}>
                    <a href={source.url} className="text-primary underline underline-offset-4">{source.label}</a>
                    <p className="mt-2 text-muted-foreground">{source.note}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h2 className="text-3xl font-bold">Related guides</h2>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {page.related.map((route) => (
                <a
                  key={route}
                  href={`/${route}/`}
                  className="rounded-xl border border-border bg-card p-5 text-foreground transition-colors hover:border-primary/40"
                >
                  {route.split("/").pop()?.replaceAll("-", " ")}
                </a>
              ))}
            </div>
          </section>

          {getPricingNavigation(page.route) ? <PricingRoute route={page.route} trackClick /> : (
          <section className="rounded-3xl border border-primary/30 bg-card p-8 text-center">
            <h2 className="text-3xl font-bold">Organize a photo folder with Galoria</h2>
            <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">
              Run local AI on Windows, review proposed folders, choose Move or Keep for each image, then apply the approved moves.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <a
                href="/#download"
                onClick={() =>
                  trackEvent("download_cta_clicked", {
                    location: page.route,
                  })
                }
                className="inline-flex min-h-12 items-center justify-center rounded-lg bg-gradient-primary px-6 py-3 font-semibold text-primary-foreground"
              >
                Download for Windows
              </a>
            </div>
          </section>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
};

export default SeoContentPage;

