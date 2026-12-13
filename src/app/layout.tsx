import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
const DESCRIPTION =
  "See your page through Google's eyes. Sightline inspects any URL live: Lighthouse, real-user Core Web Vitals, crawl & index signals, share previews, structured data and security headers, with exact fixes.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Sightline: see your page through Google's eyes", template: "%s · Sightline" },
  description: DESCRIPTION,
  applicationName: "Sightline",
  keywords: ["SEO audit", "Core Web Vitals", "Lighthouse", "technical SEO", "structured data", "Open Graph preview", "security headers"],
  openGraph: {
    type: "website",
    siteName: "Sightline",
    title: "Sightline: see your page through Google's eyes",
    description: DESCRIPTION,
    url: "/",
  },
  twitter: { card: "summary_large_image", title: "Sightline", description: DESCRIPTION },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0f131a" },
    { media: "(prefers-color-scheme: light)", color: "#fafbfd" },
  ],
};

// Set the theme before paint to avoid a flash of the wrong palette.
// Reads the legacy "atlas-theme" key once so existing users keep their choice.
const themeScript = `(function(){try{var t=localStorage.getItem("sightline-theme")||localStorage.getItem("atlas-theme");document.documentElement.setAttribute("data-theme",t||"dark");}catch(e){document.documentElement.setAttribute("data-theme","dark");}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning className={`${sans.variable} ${mono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
