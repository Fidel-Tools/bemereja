"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { VISUALIZER_APPS } from "@/lib/apps-registry";

export function AppsGrid() {
  const { lang } = useLanguage();

  return (
    <section
      className="border-b border-rule py-16 md:py-24"
      aria-labelledby="apps-grid-heading"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="mb-10 flex flex-col justify-between gap-3 md:flex-row md:items-end">
          <div>
            <h2
              id="apps-grid-heading"
              className="font-serif text-[clamp(1.45rem,4vw,2rem)] font-medium tracking-tight text-ink"
            >
              {lang === "am"
                ? "ሁሉም የመረጃ መመልከቻዎች"
                : "Ten interactive Ethiopia visualizers"}
            </h2>
            <p className="mt-1.5 max-w-[58ch] text-sm text-muted">
              Each explorer is built on verifiable public datasets with mobile-first controls, CSV downloads, and branded 4:5 LinkedIn exports.
            </p>
          </div>
          <Link
            href="/methodology/"
            className="text-sm font-semibold text-accent hover:underline"
          >
            Inspect all data sources &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-1 border-t border-rule md:grid-cols-2 xl:grid-cols-3">
          {VISUALIZER_APPS.map((app, idx) => (
            <Link
              key={app.slug}
              href={app.href}
              className={`group flex flex-col justify-between gap-4 border-b border-rule py-6 transition-colors hover:bg-surface-tint/60 md:px-6 ${
                idx % 2 === 1 ? "md:max-xl:border-l md:max-xl:border-rule" : "md:max-xl:pl-0"
              } ${
                idx % 3 !== 0 ? "xl:border-l xl:border-rule" : "xl:pl-0"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-muted">
                  <span>{app.category}</span>
                  <span>{app.sourceHint}</span>
                </div>
                <h3 className="mt-2 font-serif text-xl font-medium tracking-tight text-ink group-hover:text-accent">
                  {lang === "am" ? app.amTitle : app.title}
                </h3>
                <p className="mt-1.5 text-sm text-muted">{app.tagline}</p>
              </div>

              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent group-hover:underline">
                <span>Open visualizer</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
