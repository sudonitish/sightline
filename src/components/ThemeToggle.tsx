"use client";

import React, { useEffect, useState } from "react";
import { Icon } from "@/lib/icons";

export default function ThemeToggle() {
  const [theme, setTheme] = useState<string>("dark");

  useEffect(() => {
    // Sync from the DOM attribute set by the no-flash script in <head>.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(document.documentElement.getAttribute("data-theme") || "dark");
  }, []);

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("sightline-theme", next);
    } catch {}
  };

  return (
    <button className="icon-btn" onClick={toggle} aria-label="Toggle theme" suppressHydrationWarning>
      {theme === "dark" ? <Icon.Sun /> : <Icon.Moon />}
    </button>
  );
}
