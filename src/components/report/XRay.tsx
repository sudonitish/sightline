"use client";

import React, { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { XRayFinding } from "@/types/report";

const sev = (s: number) => (s < 0.5 ? "var(--c-rose)" : "var(--c-amber)");

/**
 * The page, diagnosed in place: a full-page screenshot with numbered pins on
 * located issues. `active` is controlled so pins and fix cards highlight each other.
 * With `scanning`, a scanline loops over the image while engines are still running.
 */
export function XRayStage({
  shot,
  width,
  height,
  findings = [],
  active = null,
  onActive,
  scanning = false,
  alt,
  className = "",
  device = "desktop",
  host,
}: {
  shot: string;
  width?: number;
  height?: number;
  findings?: XRayFinding[];
  active?: number | null;
  onActive?: (i: number | null) => void;
  scanning?: boolean;
  alt: string;
  className?: string;
  /** Frame the shot at the device's real proportions instead of stretching it. */
  device?: "mobile" | "desktop";
  host?: string;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const W = width || 1;
  const H = height || 1;

  // Bring the active finding into view inside the scrollable stage.
  useEffect(() => {
    if (active == null) return;
    const f = findings[active];
    const wrap = wrapRef.current;
    const stage = stageRef.current;
    if (!f || !wrap || !stage) return;
    const wrapTop = wrap.getBoundingClientRect().top - stage.getBoundingClientRect().top + stage.scrollTop;
    const topPx = wrapTop + (f.rect.top / H) * wrap.offsetHeight;
    stage.scrollTo({ top: Math.max(0, topPx - stage.clientHeight / 2), behavior: reduce ? "auto" : "smooth" });
  }, [active, findings, H, reduce]);

  return (
    <div className={`xray-stage device-${device} no-scrollbar ${className}`} ref={stageRef}>
      <div className={`xray-frame ${device}`}>
        {device === "desktop" && (
          <div className="xray-chrome" aria-hidden="true">
            <i /><i /><i />
            {host && <span>{host}</span>}
          </div>
        )}
      <div className="xray-imgwrap" ref={wrapRef}>
        <img src={shot} alt={alt} width={width} height={height} style={width && height ? { aspectRatio: `${width} / ${height}` } : undefined} />
        {findings.map((f, i) => (
          <div
            key={`m${f.id}`}
            className="xray-marker"
            style={{
              left: `${(f.rect.left / W) * 100}%`,
              top: `${(f.rect.top / H) * 100}%`,
              width: `${(f.rect.width / W) * 100}%`,
              height: `${(f.rect.height / H) * 100}%`,
              borderColor: sev(f.score),
              background: active === i ? "oklch(1 0 0 / 0.06)" : "transparent",
              boxShadow: active === i ? "0 0 0 9999px oklch(0 0 0 / 0.55)" : "none",
              zIndex: active === i ? 2 : 1,
            }}
          />
        ))}
        {findings.map((f, i) => (
          <motion.button
            key={`p${f.id}`}
            type="button"
            className={`xray-pin${active === i ? " active" : ""}`}
            style={{ left: `${(f.rect.left / W) * 100}%`, top: `${(f.rect.top / H) * 100}%`, background: sev(f.score) }}
            initial={reduce ? false : { scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.9 + i * 0.07, type: "spring", stiffness: 280, damping: 18 }}
            onClick={() => onActive?.(active === i ? null : i)}
            onMouseEnter={() => onActive?.(i)}
            aria-label={`Issue ${i + 1}: ${f.title}`}
            title={f.title}
          >
            {i + 1}
          </motion.button>
        ))}
        <div className={scanning ? "xray-scan looping" : "xray-scan"} />
      </div>
      </div>
    </div>
  );
}
