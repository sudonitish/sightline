"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Icon } from "@/lib/icons";
import { impactColor, QUESTIONS, type Fix } from "@/lib/scoring";
import { CopyButton, MarkdownText } from "@/components/report/shared";

const IMPACT_LABEL = { high: "High impact", medium: "Medium", low: "Low" } as const;

/**
 * One fix: problem → why it matters → exact fix (code) → spec link.
 * `pin` links the card to an X-Ray marker; hovering either highlights both.
 */
export function FixCard({
  fix,
  pin,
  done = false,
  onToggleDone,
  active = false,
  onHover,
  defaultOpen = false,
  showSection = false,
  onGoSection,
}: {
  fix: Fix;
  pin?: number;
  done?: boolean;
  onToggleDone?: () => void;
  active?: boolean;
  onHover?: (on: boolean) => void;
  defaultOpen?: boolean;
  showSection?: boolean;
  onGoSection?: () => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const q = QUESTIONS.find((x) => x.key === fix.section);

  return (
    <div
      className={`fix${active ? " active" : ""}${done ? " done" : ""}`}
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
      id={`fix-${fix.id}`}
    >
      <div className="fix-row">
        {onToggleDone && (
          <button
            type="button"
            className="fix-check"
            onClick={onToggleDone}
            aria-pressed={done}
            aria-label={done ? `Mark "${fix.title}" as not done` : `Mark "${fix.title}" as done`}
            title={done ? "Done" : "Mark done"}
          >
            {done ? <Icon.SquareCheck /> : <Icon.Square />}
          </button>
        )}
        <button type="button" className="fix-main" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <span className="fix-title">
            {pin != null && <span className="fix-pin" style={{ background: impactColor(fix.impact) }}>{pin}</span>}
            <span className="min-w-0"><MarkdownText text={fix.title} /></span>
          </span>
          <span className="fix-meta">
            <span className="fix-impact" style={{ color: impactColor(fix.impact) }}>
              <i style={{ background: impactColor(fix.impact) }} />
              {IMPACT_LABEL[fix.impact]}
            </span>
            {fix.value && <span className="fix-value">{fix.value}</span>}
            {showSection && q && <span className="fix-value">{q.short}</span>}
            <Icon.ChevronDown className="fix-chev" style={{ transform: open ? "rotate(180deg)" : undefined }} />
          </span>
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            className="fix-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="fix-body-inner">
              {fix.why && <p className="fix-why"><MarkdownText text={fix.why} /></p>}
              {fix.code && (
                <div className="fix-code">
                  <div className="fix-code-head">
                    <span>{fix.codeLang === "http" ? "Response header" : fix.codeLang === "json" ? "JSON-LD" : "Add to your HTML"}</span>
                    <CopyButton text={fix.code} />
                  </div>
                  <pre>
                    <code>{fix.codeLang === "json" ? `<script type="application/ld+json">\n${fix.code}\n</script>` : fix.code}</code>
                  </pre>
                </div>
              )}
              <div className="fix-links">
                {fix.learn && (
                  <a href={fix.learn} target="_blank" rel="noreferrer" className="audit-link">
                    Read the spec <Icon.ArrowUpRight />
                  </a>
                )}
                {onGoSection && q && (
                  <button type="button" className="audit-link" onClick={onGoSection}>
                    See evidence in {q.short} <Icon.ArrowRight />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** A section's fix list with done toggles. */
export function FixList({
  fixes,
  done,
  onToggle,
  empty = "Nothing to fix here.",
  limit,
}: {
  fixes: Fix[];
  done: string[];
  onToggle: (id: string) => void;
  empty?: string;
  limit?: number;
}) {
  const [all, setAll] = useState(false);
  if (!fixes.length)
    return (
      <div className="flex items-center gap-2.5 text-c-emerald font-medium text-[14px] py-3">
        <Icon.CheckCircle /> {empty}
      </div>
    );
  const shown = limit && !all ? fixes.slice(0, limit) : fixes;
  return (
    <div className="fix-list">
      {shown.map((f) => (
        <FixCard key={f.id} fix={f} done={done.includes(f.id)} onToggleDone={() => onToggle(f.id)} />
      ))}
      {limit && fixes.length > limit && (
        <button type="button" className="fix-more" onClick={() => setAll((a) => !a)}>
          {all ? "Show fewer" : `Show all ${fixes.length} fixes`}
          <Icon.ChevronDown style={{ transform: all ? "rotate(180deg)" : undefined }} />
        </button>
      )}
    </div>
  );
}
