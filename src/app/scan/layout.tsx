import type { Metadata } from "next";

export const metadata: Metadata = { title: "Scanning", robots: { index: false, follow: false } };

export default function ScanLayout({ children }: { children: React.ReactNode }) {
  return children;
}
