import type { Metadata } from "next";

// Reports live in the visitor's own browser storage; keep them out of the index.
export const metadata: Metadata = { title: "Report", robots: { index: false, follow: false } };

export default function ReportRootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
