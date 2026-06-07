import React from "react";

// Map the app's icon keys → Material Symbols (Rounded) glyph names.
const SYMBOL = {
  Home: "home",
  Search: "search",
  Link: "link",
  Shield: "shield",
  FileText: "description",
  Users: "group",
  BarChart: "bar_chart",
  Bell: "notifications",
  Plus: "add",
  Menu: "menu",
  Download: "download",
  ArrowRight: "arrow_forward",
  ArrowUp: "arrow_upward",
  X: "close",
  Sun: "light_mode",
  Moon: "dark_mode",
  Sparkles: "auto_awesome",
  Globe: "language",
  Zap: "bolt",
  Code: "code",
  Monitor: "desktop_windows",
  Smartphone: "smartphone",
  Activity: "monitoring",
  Gauge: "speed",
  CheckCircle: "check_circle",
  AlertTriangle: "warning",
  XCircle: "cancel",
  Share: "share",
  Layers: "stacks",
  Image: "image",
  Eye: "visibility",
  Clock: "schedule",
  Lock: "lock",
  Hash: "tag",
  Type: "title",
  List: "list",
  AlignLeft: "notes",
  ExternalLink: "open_in_new",
  Server: "dns",
  Copy: "content_copy",
  Check: "check",
  ChevronRight: "chevron_right",
  ChevronDown: "expand_more",
  Tablet: "tablet_mac",
  Anchor: "anchor",
  Tag: "label",
  Languages: "translate",
  Database: "database",
  Bot: "smart_toy",
  Info: "info",
  Camera: "photo_camera",
  Cpu: "memory",
  Wifi: "wifi",
  Filter: "filter_list",
} as const;

export type IconName = keyof typeof SYMBOL;

type SpanProps = React.HTMLAttributes<HTMLSpanElement>;

const make = (glyph: string) => {
  const C = ({ className = "", ...p }: SpanProps) => (
    <span className={`material-symbols-rounded${className ? " " + className : ""}`} aria-hidden translate="no" {...p}>
      {glyph}
    </span>
  );
  C.displayName = `Icon(${glyph})`;
  return C;
};

export const Icon = Object.fromEntries(
  (Object.entries(SYMBOL) as [IconName, string][]).map(([k, glyph]) => [k, make(glyph)])
) as unknown as Record<IconName, (p: SpanProps) => React.ReactElement>;

// Brand glyphs have no Material Symbol — keep as filled SVG.
type P = React.SVGProps<SVGSVGElement>;
const brand = (children: React.ReactNode) => {
  const C = (p: P) => (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" stroke="none" {...p}>
      {children}
    </svg>
  );
  C.displayName = "BrandIcon";
  return C;
};

export const Brand = {
  Twitter: brand(<path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />),
  Facebook: brand(<path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />),
};
