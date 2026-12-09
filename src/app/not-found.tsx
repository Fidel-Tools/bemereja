import React from "react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-10">
      <div className="max-w-lg">
        <h1 className="font-serif text-3xl font-medium tracking-tight text-ink">
          Page not found
        </h1>
        <p className="mt-2.5 text-sm text-muted">
          The page you requested does not exist or has moved.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[42px] items-center rounded-full bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            Back to overview
          </Link>
          <Link
            href="/apps/east-africa/"
            className="inline-flex min-h-[42px] items-center rounded-full border border-rule-strong bg-surface px-5 text-sm font-semibold text-ink transition-colors hover:bg-surface-tint"
          >
            Open East Africa explorer
          </Link>
        </div>
      </div>
    </div>
  );
}
