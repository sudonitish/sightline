"use client";

/**
 * Atlas design system primitives.
 * All repeated layout patterns live here — import instead of repeating
 * inline Tailwind strings across Report.tsx.
 */

import React, { type FC, type ReactNode, type ButtonHTMLAttributes } from "react";

/* ------------------------------------------------------------------ */
/*  Button — replaces md-filled-button / md-outlined-button            */
/*  Full CSS control, no shadow DOM, no absolute-positioned touch span */
/* ------------------------------------------------------------------ */

type ButtonVariant = "filled" | "outlined" | "tonal" | "ghost";

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  children: ReactNode;
  variant?: ButtonVariant;
  /** Material Symbol glyph name for the leading icon */
  icon?: string;
  size?: "sm" | "md";
  className?: string;
}

const VARIANT: Record<ButtonVariant, string> = {
  filled:   "bg-accent text-accent-ink hover:bg-[var(--accent-2)]",
  outlined: "border border-[var(--line-2)] text-accent bg-transparent hover:bg-[color-mix(in_oklab,var(--accent)_10%,transparent)]",
  tonal:    "bg-tonal text-on-tonal hover:opacity-90",
  ghost:    "bg-transparent text-ink2 hover:bg-[color-mix(in_oklab,var(--ink)_8%,transparent)]",
};

export function Button({ children, variant = "filled", icon, size = "md", className = "", disabled, onClick, type = "button", ...rest }: ButtonProps) {
  const pad = size === "sm" ? "px-4 py-2 text-[13px]" : "px-6 py-[10px] text-[14px]";
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-medium leading-none whitespace-nowrap transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${pad} ${VARIANT[variant]} ${className}`}
      {...rest}
    >
      {icon && (
        <span className="material-symbols-rounded" style={{ fontSize: 18, lineHeight: 1, display: "flex", alignItems: "center" }}>
          {icon}
        </span>
      )}
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/*  Card                                                                */
/* ------------------------------------------------------------------ */

interface CardProps {
  children: ReactNode;
  className?: string;
  /** Add p-5 inner padding (default false — caller controls padding) */
  pad?: boolean;
  style?: React.CSSProperties;
  onClick?: () => void;
}

export function Card({ children, className = "", pad, style, onClick }: CardProps) {
  const base = "bg-card border border-line rounded-[var(--r-lg)] shadow-sh1";
  const padding = pad ? " p-5" : "";
  return (
    <div className={`${base}${padding} ${className}`} style={style} onClick={onClick}>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  MetricCard                                                          */
/* ------------------------------------------------------------------ */

interface MetricCardProps {
  label: ReactNode;
  value: ReactNode;
  /** Optional color string for the value (e.g. scoreColor result) */
  valueColor?: string;
  /** Append extra content below value (e.g. MetricBar) */
  children?: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

export function MetricCard({ label, value, valueColor, children, className = "", style }: MetricCardProps) {
  return (
    <div
      className={`bg-card border border-line rounded-[var(--r-md)] p-5 shadow-sh1 flex flex-col gap-1.5 min-h-[88px] ${className}`}
      style={style}
    >
      <h3 className="card-label">{label}</h3>
      <div className="val" style={valueColor ? { color: valueColor } : undefined}>
        {value}
      </div>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  SectionHead                                                         */
/* ------------------------------------------------------------------ */

interface SectionHeadProps {
  /** Icon component (from Icon.*) */
  icon?: FC<{ className?: string; style?: React.CSSProperties }>;
  children: ReactNode;
  /** Optional subtitle shown below */
  sub?: ReactNode;
  /** Margin bottom class on the title row (default "mb-3.5") */
  mb?: string;
  /** Extra class on the title row div */
  className?: string;
  /** Extra content placed to the right of the title (e.g. a badge) */
  trailing?: ReactNode;
}

export function SectionHead({ icon: Ico, children, sub, mb = "mb-3.5", className = "", trailing }: SectionHeadProps) {
  return (
    <div className={mb}>
      <div className={`text-[15px] font-medium text-ink flex items-center gap-2 ${className}`}>
        {Ico && <Ico />}
        {children}
        {trailing && <span className="ml-auto">{trailing}</span>}
      </div>
      {sub && <div className="text-[13px] text-mute font-medium mt-1.5">{sub}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  DataList                                                            */
/* ------------------------------------------------------------------ */

interface DataListItem {
  label: ReactNode;
  value: ReactNode;
}

interface DataListProps {
  items: DataListItem[];
  className?: string;
}

export function DataList({ items, className = "" }: DataListProps) {
  return (
    <ul className={`data-list ${className}`}>
      {items.map((item, i) => (
        <li key={i}>
          <span>{item.label}</span>
          <span>{item.value}</span>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/*  StatusBadge                                                         */
/* ------------------------------------------------------------------ */

type StatusVariant = "pass" | "fail" | "warn" | "info" | "neutral";

const VARIANT_CLASS: Record<StatusVariant, string> = {
  pass:    "bg-t-emerald text-c-emerald",
  fail:    "bg-t-rose text-c-rose",
  warn:    "bg-t-amber text-c-amber",
  info:    "bg-t-cyan text-c-cyan",
  neutral: "bg-bg2 text-ink2",
};

interface StatusBadgeProps {
  variant: StatusVariant;
  children: ReactNode;
  className?: string;
}

export function StatusBadge({ variant, children, className = "" }: StatusBadgeProps) {
  return (
    <span className={`inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono ${VARIANT_CLASS[variant]} ${className}`}>
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Chip                                                                */
/* ------------------------------------------------------------------ */

type ChipVariant = "default" | "pos" | "neg" | "warn" | "brand";

const CHIP_CLASS: Record<ChipVariant, string> = {
  default: "bg-transparent text-ink2 border border-line2",
  pos:     "bg-t-emerald text-c-emerald border-transparent",
  neg:     "bg-t-rose text-c-rose border-transparent",
  warn:    "bg-t-amber text-c-amber border-transparent",
  brand:   "bg-accent-soft text-accent-on-soft border-transparent",
};

interface ChipProps {
  variant?: ChipVariant;
  children: ReactNode;
  className?: string;
}

export function Chip({ variant = "default", children, className = "" }: ChipProps) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--r-sm)] text-[11.5px] font-medium font-mono whitespace-nowrap border ${CHIP_CLASS[variant]} ${className}`}>
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  EmptyState                                                          */
/* ------------------------------------------------------------------ */

interface EmptyStateProps {
  icon: FC<any>;
  title: string;
  sub: string;
}

export function EmptyState({ icon: Ico, title, sub }: EmptyStateProps) {
  return (
    <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 text-center p-12 text-mute">
      <Ico />
      <b className="block text-ink2 text-[15px] mb-1.5 mt-3">{title}</b>
      <div>{sub}</div>
    </div>
  );
}
