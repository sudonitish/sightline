"use client";

import { useEffect } from "react";

// Material 3 touch ripple — delegated, app-wide. Mounts once.
export default function Ripple() {
  useEffect(() => {
    const SEL = "button, .nav-item, .summary-card, .xray-find, summary, [data-ripple]";
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const t = (e.target as HTMLElement | null)?.closest(SEL) as HTMLElement | null;
      if (!t || t.hasAttribute("disabled")) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const cs = getComputedStyle(t);
      if (cs.position === "static") t.style.position = "relative";
      if (cs.overflow !== "hidden") t.style.overflow = "hidden";
      const rect = t.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2;
      const span = document.createElement("span");
      span.className = "md-ripple";
      span.style.width = span.style.height = `${size}px`;
      span.style.left = `${e.clientX - rect.left - size / 2}px`;
      span.style.top = `${e.clientY - rect.top - size / 2}px`;
      t.appendChild(span);
      span.addEventListener("animationend", () => span.remove());
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);
  return null;
}
