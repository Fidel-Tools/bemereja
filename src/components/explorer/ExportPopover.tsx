"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Download,
  Film,
  Image as ImageIcon,
  Share2,
  ChevronDown,
} from "lucide-react";
import { TAP_SCALE, TRANSITION_ENTER, TRANSITION_EXIT } from "@/lib/motion";
import type { ExportFormat } from "@/lib/types";

interface ExportPopoverProps {
  onShare: () => Promise<boolean>;
  onExportPng: (format: ExportFormat) => void;
  onExportVideo: (format: ExportFormat) => void;
  onExportCsv: () => void;
  videoSupported: boolean;
  videoProgress: number | null;
  onCancelVideo: () => void;
}

export function ExportPopover({
  onShare,
  onExportPng,
  onExportVideo,
  onExportCsv,
  videoSupported,
  videoProgress,
  onCancelVideo,
}: ExportPopoverProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (ev: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const handleShareClick = async () => {
    const ok = await onShare();
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-2">
      <motion.button
        type="button"
        whileTap={TAP_SCALE}
        onClick={handleShareClick}
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-xs sm:min-h-[40px] sm:w-auto sm:text-sm font-semibold text-surface transition-colors hover:bg-accent cursor-pointer"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>{copied ? "Copied link" : "Share"}</span>
      </motion.button>

      <div ref={wrapRef} className="relative w-full sm:w-auto">
        <motion.button
          type="button"
          whileTap={TAP_SCALE}
          onClick={() => {
            if (videoProgress !== null) {
              onCancelVideo();
            } else {
              setOpen((v) => !v);
            }
          }}
          aria-expanded={open}
          aria-haspopup="menu"
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border border-rule-strong bg-surface px-3.5 text-xs sm:min-h-[40px] sm:w-auto sm:text-sm font-semibold text-ink transition-colors hover:border-ink hover:bg-surface-tint cursor-pointer"
        >
          <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {videoProgress !== null
              ? `Recording ${Math.round(videoProgress * 100)}% (Cancel)`
              : "Export"}
          </span>
          {videoProgress === null && (
            <ChevronDown className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
          )}
        </motion.button>

        <AnimatePresence>
          {open && (
            <motion.div
              role="menu"
              initial={{ opacity: 0, scale: 0.95, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0, transition: TRANSITION_ENTER }}
              exit={{ opacity: 0, scale: 0.95, y: 4, transition: TRANSITION_EXIT }}
              style={{ transformOrigin: "bottom right" }}
              className="absolute right-0 bottom-full z-50 mb-2 w-64 rounded-[12px] border border-rule bg-surface p-1.5 shadow-lg sm:left-0 sm:right-auto"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onExportPng("portrait-4-5");
                }}
                className="flex w-full items-center justify-between rounded-[8px] px-3 py-2 text-left text-xs font-semibold text-ink transition-colors hover:bg-surface-tint cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <ImageIcon className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span>PNG 4:5 (LinkedIn)</span>
                </span>
                <span className="text-[11px] font-medium text-muted tabular-nums">
                  1200×1500
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onExportPng("landscape-16-9");
                }}
                className="flex w-full items-center justify-between rounded-[8px] px-3 py-2 text-left text-xs font-semibold text-ink transition-colors hover:bg-surface-tint cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <ImageIcon className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                  <span>PNG 16:9 (Wide)</span>
                </span>
                <span className="text-[11px] font-medium text-muted tabular-nums">
                  1920×1080
                </span>
              </button>

              {videoSupported && (
                <>
                  <div className="my-1 border-t border-rule" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      onExportVideo("portrait-4-5");
                    }}
                    className="flex w-full items-center justify-between rounded-[8px] px-3 py-2 text-left text-xs font-semibold text-ink transition-colors hover:bg-surface-tint cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Film className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      <span>Video 4:5 (LinkedIn)</span>
                    </span>
                    <span className="text-[11px] font-medium text-muted tabular-nums">
                      960×1200
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      onExportVideo("landscape-16-9");
                    }}
                    className="flex w-full items-center justify-between rounded-[8px] px-3 py-2 text-left text-xs font-semibold text-ink transition-colors hover:bg-surface-tint cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Film className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                      <span>Video 16:9 (Wide)</span>
                    </span>
                    <span className="text-[11px] font-medium text-muted tabular-nums">
                      1440×810
                    </span>
                  </button>
                </>
              )}

              <div className="my-1 border-t border-rule" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onExportCsv();
                }}
                className="flex w-full items-center justify-between rounded-[8px] px-3 py-2 text-left text-xs font-semibold text-ink transition-colors hover:bg-surface-tint cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Download className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                  <span>Download CSV</span>
                </span>
                <span className="text-[11px] font-medium text-muted">Data</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
