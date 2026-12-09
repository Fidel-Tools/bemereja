import Link from "next/link";
import { Github } from "lucide-react";
import { BrandLogo } from "./BrandLogo";

export function SiteFooter() {
  return (
    <footer className="hidden border-t border-rule py-12 text-sm text-muted md:block">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 sm:px-6 lg:px-10 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-1">
          <BrandLogo size="sm" showSubtitle />
          <p className="text-xs text-muted">
            From the makers of{" "}
            <span className="font-semibold text-ink">Fidel Tools</span> · Open-source Ethiopian data &amp; language software
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-semibold">
          <a
            href="https://github.com/yehonatal"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[38px] items-center gap-1.5 text-muted transition-colors hover:text-accent hover:underline"
          >
            <Github className="h-4 w-4" aria-hidden="true" />
            <span>github.com/yehonatal</span>
          </a>
          <Link
            href="/"
            className="inline-flex min-h-[38px] items-center text-muted transition-colors hover:text-accent hover:underline"
          >
            Overview
          </Link>
          <Link
            href="/apps/east-africa/"
            className="inline-flex min-h-[38px] items-center text-muted transition-colors hover:text-accent hover:underline"
          >
            East Africa Explorer
          </Link>
          <Link
            href="/methodology/"
            className="inline-flex min-h-[38px] items-center text-muted transition-colors hover:text-accent hover:underline"
          >
            Sources &amp; Licenses
          </Link>
        </div>
      </div>
    </footer>
  );
}
