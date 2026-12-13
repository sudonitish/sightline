import { ImageResponse } from "next/og";

export const alt = "Sightline: see your page through Google's eyes";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Share card for the tool's own pages: dark ink, one cobalt accent, the scanline mark.
export default function OpengraphImage() {
  const ink = "#0f131a";
  const cobalt = "#4f8cff";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: ink, color: "#eef1f6", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke={cobalt} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2.5 12C5.2 7.2 8.4 5 12 5s6.8 2.2 9.5 7c-2.7 4.8-5.9 7-9.5 7s-6.8-2.2-9.5-7Z" />
            <circle cx="12" cy="12" r="3.2" />
            <path d="M0.8 12h4.2M19 12h4.2" />
            <path d="M8.8 12h6.4" strokeWidth="2.4" />
          </svg>
          <span style={{ fontSize: 40, fontWeight: 700, letterSpacing: "-0.03em" }}>Sightline</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 86, fontWeight: 800, letterSpacing: "-0.05em", lineHeight: 1 }}>
            <span>See your page through</span>
            <span style={{ color: cobalt }}>Google&apos;s eyes.</span>
          </div>
          <div style={{ fontSize: 28, color: "#9aa3b2" }}>Live SEO audit · Core Web Vitals · fixes with code</div>
        </div>
        <div style={{ display: "flex", height: 4, width: "100%", background: "#1d2330" }}>
          <div style={{ width: "62%", height: "100%", background: cobalt }} />
        </div>
      </div>
    ),
    size
  );
}
