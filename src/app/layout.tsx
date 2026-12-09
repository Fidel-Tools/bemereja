import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Newsreader, Plus_Jakarta_Sans, Noto_Sans_Ethiopic } from "next/font/google";
import { MotionConfig } from "framer-motion";
import { LanguageProvider } from "@/components/LanguageProvider";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import "./globals.css";

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const notoEthiopic = Noto_Sans_Ethiopic({
  subsets: ["ethiopic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-ethiopic",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://bemereja.org"),
  title: {
    default: "በመረጃ · Ethiopia in Data",
    template: "%s — በመረጃ · Ethiopia in Data",
  },
  description:
    "Explore official data on Ethiopia and East Africa across 24 World Bank indicators. Hand-crafted trajectories, waffle grids, radial comparisons, and clean 4:5 PNG/CSV/Video exports.",
  openGraph: {
    title: "በመረጃ · Ethiopia in Data",
    description:
      "Public datasets on Ethiopia and East Africa, designed for clarity, scrubbing, and sharing.",
    type: "website",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "በመረጃ · Ethiopia in Data",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "በመረጃ · Ethiopia in Data",
    description:
      "Public datasets on Ethiopia and East Africa, designed for clarity and sharing.",
    images: ["/og-image.png"],
  },
  icons: {
    icon: "/icon.png",
    apple: "/icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const goatcounterUrl = process.env.NEXT_PUBLIC_GOATCOUNTER_URL;

  return (
    <html
      lang="en"
      className={`${newsreader.variable} ${jakarta.variable} ${notoEthiopic.variable}`}
    >
      <body className="flex min-h-dvh flex-col">
        <MotionConfig reducedMotion="user">
          <LanguageProvider>
            <SiteHeader />
            <main className="flex-1">{children}</main>
            <SiteFooter />
          </LanguageProvider>
        </MotionConfig>

        {goatcounterUrl && (
          <Script
            data-goatcounter={goatcounterUrl}
            src="//gc.zgo.at/count.js"
            strategy="afterInteractive"
          />
        )}
      </body>
    </html>
  );
}
