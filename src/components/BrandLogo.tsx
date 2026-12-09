import React from "react";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  hideSubtitleOnMobile?: boolean;
  className?: string;
}

const HEIGHT_CLASSES = {
  sm: "h-6 w-auto",
  md: "h-7 sm:h-8 w-auto",
  lg: "h-12 sm:h-14 w-auto",
} as const;

export function BrandLogo({
  size = "md",
  showSubtitle = true,
  hideSubtitleOnMobile = false,
  className = "",
}: BrandLogoProps) {
  return (
    <span className={`inline-flex items-baseline gap-2.5 ${className}`}>
      <img
        src="/brand/bemereja-logo.png"
        alt="በመረጃ"
        width={664}
        height={214}
        className={`${HEIGHT_CLASSES[size]} select-none`}
      />
      {showSubtitle && (
        <span
          className={`${hideSubtitleOnMobile ? "hidden sm:inline" : ""} ${
            size === "lg"
              ? "font-serif text-lg sm:text-xl font-medium text-ink tracking-tight"
              : "font-serif text-sm sm:text-base font-medium text-muted tracking-tight whitespace-nowrap"
          }`}
        >
          Ethiopia in Data
        </span>
      )}
    </span>
  );
}
