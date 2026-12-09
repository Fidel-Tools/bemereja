"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export interface AppKpiItem {
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
}

interface AppPageShellProps {
  category: string;
  title: string;
  subtitle: string;
  kpis: AppKpiItem[];
  controls?: React.ReactNode;
  note?: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
  sourceText: string;
  sourceUrl: string;
  updatedAt?: string;
}

export function AppPageShell({
  category,
  title,
  subtitle,
  kpis,
  controls,
  note,
  children,
  actions,
  sourceText,
  sourceUrl,
  updatedAt,
}: AppPageShellProps) {
  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-4 pb-16 sm:px-6 lg:px-10 md:py-7 md:pb-20">
      {/* Top breadcrumb + controls row */}
      <div className="mb-5 flex flex-col gap-3 border-b border-rule pb-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3 text-xs font-semibold text-muted">
          <Link
            href="/"
            className="inline-flex min-h-[36px] items-center gap-1.5 text-muted transition-colors hover:text-accent"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Overview</span>
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-accent">{category}</span>
        </div>

        {controls && (
          <div className="flex flex-wrap items-center gap-2.5">{controls}</div>
        )}
      </div>

      {/* Headline + KPI row */}
      <div className="mb-5 flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
        <div>
          <h1 className="max-w-[34ch] font-serif text-[clamp(1.45rem,4.2vw,2.2rem)] font-medium leading-[1.12] tracking-tight text-ink">
            {title}
          </h1>
          <p className="mt-1.5 max-w-[65ch] text-sm text-muted">{subtitle}</p>
        </div>

        {kpis.length > 0 && (
          <div className="grid shrink-0 grid-cols-3 gap-4 border-b border-rule pb-3 lg:flex lg:flex-nowrap lg:gap-9 lg:border-b-0 lg:pb-0">
            {kpis.map((k) => (
              <div key={k.label} className="shrink-0">
                <div className="text-xs font-semibold whitespace-nowrap text-muted">
                  {k.label}
                </div>
                <div
                  className={`mt-0.5 font-serif text-[clamp(1.25rem,3vw,1.8rem)] font-semibold leading-none whitespace-nowrap tabular-nums ${
                    k.accent ? "text-accent" : "text-ink"
                  }`}
                >
                  {k.value}
                </div>
                {k.sub && (
                  <div className="mt-0.5 text-[11px] whitespace-nowrap text-muted tabular-nums">
                    {k.sub}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {note && (
        <p className="mb-4 border-l-2 border-accent/40 bg-accent-soft/60 px-3 py-2 text-xs sm:text-sm text-ink">
          {note}
        </p>
      )}

      {/* Main visualization stage */}
      <div>{children}</div>

      {/* Bottom export actions + source */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
        <div>{actions}</div>
        <div className="text-xs text-muted">
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-rule-strong hover:text-accent"
          >
            Source: {sourceText}
          </a>
          {updatedAt ? ` · Updated ${updatedAt}` : ""} ·{" "}
          <Link href="/methodology/" className="underline hover:text-accent">
            Methodology
          </Link>
        </div>
      </div>
    </div>
  );
}
