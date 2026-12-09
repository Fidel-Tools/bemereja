"use client";

import React from "react";
import {
  ArrowLeftRight,
  Disc,
  GitCommitHorizontal,
  TrendingUp,
} from "lucide-react";
import type { ChartView } from "@/lib/types";

const VIEWS: { id: ChartView; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "trend", label: "Trajectory", Icon: TrendingUp },
  { id: "radial", label: "Radial", Icon: Disc },
  { id: "dumbbell", label: "Then / now", Icon: ArrowLeftRight },
  { id: "bump", label: "Rank", Icon: GitCommitHorizontal },
];

export function MobileViewDock({
  activeView,
  onSelectView,
}: {
  activeView: ChartView;
  onSelectView: (view: ChartView) => void;
}) {
  return (
    <nav
      aria-label="Chart views"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-rule bg-surface/95 px-2 pt-1.5 pb-[calc(0.35rem+env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
    >
      {VIEWS.map(({ id, label, Icon }) => {
        const active = activeView === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelectView(id)}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[10px] text-[11px] font-semibold transition-colors cursor-pointer ${
              active ? "bg-accent-soft text-accent" : "text-muted"
            }`}
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
