"use client";

import { useApp } from "./AppProvider";
import { IconPlay, IconRefresh, IconStop } from "./Icons";
import { AnimatePresence, EXIT, motion, Rolling, SPRING_SOFT } from "./motion";

export function ScanProgress() {
  const { scan, t, stopScan } = useApp();
  const pct = scan.total ? Math.round((scan.done / scan.total) * 100) : 0;
  return (
    <div className="flex items-center gap-3" role="status" aria-live="polite">
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex justify-between text-xs text-muted">
          <span>
            {t("scanning")} <Rolling value={`${scan.done}/${scan.total}`} /> {t("stocks")}
          </span>
          <Rolling value={`${pct}%`} />
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-[var(--glass-strong)]">
          <motion.div
            className="progress-shine relative h-full overflow-hidden rounded-full bg-gradient-to-r from-accent to-accent-2"
            initial={{ width: "3%" }}
            animate={{ width: `${Math.max(pct, 3)}%` }}
            transition={SPRING_SOFT}
          />
        </div>
      </div>
      <button type="button" className="btn btn-ghost px-4" onClick={stopScan}>
        <IconStop size={14} />
        {t("stop")}
      </button>
    </div>
  );
}

export function ScanPanel() {
  const { scan, snapshots } = useApp();
  const state = scan.running ? "running" : Object.keys(snapshots).length ? "done" : "empty";
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={state} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: SPRING_SOFT }} exit={{ opacity: 0, y: -4, transition: EXIT }}>
        <ScanPanelBody />
      </motion.div>
    </AnimatePresence>
  );
}

function ScanPanelBody() {
  const { scan, t, lang, startScan, asOf, snapshots, dataSource, universeSource, universe } = useApp();
  const count = Object.keys(snapshots).length;

  if (scan.running) {
    return (
      <section className="glass rounded-[24px] p-4">
        <ScanProgress />
      </section>
    );
  }

  if (!count) {
    return (
      <section className="glass relative overflow-hidden rounded-[28px] p-6 text-center sm:p-10">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {lang === "id" ? "Temukan setup teknikal di seluruh BEI" : "Find technical setups across the whole IDX"}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">{t("neverScanned")}</p>
        <button type="button" className="btn btn-primary mt-6 px-7 text-base" onClick={() => startScan()}>
          <IconPlay size={16} />
          {t("scan")} · <span className="num">{universe.length}</span>
        </button>
        {dataSource === "fixture" && <p className="mt-3 text-xs text-warn">{t("demoHint")}</p>}
      </section>
    );
  }

  const time = asOf
    ? new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(asOf)
    : "–";

  return (
    <section className="glass flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[22px] px-4 py-3">
      <div className="min-w-0 flex-1 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">
            <Rolling value={String(count)} /> {t("stocks")}
          </span>
          {dataSource === "fixture" && (
            <span className="rounded-full bg-warn/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-warn" title={t("demoHint")}>
              {t("demoData")}
            </span>
          )}
          {scan.failed > 0 && (
            <span className="text-xs text-muted">
              · <span className="num">{scan.failed}</span> {t("failed")}
            </span>
          )}
        </div>
        <div className="text-xs text-muted">
          {t("lastScan")}: {time}
          {universeSource === "bundled" && dataSource !== "fixture" && <span className="block text-warn">{t("bundledUniverse")}</span>}
        </div>
      </div>
      <button type="button" className="btn btn-ghost" onClick={() => startScan()}>
        <IconRefresh size={16} />
        {t("rescan")}
      </button>
    </section>
  );
}
