"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Icon, type IconName } from "@/lib/icons";

export interface Command {
  id: string;
  label: string;
  group: string;
  icon?: IconName;
  hint?: string;
  run: () => void;
}

/** ⌘K / Ctrl+K palette: jump to sections and fixes, run report actions. */
export function CommandPalette({ commands, open, setOpen }: { commands: Command[]; open: boolean; setOpen: (o: boolean) => void }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setQ("");
      setSel(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return commands;
    return commands
      .map((c) => ({ c, i: (c.label + " " + c.group + " " + (c.hint ?? "")).toLowerCase().indexOf(t) }))
      .filter((x) => x.i >= 0)
      .sort((a, b) => a.i - b.i)
      .map((x) => x.c);
  }, [q, commands]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-i="${sel}"]`)?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  const run = (c?: Command) => {
    if (!c) return;
    setOpen(false);
    setTimeout(c.run, 0);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(results.length - 1, s + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); run(results[sel]); }
    else if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="cmdk-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} onMouseDown={() => setOpen(false)}>
          <motion.div
            className="cmdk"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="cmdk-input">
              <Icon.Search />
              <input
                ref={inputRef}
                autoFocus
                value={q}
                onChange={(e) => { setQ(e.target.value); setSel(0); }}
                onKeyDown={onKeyDown}
                placeholder="Jump to a section, a fix, or an action…"
                aria-label="Search commands"
                role="combobox"
                aria-expanded="true"
                aria-controls="cmdk-list"
                aria-activedescendant={results[sel] ? `cmdk-${results[sel].id}` : undefined}
              />
              <kbd>esc</kbd>
            </div>
            <div className="cmdk-list" ref={listRef} id="cmdk-list" role="listbox">
              {results.length === 0 && <div className="cmdk-empty">No matches.</div>}
              {results.map((c, i) => {
                const I = c.icon ? Icon[c.icon] : null;
                const head = i === 0 || results[i - 1].group !== c.group ? c.group : null;
                return (
                  <React.Fragment key={c.id}>
                    {head && <div className="cmdk-group">{head}</div>}
                    <button
                      type="button"
                      id={`cmdk-${c.id}`}
                      role="option"
                      aria-selected={i === sel}
                      data-i={i}
                      className={`cmdk-item${i === sel ? " sel" : ""}`}
                      onMouseMove={() => setSel(i)}
                      onClick={() => run(c)}
                    >
                      {I ? <I /> : <span className="w-[20px]" />}
                      <span className="truncate">{c.label}</span>
                      {c.hint && <span className="cmdk-hint">{c.hint}</span>}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
