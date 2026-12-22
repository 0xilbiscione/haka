"use client";

import { AnimatePresence, LayoutGroup, motion, MotionConfig, useReducedMotion, type Transition, type Variants } from "motion/react";
import { useEffect, useState, useSyncExternalStore, ViewTransition, type ReactNode } from "react";
import { flushSync } from "react-dom";

/*
 * Haka motion system. Every animation in the app comes from these few springs so the whole UI moves with one feel.
 * MotionConfig reducedMotion="user" turns transform and layout animation off for people who ask their OS for less
 * motion; opacity changes stay so state changes are still visible. View transitions get the same treatment in CSS.
 */

/** UI spring: pills, layout moves, toggles. Quick, with a little settle. */
export const SPRING: Transition = { type: "spring", visualDuration: 0.32, bounce: 0.18 };
/** Entrances: cards and panels arriving. */
export const SPRING_SOFT: Transition = { type: "spring", visualDuration: 0.45, bounce: 0.12 };
/** Rolling digits: a visible overshoot reads as counting. */
export const SPRING_ROLL: Transition = { type: "spring", visualDuration: 0.55, bounce: 0.22 };
/** Exits are short and plain: things leaving should not compete with what stays. */
export const EXIT: Transition = { duration: 0.16, ease: [0.4, 0, 1, 1] };

export function MotionRoot({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      {children}
    </MotionConfig>
  );
}

/** Stagger container + item for lists that appear together. */
export const stagger: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.035, delayChildren: 0.02 } } };
export const rise: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: SPRING_SOFT },
  exit: { opacity: 0, scale: 0.97, transition: EXIT },
};

/** Delay for item `i` of a list, capped so long lists still finish quickly. */
export const staggerDelay = (i: number) => Math.min(i, 10) * 0.035;

/**
 * Highlight that morphs between the selected options of one control. Put it as the first child of each option
 * (which must be `relative isolate`) and render it only on the selected one; the shared layoutId moves it.
 */
export function Pill({ id, className = "bg-[var(--glass-strong)]" }: { id: string; className?: string }) {
  return <motion.span layoutId={id} aria-hidden="true" className={`absolute inset-0 -z-10 rounded-[inherit] ${className}`} transition={SPRING} />;
}

/** Scopes Pill layoutIds so two instances of the same control never trade highlights. */
export function MorphGroup({ id, children }: { id: string; children: ReactNode }) {
  return <LayoutGroup id={id}>{children}</LayoutGroup>;
}

/**
 * A number that rolls digit by digit when it changes. Pass the already formatted text ("Rp 1.234.500", "12 dari 12");
 * digits roll, every other character stays put. Screen readers get the plain text once.
 */
export function Rolling({ value, className = "", rollIn = false }: { value: string; className?: string; rollIn?: boolean }) {
  const reduce = useReducedMotion();
  if (reduce) return <span className={className}>{value}</span>;
  const chars = [...value];
  return (
    <span className={`num whitespace-nowrap ${className}`}>
      <span className="roll-text sr-only">{value}</span>
      <span className="roll-reel" aria-hidden="true">
        {chars.map((ch, i) => {
          // Key from the right so units stay in place when the number gains or loses a leading digit.
          const key = chars.length - i;
          return /\d/.test(ch) ? <Digit key={key} d={Number(ch)} rollIn={rollIn} /> : <span key={key}>{ch}</span>;
        })}
      </span>
    </span>
  );
}

function Digit({ d, rollIn }: { d: number; rollIn: boolean }) {
  return (
    // The invisible 0 gives the slot its width and keeps the text baseline; clip-path (not overflow) hides the reel
    // without moving that baseline.
    <span className="relative inline-block [clip-path:inset(0)]">
      <span className="invisible before:content-['0']" />
      <motion.span
        className="absolute inset-x-0 top-0 flex flex-col items-center"
        initial={rollIn ? { y: "0%" } : false}
        animate={{ y: `${-d * 10}%` }}
        transition={SPRING_ROLL}
      >
        {/* Digits drawn as pseudo-content: they never reach copied text or find-in-page. */}
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <span key={n} data-n={n} className="before:content-[attr(data-n)]" />
        ))}
      </motion.span>
    </span>
  );
}

/** Height-animated disclosure with a real exit. */
export function Collapse({ open, children, className }: { open: boolean; children: ReactNode; className?: string }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="c"
          className={`overflow-hidden ${className ?? ""}`}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1, transition: SPRING_SOFT }}
          exit={{ height: 0, opacity: 0, transition: EXIT }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Page wrapper for route changes. Tab bar links tag their navigation "nav-forward" or "nav-back" by tab order and
 * the page slides that way; anything untyped (browser back, redirects) cross-fades.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const dir = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "page-fade" };
  return (
    <ViewTransition enter={dir} exit={dir} default="none">
      {children}
    </ViewTransition>
  );
}

/** The same stock code on the list and on the detail page morphs between the two. */
export function SharedCode({ code, on = true, children }: { code: string; on?: boolean; children: ReactNode }) {
  // A name may be mounted only once, so layouts that render twice (phone cards and desktop table) pass `on` for the
  // one that is showing.
  if (!on) return children;
  return (
    <ViewTransition name={`stock-${code}`} share="morph" default="none">
      {children}
    </ViewTransition>
  );
}

/** Matches a media query; false during server render. */
export function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/**
 * True while the page is being printed. The switch is committed synchronously in `beforeprint`, so charts can swap
 * their animated SVG for static shapes before the browser takes the print snapshot.
 */
export function usePrinting() {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const on = () => flushSync(() => setPrinting(true));
    const off = () => setPrinting(false);
    window.addEventListener("beforeprint", on);
    window.addEventListener("afterprint", off);
    return () => {
      window.removeEventListener("beforeprint", on);
      window.removeEventListener("afterprint", off);
    };
  }, []);
  return printing;
}

export { AnimatePresence, motion };
