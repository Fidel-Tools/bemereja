"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Github, Menu, X } from "lucide-react";
import { VISUALIZER_APPS } from "@/lib/apps-registry";
import {
  SPRING_SHEET,
  SPRING_TACTILE,
  TRANSITION_ENTER,
  TRANSITION_EXIT,
} from "@/lib/motion";
import { BrandLogo } from "./BrandLogo";
import { useLanguage } from "./LanguageProvider";

export function SiteHeader() {
  const pathname = usePathname() || "/";
  const { lang, setLang } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const [appsOpen, setAppsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const isOverview = pathname === "/" || pathname === "";
  const isApps = pathname.startsWith("/apps");
  const isSources = pathname.startsWith("/methodology");

  useEffect(() => {
    setMenuOpen(false);
    setAppsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!appsOpen) return;
    const onDocClick = (ev: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(ev.target as Node)) {
        setAppsOpen(false);
      }
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setAppsOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [appsOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => closeBtnRef.current?.focus(), 60);

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      triggerRef.current?.focus();
    };
  }, [menuOpen]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-rule bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex min-h-[58px] max-w-[1440px] items-center justify-between gap-3 px-4 sm:min-h-[62px] sm:px-6 lg:px-10">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-md transition-opacity hover:opacity-85"
            aria-label="በመረጃ — Ethiopia in Data home"
          >
            <BrandLogo size="md" showSubtitle hideSubtitleOnMobile />
          </Link>

          <div className="flex items-center gap-2.5 sm:gap-5">
            {/* Desktop inline nav */}
            <nav className="hidden items-center gap-5 md:flex" aria-label="Primary">
              <Link
                href="/"
                aria-current={isOverview ? "page" : undefined}
                className={`relative inline-flex min-h-[44px] items-center px-1 text-[0.88rem] font-semibold transition-colors ${
                  isOverview ? "text-accent" : "text-muted hover:text-ink"
                }`}
              >
                <span>{lang === "am" ? "መግቢያ" : "Overview"}</span>
                {isOverview && (
                  <motion.span
                    layoutId="nav-active-bar"
                    transition={SPRING_TACTILE}
                    className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-accent"
                  />
                )}
              </Link>

              {/* Visualizers dropdown */}
              <div ref={dropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAppsOpen((v) => !v)}
                  aria-expanded={appsOpen}
                  aria-haspopup="menu"
                  className={`relative inline-flex min-h-[44px] items-center gap-1 px-1 text-[0.88rem] font-semibold transition-colors cursor-pointer ${
                    isApps ? "text-accent" : "text-muted hover:text-ink"
                  }`}
                >
                  <span>{lang === "am" ? "መመልከቻዎች" : "Visualizers"}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      appsOpen ? "rotate-180 text-accent" : ""
                    }`}
                    aria-hidden="true"
                  />
                  {isApps && (
                    <motion.span
                      layoutId="nav-active-bar"
                      transition={SPRING_TACTILE}
                      className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-accent"
                    />
                  )}
                </button>

                <AnimatePresence>
                  {appsOpen && (
                    <motion.div
                      role="menu"
                      initial={{ opacity: 0, scale: 0.96, y: -4 }}
                      animate={{ opacity: 1, scale: 1, y: 0, transition: TRANSITION_ENTER }}
                      exit={{ opacity: 0, scale: 0.96, y: -4, transition: TRANSITION_EXIT }}
                      style={{ transformOrigin: "top right" }}
                      className="absolute right-0 z-50 mt-2 w-[540px] rounded-[14px] border border-rule bg-surface p-2 shadow-xl"
                    >
                      <div className="grid grid-cols-2 gap-1">
                        {VISUALIZER_APPS.map((app) => {
                          const active = pathname.startsWith(app.href.replace(/\/$/, ""));
                          return (
                            <Link
                              key={app.slug}
                              href={app.href}
                              role="menuitem"
                              onClick={() => setAppsOpen(false)}
                              className={`flex flex-col gap-0.5 rounded-[10px] px-3 py-2.5 transition-colors ${
                                active
                                  ? "bg-accent-soft text-accent"
                                  : "text-ink hover:bg-surface-tint"
                              }`}
                            >
                              <span className="text-[13px] font-semibold">
                                {lang === "am" ? app.amTitle : app.title}
                              </span>
                              <span className="text-[11px] text-muted">
                                {app.category} · {app.sourceHint}
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <Link
                href="/methodology/"
                aria-current={isSources ? "page" : undefined}
                className={`relative inline-flex min-h-[44px] items-center px-1 text-[0.88rem] font-semibold transition-colors ${
                  isSources ? "text-accent" : "text-muted hover:text-ink"
                }`}
              >
                <span>{lang === "am" ? "ምንጮች" : "Sources"}</span>
                {isSources && (
                  <motion.span
                    layoutId="nav-active-bar"
                    transition={SPRING_TACTILE}
                    className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-accent"
                  />
                )}
              </Link>
            </nav>

            {/* Language toggle */}
            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center rounded-full border border-rule bg-surface-tint p-0.5"
            >
              {(["en", "am"] as const).map((code) => {
                const active = lang === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    aria-pressed={active}
                    className={`relative min-h-[32px] rounded-full px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active ? "text-ink" : "text-muted hover:text-ink"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="lang-pill"
                        transition={SPRING_TACTILE}
                        className="absolute inset-0 rounded-full bg-surface shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{code === "en" ? "EN" : "አማ"}</span>
                  </button>
                );
              })}
            </div>

            {/* Mobile drawer trigger */}
            <button
              ref={triggerRef}
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label="Open navigation menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-rule bg-surface text-ink transition-colors hover:bg-surface-tint md:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Full-height slide-in side drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Site navigation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: TRANSITION_ENTER }}
            exit={{ opacity: 0, transition: TRANSITION_EXIT }}
            onClick={(ev) => {
              if (ev.target === ev.currentTarget) setMenuOpen(false);
            }}
            className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[2px] md:hidden"
          >
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0, transition: SPRING_SHEET }}
              exit={{ x: "100%", transition: TRANSITION_EXIT }}
              className="fixed inset-y-0 right-0 flex w-[290px] max-w-[85vw] flex-col justify-between border-l border-rule bg-surface shadow-2xl"
            >
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex shrink-0 items-center justify-between border-b border-rule px-5 py-4">
                  <BrandLogo size="sm" showSubtitle />
                  <button
                    ref={closeBtnRef}
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    aria-label="Close navigation menu"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-rule bg-surface text-ink transition-colors hover:bg-surface-tint cursor-pointer"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>

                <nav aria-label="Mobile navigation" className="grid gap-1 overflow-y-auto px-4 py-4">
                  <Link
                    href="/"
                    onClick={() => setMenuOpen(false)}
                    aria-current={isOverview ? "page" : undefined}
                    className={`flex min-h-[44px] items-center justify-between rounded-[10px] px-3.5 text-sm transition-colors ${
                      isOverview
                        ? "bg-accent-soft font-semibold text-accent"
                        : "font-medium text-ink hover:bg-surface-tint"
                    }`}
                  >
                    <span>{lang === "am" ? "መግቢያ" : "Overview"}</span>
                  </Link>

                  <div className="mt-2 px-3.5 text-[11px] font-bold tracking-wide text-muted uppercase">
                    {lang === "am" ? "መመልከቻዎች" : "Visualizers"}
                  </div>

                  {VISUALIZER_APPS.map((app) => {
                    const active = pathname.startsWith(app.href.replace(/\/$/, ""));
                    return (
                      <Link
                        key={app.slug}
                        href={app.href}
                        onClick={() => setMenuOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={`flex min-h-[42px] items-center justify-between rounded-[10px] px-3.5 text-sm transition-colors ${
                          active
                            ? "bg-accent-soft font-semibold text-accent"
                            : "font-medium text-ink hover:bg-surface-tint"
                        }`}
                      >
                        <span>{lang === "am" ? app.amTitle : app.title}</span>
                        {active && (
                          <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
                        )}
                      </Link>
                    );
                  })}

                  <div className="my-1 border-t border-rule" />

                  <Link
                    href="/methodology/"
                    onClick={() => setMenuOpen(false)}
                    aria-current={isSources ? "page" : undefined}
                    className={`flex min-h-[44px] items-center justify-between rounded-[10px] px-3.5 text-sm transition-colors ${
                      isSources
                        ? "bg-accent-soft font-semibold text-accent"
                        : "font-medium text-ink hover:bg-surface-tint"
                    }`}
                  >
                    <span>{lang === "am" ? "ምንጮች እና ዘዴ" : "Sources & Methodology"}</span>
                  </Link>
                </nav>
              </div>

              <div className="shrink-0 border-t border-rule px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                <div className="flex flex-col gap-2 text-xs text-muted">
                  <p>From the makers of Fidel Tools · Open-source Ethiopian data</p>
                  <a
                    href="https://github.com/yehonatal"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[34px] items-center gap-1.5 font-semibold text-ink transition-colors hover:text-accent"
                  >
                    <Github className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>github.com/yehonatal</span>
                  </a>
                </div>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
