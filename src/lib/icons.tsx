import React from "react";
import {
  Activity, AlignLeft, Anchor, ArrowRight, ArrowUp, ArrowUpRight, Bell, Bot, Camera, ChartColumn, Check,
  ChevronDown, ChevronRight, CircleCheck, CircleX, Clock, Code, Command, Copy, Cpu, Database, Download,
  ExternalLink, Eye, FileText, Filter, Gauge, Globe, Hash, History, House, Image, Info, Languages, Layers,
  Link, List, Lock, Menu, Monitor, Moon, Plus, RefreshCw, ScanEye, Search, Server, Share2, Shield, Smartphone,
  Sparkles, Square, SquareCheck, Sun, Tablet, Tag, Trash2, TriangleAlert, Type, Undo2, Users, Wifi, X, Zap,
  type LucideIcon, type LucideProps,
} from "lucide-react";

// One icon system: lucide, 1.75 stroke, sized by font-size (1em) so callers can
// keep using `style={{ fontSize }}` and the contextual `.ico` sizes in globals.css.
const MAP = {
  Home: House,
  Search,
  Link,
  Shield,
  FileText,
  Users,
  BarChart: ChartColumn,
  Bell,
  Plus,
  Menu,
  Download,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  X,
  Sun,
  Moon,
  Sparkles,
  Globe,
  Zap,
  Code,
  Monitor,
  Smartphone,
  Activity,
  Gauge,
  CheckCircle: CircleCheck,
  AlertTriangle: TriangleAlert,
  XCircle: CircleX,
  Share: Share2,
  Layers,
  Image,
  Eye,
  ScanEye,
  Clock,
  Lock,
  Hash,
  Type,
  List,
  AlignLeft,
  ExternalLink,
  Server,
  Copy,
  Check,
  ChevronRight,
  ChevronDown,
  Tablet,
  Anchor,
  Tag,
  Languages,
  Database,
  Bot,
  Info,
  Camera,
  Cpu,
  Wifi,
  Filter,
  Command,
  History,
  Refresh: RefreshCw,
  Undo: Undo2,
  Trash: Trash2,
  Square,
  SquareCheck,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof MAP;
export type IconComponent = (p: LucideProps) => React.ReactElement;

const make = (L: LucideIcon, name: string): IconComponent => {
  const C = ({ className = "", ...p }: LucideProps) => (
    <L size="1em" strokeWidth={1.75} aria-hidden className={`ico${className ? " " + className : ""}`} {...p} />
  );
  C.displayName = `Icon(${name})`;
  return C;
};

export const Icon = Object.fromEntries(
  (Object.entries(MAP) as [IconName, LucideIcon][]).map(([k, L]) => [k, make(L, k)])
) as Record<IconName, IconComponent>;

// Brand glyphs (not in lucide) — filled SVG.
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

/**
 * Sightline mark — a lens whose pupil is cut by a horizontal scanline.
 * The same scanline motif drives the X-Ray sweep and the live-scan rail.
 */
export const SightlineMark = (p: P) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden {...p}>
    <path d="M2.5 12C5.2 7.2 8.4 5 12 5s6.8 2.2 9.5 7c-2.7 4.8-5.9 7-9.5 7s-6.8-2.2-9.5-7Z" />
    <circle cx="12" cy="12" r="3.2" />
    <path d="M0.8 12h4.2M19 12h4.2" />
    <path d="M8.8 12h6.4" strokeWidth="2.4" />
  </svg>
);

/** Mark + wordmark. `size` is the mark size in px; the wordmark scales with it. */
export function Logo({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`logo ${className}`} style={{ fontSize: Math.round(size * 0.72) }}>
      <SightlineMark style={{ color: "var(--accent)", fontSize: size }} />
      <span>Sightline</span>
    </span>
  );
}
