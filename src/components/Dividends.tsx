"use client";

import { useEffect, useMemo, useState } from "react";
import { decodeBasket, encodeBasket, validBasket, type Item, type Pay, type State } from "@/lib/basket";
import { evalScreen } from "@/lib/rules";
import { useApp } from "./AppProvider";
import { IconPlay, IconPlus, IconPrint, IconTrash } from "./Icons";
import { ScanProgress } from "./ScanPanel";
import { AnimatePresence, Collapse, EXIT, motion, Rolling, SPRING, SPRING_SOFT, staggerDelay, usePrinting } from "./motion";
import { useAllScreens } from "./screens";

// Dividend calculator. The visitor builds the basket: stocks from a Haka screen, the watchlist, or a manual search.
// Price and the yearly dividend estimate come from the scan (close, divYield); payment months and amounts are the
// visitor's own entries, because Haka has no dividend dates. Everything stays in this browser (localStorage) unless
// the visitor shares a link, which carries the basket in its `p` query parameter.

type DivEvent = { exDate: number; amount: number };

// Yahoo gives ex-dividend dates. IDX pays within about two to four weeks after the ex-date, so the calendar places
// each payment in the month of ex-date + PAY_LAG_DAYS (WIB) and shows the ex-date so it can be checked.
const PAY_LAG_DAYS = 18;
const payMonth = (exDate: number) => new Date((exDate + 7 * 3600 + PAY_LAG_DAYS * 86400) * 1000).getUTCMonth();
const lastYear = (ev: DivEvent[]) => ev.filter((e) => e.exDate >= Date.now() / 1000 - 365 * 86400);
function paysFromHistory(ev: DivEvent[]): Pay[] {
  const by = new Map<number, number>();
  for (const e of lastYear(ev)) by.set(payMonth(e.exDate), (by.get(payMonth(e.exDate)) ?? 0) + e.amount);
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([m, dps]) => ({ m, dps: Math.round(dps * 10) / 10 }));
}

const COLORS = ["#257de0", "#f47230", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#6a4ce2", "#ec4647", "#878787"];
const color = (i: number) => COLORS[i % COLORS.length];
const KEY = "haka:dividends:v2";

const TXT = {
  title: { id: "Kalkulator dividen", en: "Dividend calculator" },
  intro: {
    id: "Pilih saham dari hasil screen Haka, daftar pantauan, atau cari sendiri. Isi lot dan bulan bayar dividennya. Halaman ini menghitung modal, dividen per bulan, dan bulan yang masih di bawah target Anda.",
    en: "Pick stocks from a Haka screen, your watchlist, or a search. Enter lots and the months each one pays. This page works out the capital, the dividend per month, and the months still under your target.",
  },
  capital: { id: "Modal", en: "Capital" },
  year: { id: "Dividen setahun", en: "Dividends a year" },
  avg: { id: "Rata-rata per bulan", en: "Average a month" },
  low: { id: "Bulan di bawah target", en: "Months under target" },
  of12: { id: "dari 12", en: "of 12" },
  pick: { id: "Pilih saham", en: "Pick stocks" },
  fromScreen: { id: "Dari screen Haka", en: "From a Haka screen" },
  watchlist: { id: "Daftar pantauan", en: "Watchlist" },
  matches: { id: "saham cocok", en: "matching stocks" },
  addAll: { id: "Tambah semua", en: "Add all" },
  added: { id: "Sudah ditambahkan", en: "Added" },
  noScan: {
    id: "Belum ada data pindaian. Pindai pasar dulu agar screen bisa menyaring saham.",
    en: "No scan data yet. Scan the market first so the screen can filter stocks.",
  },
  scannedOf: { id: "Screen dijalankan pada", en: "Screen runs on" },
  noMatch: { id: "Tidak ada saham yang cocok dengan screen ini.", en: "No stocks match this screen." },
  search: { id: "Tambah manual: cari kode atau nama", en: "Add by hand: search code or name" },
  searchPh: { id: "BBRI, Telkom…", en: "BBRI, Telkom…" },
  noFound: { id: "Tidak ada saham dengan kata itu.", en: "No stock matches that." },
  basket: { id: "Portofolio isian Anda", en: "Your basket" },
  emptyBasket: {
    id: "Belum ada saham. Ambil dari screen Haka di atas atau tambahkan manual.",
    en: "No stocks yet. Take them from a Haka screen above or add them by hand.",
  },
  target: { id: "Target per bulan", en: "Target a month" },
  price: { id: "Harga", en: "Price" },
  noPrice: { id: "memuat harga…", en: "loading price…" },
  lot: { id: "Lot", en: "Lots" },
  badLot: { id: "Isi bilangan bulat 0 atau lebih.", en: "Enter a whole number, 0 or more." },
  dpsYear: { id: "Dividen per lembar setahun (Rp)", en: "Dividend per share a year (Rp)" },
  estimate: { id: "perkiraan dari dividend yield", en: "estimate from dividend yield" },
  noYield: { id: "yield tidak tersedia, isi sendiri", en: "no yield data, enter it" },
  months: { id: "Bulan bayar", en: "Paid in" },
  noMonths: { id: "Pilih bulan bayar agar dividen masuk kalender.", en: "Pick the payment months to put the dividend on the calendar." },
  history: { id: "Riwayat dividen 12 bulan (Haka, sumber Yahoo)", en: "Dividends in the last 12 months (Haka, from Yahoo)" },
  historyLoading: { id: "memuat riwayat dividen…", en: "loading dividend history…" },
  historyNone: { id: "Tidak ada dividen tunai dalam 12 bulan terakhir. Isi bulan bayar sendiri bila ada.", en: "No cash dividend in the last 12 months. Pick the months yourself if there is one." },
  historyFail: { id: "Riwayat dividen gagal dimuat.", en: "Couldn't load the dividend history." },
  ex: { id: "ex", en: "ex" },
  paid: { id: "bayar ±", en: "paid ±" },
  useHistory: { id: "Isi dari riwayat", en: "Fill from history" },
  autoNote: { id: "Bulan bayar diisi otomatis dari riwayat.", en: "Payment months filled from the history." },
  perMonthShare: { id: "Rp per lembar tiap bulan bayar", en: "Rp per share in each payment month" },
  remove: { id: "Hapus", en: "Remove" },
  calendar: { id: "Kalender dividen", en: "Dividend calendar" },
  calendarHint: { id: "Dividen yang diterima tiap bulan, per saham, sesuai lot dan bulan bayar di bawah.", en: "Dividends received each month, per stock, from the lots and payment months below." },
  noPay: { id: "Tidak ada pembayaran", en: "No payments" },
  underTarget: { id: "di bawah target", en: "under target" },
  autoShort: { id: "diisi dari riwayat", en: "filled from history" },
  editValues: { id: "Ubah nilai dividen", en: "Edit dividend amounts" },
  perShareYr: { id: "per lembar setahun", en: "per share a year" },
  historyShort: { id: "Riwayat 12 bulan", en: "Last 12 months" },
  pdf: { id: "Simpan PDF", en: "Save PDF" },
  printed: { id: "Dicetak", en: "Printed" },
  printSource: { id: "Dibuat dengan kalkulator dividen Haka", en: "Made with the Haka dividend calculator" },
  share: { id: "Salin tautan portofolio ini", en: "Copy a link to this basket" },
  copied: { id: "Tautan disalin.", en: "Link copied." },
  postX: { id: "Bagikan ke X", en: "Post on X" },
  xText: { id: "Kalender dividen bulanan saya, dihitung dengan Haka:", en: "My monthly dividend calendar, worked out with Haka:" },
  copyFail: { id: "Tidak bisa menyalin otomatis. Salin alamat di bilah peramban.", en: "Couldn't copy. Copy the address from the browser bar." },
  clear: { id: "Kosongkan", en: "Clear" },
  cleared: { id: "Portofolio dikosongkan.", en: "Basket cleared." },
  share2: { id: "Porsi modal", en: "Share of capital" },
  stocksN: { id: "saham", en: "stocks" },
  emptyDonut: { id: "Isi lot untuk melihat porsi modal.", en: "Enter lots to see the split." },
  perMonth: { id: "Dividen per bulan", en: "Dividends per month" },
  divKey: { id: "Dividen", en: "Dividends" },
  targetKey: { id: "Target", en: "Target" },
  seeMonths: { id: "Lihat angka per bulan", en: "Show the figures per month" },
  month: { id: "Bulan", en: "Month" },
  from: { id: "Dari", en: "From" },
  notesTitle: { id: "Sebelum memakai angka ini", en: "Before you use these figures" },
  n1: { id: "Ini kalkulator, bukan rekomendasi membeli atau menjual saham. Pilihan saham dan risikonya ada pada Anda.", en: "This is a calculator, not a recommendation to buy or sell. The choice of stocks and the risk are yours." },
  n2: {
    id: "Harga dan dividend yield dari pindaian Haka (Yahoo Finance dan TradingView, tertunda dan tidak resmi). Perkiraan dividen = yield × harga, berdasarkan 12 bulan terakhir.",
    en: "Price and dividend yield come from the Haka scan (Yahoo Finance and TradingView, delayed and unofficial). Dividend estimate = yield × price, based on the last 12 months.",
  },
  n3: {
    id: "Bulan bayar dan nilai tiap pembayaran diisi dari riwayat dividen 12 bulan terakhir (tanggal ex-dividen dari Yahoo Finance). Bulan bayar diperkirakan dari tanggal ex + 18 hari; pembayaran tahun depan bisa bergeser atau berubah nilainya. Anda bisa mengubahnya.",
    en: "Payment months and amounts come from the last 12 months of dividends (ex-dividend dates from Yahoo Finance). The payment month is estimated as the ex-date + 18 days; next year's payments can move or change. You can edit them.",
  },
  n4: {
    id: "Dividen bebas pajak bagi perorangan dalam negeri bila diinvestasikan kembali di Indonesia sesuai aturan. Bila tidak, dipotong PPh final 10 %.",
    en: "Dividends are tax-free for resident individuals when reinvested in Indonesia under the rules; otherwise a 10 % final tax applies.",
  },
  n5: { id: "Cek jadwal resmi di keterbukaan informasi IDX atau situs investor tiap emiten.", en: "Check the official schedule in IDX disclosures or each issuer's investor site." },
  idxLink: { id: "Keterbukaan informasi IDX", en: "IDX disclosures" },
} as const;

const MONTHS = {
  id: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};
const MONTHS_LONG = {
  id: ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

const rp = (v: number) => "Rp " + Math.round(v).toLocaleString("id-ID");
const short = (v: number) => (v >= 1e6 ? (v / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " jt" : Math.round(v / 1e3) + " rb");
const round1 = (v: number) => Math.round(v * 10) / 10;
function initial(): State {
  const shared =
    decodeBasket(new URLSearchParams(location.search).get("p")) ??
    decodeBasket(new URLSearchParams(location.hash.slice(1)).get("p"));
  if (shared) return shared;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (validBasket(saved)) return saved;
  } catch {
    /* storage blocked or corrupt: start empty */
  }
  return { items: [], target: 1_000_000 };
}

export function Dividends() {
  const { lang, snapshots, universe, tickerMap, watchlist, scan, startScan } = useApp();
  const tx = (k: keyof typeof TXT) => TXT[k][lang];
  const { all: screens, label } = useAllScreens();
  const [st, setSt] = useState<State | null>(null);
  const [screenId, setScreenId] = useState("dividend");
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from the URL hash or localStorage
    setSt(initial());
  }, []);
  useEffect(() => {
    if (!st) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
    } catch {
      /* private mode: keep working without saving */
    }
  }, [st]);
  useEffect(() => {
    if (!msg) return;
    const h = setTimeout(() => setMsg(""), 4000);
    return () => clearTimeout(h);
  }, [msg]);

  // Basket stocks with no scan data yet (added by hand or from a shared link) get fetched once.
  const missing = useMemo(() => (st ? st.items.map((i) => i.code).filter((c) => !snapshots[c]) : []), [st, snapshots]);
  const [divs, setDivs] = useState<Record<string, DivEvent[] | "error">>({});
  const [divAsked, setDivAsked] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!st) return;
    const want = st.items.map((i) => i.code).filter((c) => !divAsked.has(c));
    if (!want.length) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mark codes as requested before the fetch so they are asked once
    setDivAsked((s) => new Set([...s, ...want]));
    for (let k = 0; k < want.length; k += 60) {
      const chunk = want.slice(k, k + 60);
      fetch("/api/dividends?codes=" + chunk.join(","))
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((j: { dividends: Record<string, DivEvent[]>; failed: string[] }) => {
          setDivs((d) => ({ ...d, ...j.dividends, ...Object.fromEntries(j.failed.map((c) => [c, "error" as const])) }));
          // Stocks still on automatic with no months yet get their calendar from the history.
          setSt((prev) =>
            prev && {
              ...prev,
              items: prev.items.map((it) => {
                const ev = j.dividends[it.code];
                return ev && it.auto !== false && it.pays.length === 0 ? { ...it, pays: paysFromHistory(ev), dpsYear: null, auto: true } : it;
              }),
            },
          );
        })
        .catch(() => setDivs((d) => ({ ...d, ...Object.fromEntries(chunk.map((c) => [c, "error" as const])) })));
    }
  }, [st, divAsked]);

  const [asked, setAsked] = useState<string>("");
  useEffect(() => {
    const key = missing.join(",");
    if (!key || scan.running || key === asked) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- remember which codes were requested so a failed fetch is not retried in a loop
    setAsked(key);
    void startScan(missing);
  }, [missing, scan.running, asked, startScan]);

  const snapList = useMemo(() => Object.values(snapshots), [snapshots]);
  const screen = screenId === "watchlist" ? null : screens.find((s) => s.id === screenId) ?? null;
  const candidates = useMemo(() => {
    const list = screenId === "watchlist" ? watchlist.map((c) => snapshots[c]).filter((s) => s != null) : screen ? snapList.filter((s) => evalScreen(s, screen)) : [];
    return [...list].sort((a, b) => (b.v.divYield ?? -1) - (a.v.divYield ?? -1));
  }, [screenId, screen, snapList, snapshots, watchlist]);

  const found = useMemo(() => {
    const q = query.trim().toUpperCase();
    if (q.length < 2) return [];
    return universe.filter((t) => t.code.startsWith(q) || t.name.toUpperCase().includes(q)).slice(0, 8);
  }, [query, universe]);

  const estimate = (code: string) => {
    const v = snapshots[code]?.v;
    return v?.divYield != null && v.close != null ? round1((v.divYield / 100) * v.close) : null;
  };

  const c = useMemo(() => {
    if (!st) return null;
    const rows = st.items.map((it, i) => {
      const price = snapshots[it.code]?.v.close ?? null;
      const perMonth = Array.from({ length: 12 }, (_, m) => it.pays.filter((p) => p.m === m).reduce((a, p) => a + p.dps * 100 * it.lots, 0));
      return { it, i, price, modal: price == null ? 0 : it.lots * 100 * price, perMonth, year: perMonth.reduce((a, b) => a + b, 0) };
    });
    const months = Array.from({ length: 12 }, (_, m) => rows.reduce((a, r) => a + r.perMonth[m], 0));
    return { rows, months, modal: rows.reduce((a, r) => a + r.modal, 0), year: months.reduce((a, b) => a + b, 0) };
  }, [st, snapshots]);

  if (!st || !c) {
    return (
      <div className="glass rounded-[22px] p-6 text-sm text-muted" role="status">
        {lang === "id" ? "Memuat kalkulator…" : "Loading the calculator…"}
      </div>
    );
  }

  const inBasket = new Set(st.items.map((i) => i.code));
  const add = (codes: string[]) => {
    const fresh = codes.filter((code) => !inBasket.has(code));
    if (!fresh.length) return;
    setSt({ ...st, items: [...st.items, ...fresh.map((code) => {
          const ev = divs[code];
          return { code, lots: 0, pays: Array.isArray(ev) ? paysFromHistory(ev) : [], dpsYear: null, auto: true };
        })] });
  };
  const update = (code: string, f: (it: Item) => Item) => setSt({ ...st, items: st.items.map((it) => (it.code === code ? f(it) : it)) });
  const yearOf = (it: Item) => (it.pays.length ? it.pays.reduce((a, p) => a + p.dps, 0) : it.dpsYear ?? estimate(it.code) ?? 0);
  const split = (total: number, months: number[]) => months.map((m) => ({ m, dps: months.length ? round1(total / months.length) : 0 }));

  const setLot = (code: string, raw: string) => {
    setDraft((d) => ({ ...d, [code]: raw }));
    if (raw.trim() === "" || /^\d{1,7}$/.test(raw.trim())) update(code, (it) => ({ ...it, lots: raw.trim() === "" ? 0 : +raw }));
  };
  const toggleMonth = (code: string, m: number) =>
    update(code, (it) => {
      const months = it.pays.some((p) => p.m === m) ? it.pays.map((p) => p.m).filter((x) => x !== m) : [...it.pays.map((p) => p.m), m].sort((a, b) => a - b);
      return { ...it, pays: split(yearOf(it), months), auto: false };
    });
  const setYear = (code: string, raw: string) => {
    const v = raw.trim() === "" ? null : Number(raw);
    if (v != null && !(v >= 0)) return;
    update(code, (it) => ({ ...it, dpsYear: v, pays: split(v ?? estimate(code) ?? 0, it.pays.map((p) => p.m)), auto: false }));
  };
  const setPay = (code: string, m: number, raw: string) => {
    const v = Number(raw);
    if (!(v >= 0)) return;
    update(code, (it) => {
      const pays = it.pays.map((p) => (p.m === m ? { ...p, dps: v } : p));
      return { ...it, pays, dpsYear: pays.reduce((a, p) => a + p.dps, 0), auto: false };
    });
  };
  const fillHistory = (code: string) => {
    const ev = divs[code];
    if (Array.isArray(ev)) update(code, (it) => ({ ...it, pays: paysFromHistory(ev), dpsYear: null, auto: true }));
  };
  const remove = (code: string) => setSt({ ...st, items: st.items.filter((it) => it.code !== code) });
  // The basket goes in the query string, not the hash, so X and chat apps can fetch a preview card for it.
  const shareUrl = () => location.origin + location.pathname + "?p=" + encodeBasket(st);
  const postX = () => {
    const url = shareUrl();
    history.replaceState(null, "", url);
    const intent = new URL("https://x.com/intent/post");
    intent.searchParams.set("text", tx("xText"));
    intent.searchParams.set("url", url);
    window.open(intent, "_blank", "noopener,noreferrer");
  };
  const share = async () => {
    const url = shareUrl();
    history.replaceState(null, "", url);
    try {
      await navigator.clipboard.writeText(url);
      setMsg(tx("copied"));
    } catch {
      setMsg(tx("copyFail"));
    }
  };
  // Prints the page on A4 in the light theme; the browser's print dialog saves it as PDF.
  const printPdf = () => {
    const root = document.documentElement;
    const prev = root.getAttribute("data-theme");
    root.setAttribute("data-theme", "light");
    const restore = () => {
      if (prev == null) root.removeAttribute("data-theme");
      else root.setAttribute("data-theme", prev);
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
  };
  const clearAll = () => {
    setSt({ ...st, items: [] });
    setDraft({});
    history.replaceState(null, "", location.pathname);
    setMsg(tx("cleared"));
  };

  const lowCount = c.months.filter((v) => v < st.target).length;
  const monthTable = (
            <table className="num mt-1 w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="py-1.5 font-medium">{tx("month")}</th>
                  <th className="py-1.5 text-right font-medium">{tx("divKey")}</th>
                  <th className="py-1.5 pl-3 font-medium">{tx("from")}</th>
                </tr>
              </thead>
              <tbody>
                {c.months.map((v, m) => (
                  <tr key={m} className="border-t border-line">
                    <th scope="row" className={`py-1.5 text-left font-normal ${v < st.target ? "text-down" : ""}`}>{MONTHS_LONG[lang][m]}</th>
                    <td className="py-1.5 text-right">{rp(v)}</td>
                    <td className="py-1.5 pl-3 text-muted">{c.rows.filter((r) => r.perMonth[m] > 0).map((r) => r.it.code).join(", ") || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
  );
  const used = c.rows.filter((r) => r.modal > 0);
  const notAdded = candidates.filter((s) => !inBasket.has(s.code));

  return (
    <div className="space-y-4 pt-2">
      <div className="px-1">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">{tx("title")}</h1>
          <p className="no-print max-w-2xl text-sm text-muted">{tx("intro")}</p>
          <p className="print-only text-sm">
            {tx("printSource")} · {tx("target")}: {rp(st.target)} · {tx("printed")}{" "}
            {new Date().toLocaleDateString(lang === "id" ? "id-ID" : "en-GB", { dateStyle: "long" })}
          </p>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 print:grid-cols-4" aria-label={tx("title")}>
        <Stat label={tx("capital")} value={rp(c.modal)} />
        <Stat label={tx("year")} value={rp(c.year)} accent />
        <Stat label={tx("avg")} value={rp(c.year / 12)} />
        <Stat label={tx("low")} value={`${lowCount} ${tx("of12")}`} warn={lowCount > 0} />
      </section>

      {st.items.length > 0 && (
        <section className="glass rounded-[22px] p-4 sm:p-5" aria-labelledby="h-cal">
          <h2 id="h-cal" className="text-lg font-semibold">{tx("calendar")}</h2>
          <p className="mb-3 text-xs text-muted">{tx("calendarHint")}</p>
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-4">
            {c.months.map((total, m) => {
              const payers = c.rows.filter((r) => r.perMonth[m] > 0);
              const low = total < st.target;
              return (
                <motion.li
                  key={m}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0, transition: { ...SPRING_SOFT, delay: staggerDelay(m) } }}
                  className={`avoid-break flex min-h-28 flex-col rounded-[14px] border p-3 ${payers.length ? "border-line bg-[var(--glass)]" : "border-dashed border-line"}`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold">{MONTHS_LONG[lang][m]}</h3>
                    {low && payers.length > 0 && <span className="text-[10px] text-warn">{tx("underTarget")}</span>}
                  </div>
                  <Rolling value={rp(total)} className={`mt-0.5 block text-base font-bold ${!payers.length ? "text-faint" : low ? "text-warn" : "text-accent"}`} />
                  {payers.length === 0 ? (
                    <p className="mt-auto text-[11px] text-faint">{tx("noPay")}</p>
                  ) : (
                    <ul className="mt-2 space-y-1 text-xs">
                      <AnimatePresence initial={false}>
                        {payers.map((r) => (
                          <motion.li
                            key={r.it.code}
                            layout="position"
                            initial={{ opacity: 0, x: -6 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, transition: EXIT }}
                            className="flex items-center gap-1.5"
                          >
                            <span className="size-2 shrink-0 rounded-full" style={{ background: color(r.i) }} aria-hidden="true" />
                            <span className="font-semibold">{r.it.code}</span>
                            <span className="num ml-auto text-muted">{rp(r.perMonth[m])}</span>
                          </motion.li>
                        ))}
                      </AnimatePresence>
                    </ul>
                  )}
                </motion.li>
              );
            })}
          </ol>
        </section>
      )}

      <section className="no-print glass rounded-[22px] p-4 sm:p-5" aria-labelledby="h-pick">
        <h2 id="h-pick" className="mb-3 text-lg font-semibold">{tx("pick")}</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <label className="grid gap-1 text-xs text-muted">
              {tx("fromScreen")}
              <select className="field text-sm text-text" value={screenId} onChange={(e) => setScreenId(e.target.value)}>
                <option value="watchlist">{tx("watchlist")}</option>
                {screens.map((s) => (
                  <option key={s.id} value={s.id}>{label(s)}</option>
                ))}
              </select>
            </label>
            {scan.running ? (
              <ScanProgress />
            ) : snapList.length === 0 && screenId !== "watchlist" ? (
              <div className="space-y-2">
                <p className="text-sm text-muted">{tx("noScan")}</p>
                <button type="button" className="btn btn-primary" onClick={() => startScan()}>
                  <IconPlay size={14} />
                  {TXT_SCAN[lang]}
                </button>
              </div>
            ) : null}
            {!scan.running && snapList.length > 0 && screenId !== "watchlist" && (
              <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span className="num">
                  {tx("scannedOf")} {snapList.length}/{universe.length} {tx("stocksN")}
                </span>
                <button type="button" className="btn btn-ghost min-h-9 px-3 text-xs" onClick={() => startScan()}>
                  <IconPlay size={12} />
                  {snapList.length < universe.length ? TXT_SCAN[lang] : TXT_RESCAN[lang]}
                </button>
              </p>
            )}
            {scan.running || (snapList.length === 0 && screenId !== "watchlist") ? null : candidates.length === 0 ? (
              <p className="text-sm text-muted">{tx("noMatch")}</p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 text-sm text-muted">
                  <span className="num">{candidates.length} {tx("matches")}</span>
                  <button type="button" className="btn btn-ghost min-h-10 px-4 text-sm" disabled={!notAdded.length} onClick={() => add(notAdded.map((s) => s.code))}>
                    <IconPlus size={14} />
                    {tx("addAll")} ({notAdded.length})
                  </button>
                </div>
                <ul className="max-h-64 divide-y divide-line overflow-y-auto rounded-[14px] border border-line">
                  {candidates.map((s, i) => (
                    <motion.li key={s.code} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { ...SPRING_SOFT, delay: staggerDelay(i) } }} className="flex items-center gap-2 px-3 py-1.5 text-sm">
                      <span className="min-w-0 flex-1">
                        <span className="font-bold">{s.code}</span>{" "}
                        <span className="text-muted">{tickerMap.get(s.code)?.name}</span>
                      </span>
                      <span className="num text-xs text-muted">{s.v.divYield != null ? `${s.v.divYield.toFixed(1)} %` : "-"}</span>
                      <AddButton done={inBasket.has(s.code)} onClick={() => add([s.code])} code={s.code} addedLabel={tx("added")} />
                    </motion.li>
                  ))}
                </ul>
              </>
            )}
          </div>
          <div className="min-w-0 space-y-2">
            <label className="grid gap-1 text-xs text-muted">
              {tx("search")}
              <input className="field text-sm text-text" type="search" value={query} placeholder={tx("searchPh")} onChange={(e) => setQuery(e.target.value)} />
            </label>
            {query.trim().length >= 2 && found.length === 0 && <p className="text-sm text-muted">{tx("noFound")}</p>}
            {found.length > 0 && (
              <ul className="divide-y divide-line rounded-[14px] border border-line">
                {found.map((t, i) => (
                  <motion.li key={t.code} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { ...SPRING_SOFT, delay: staggerDelay(i) } }} className="flex items-center gap-2 px-3 py-1.5 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="font-bold">{t.code}</span> <span className="text-muted">{t.name}</span>
                    </span>
                    <AddButton done={inBasket.has(t.code)} onClick={() => add([t.code])} code={t.code} addedLabel={tx("added")} />
                  </motion.li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section className="glass rounded-[22px] p-4 sm:p-5" aria-labelledby="h-basket">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <h2 id="h-basket" className="text-lg font-semibold">{tx("basket")}</h2>
          <label className="no-print grid gap-1 text-xs text-muted">
            {tx("target")}
            <span className="flex items-center gap-2 text-sm text-text">
              Rp
              <input
                className="field num w-40 print:w-auto"
                type="number"
                inputMode="numeric"
                min={0}
                step={100000}
                value={st.target}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (v >= 0 && Number.isFinite(v)) setSt({ ...st, target: Math.round(v) });
                }}
              />
            </span>
          </label>
        </div>

        {st.items.length === 0 ? (
          <p className="rounded-[14px] border border-dashed border-line p-6 text-center text-sm text-muted">{tx("emptyBasket")}</p>
        ) : (
          <ul className="space-y-3">
            <AnimatePresence initial={false} mode="popLayout">
            {c.rows.map((r) => {
              const it = r.it;
              const est = estimate(it.code);
              const lotRaw = draft[it.code] ?? String(it.lots);
              const lotBad = !(lotRaw.trim() === "" || /^\d{1,7}$/.test(lotRaw.trim()));
              const auto = it.auto !== false && it.pays.length > 0;
              const yearDps = it.dpsYear ?? (it.pays.length ? round1(yearOf(it)) : est);
              const open = editing === it.code;
              return (
                <motion.li
                  key={it.code}
                  layout="position"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0, transition: SPRING_SOFT }}
                  exit={{ opacity: 0, x: -28, transition: EXIT }}
                  transition={SPRING}
                  className="avoid-break rounded-[18px] border border-line bg-[var(--glass)] p-3 sm:p-4"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-[7px] size-2.5 shrink-0 rounded-full" style={{ background: color(r.i) }} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-bold tracking-tight">{it.code}</span>
                        <span className="num text-xs text-muted">{r.price == null ? tx("noPrice") : rp(r.price)}</span>
                      </p>
                      <p className="truncate text-xs text-muted">{tickerMap.get(it.code)?.name}</p>
                    </div>
                    <button
                      type="button"
                      className="no-print -mt-1.5 -mr-1.5 grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-[var(--glass-hover)] hover:text-down"
                      aria-label={`${tx("remove")} ${it.code}`}
                      onClick={() => remove(it.code)}
                    >
                      <IconTrash size={16} />
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <label className={`rounded-[12px] bg-[var(--glass)] px-3 py-2 text-[11px] text-muted focus-within:ring-2 focus-within:ring-accent ${lotBad ? "ring-2 ring-down" : ""}`}>
                      {tx("lot")}
                      <input
                        className="num block w-full bg-transparent text-sm font-semibold text-text outline-none sm:text-base"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step={1}
                        aria-invalid={lotBad || undefined}
                        value={lotRaw}
                        onChange={(e) => setLot(it.code, e.target.value)}
                      />
                    </label>
                    <div className="min-w-0 rounded-[12px] bg-[var(--glass)] px-3 py-2 text-[11px] text-muted">
                      {tx("capital")}
                      <Rolling value={rp(r.modal)} className="block truncate text-sm font-semibold text-text sm:text-base" />
                    </div>
                    <div className="col-span-2 min-w-0 rounded-[12px] bg-[var(--glass)] px-3 py-2 text-[11px] text-muted sm:col-span-1">
                      {tx("year")}
                      <Rolling value={rp(r.year)} className="block truncate text-sm font-semibold text-accent sm:text-base" />
                    </div>
                  </div>
                  {lotBad && <p className="mt-1 text-xs text-down">{tx("badLot")}</p>}

                  <fieldset className="mt-3 min-w-0">
                    <legend className="mb-1.5 text-[11px] text-muted">
                      {tx("months")}
                      {auto && <span className="text-faint"> · {tx("autoShort")}</span>}
                    </legend>
                    <div className="grid grid-cols-6 gap-1 sm:grid-cols-12">
                      {MONTHS[lang].map((name, m) => {
                        const p = it.pays.find((x) => x.m === m);
                        return (
                          <motion.button
                            key={m}
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            aria-pressed={!!p}
                            aria-label={p ? `${MONTHS_LONG[lang][m]}: Rp ${fmtDps(p.dps)}` : MONTHS_LONG[lang][m]}
                            onClick={() => toggleMonth(it.code, m)}
                            className={`relative isolate flex min-h-11 flex-col items-center justify-center rounded-[10px] border text-[11px] leading-tight transition-colors ${p ? "border-accent/50 font-semibold text-text" : "border-line text-muted hover:text-text"}`}
                          >
                            <AnimatePresence>
                              {p && (
                                <motion.span
                                  key="on"
                                  aria-hidden="true"
                                  className="absolute inset-0 -z-10 rounded-[inherit] bg-accent/15"
                                  initial={{ opacity: 0, scale: 0.6 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.8, transition: EXIT }}
                                />
                              )}
                            </AnimatePresence>
                            {name}
                            {p && <span className="num text-[10px] font-normal text-accent">{fmtDps(p.dps)}</span>}
                          </motion.button>
                        );
                      })}
                    </div>
                    {it.pays.length === 0 && <p className="mt-1.5 text-xs text-warn">{tx("noMonths")}</p>}
                  </fieldset>

                  <HistoryLine ev={divs[it.code]} lang={lang} tx={tx} auto={auto} onFill={() => fillHistory(it.code)} />

                  <button
                    type="button"
                    className="no-print mt-1 flex min-h-11 items-center gap-2 text-xs font-semibold text-accent"
                    aria-expanded={open}
                    onClick={() => setEditing(open ? null : it.code)}
                  >
                    <motion.span className="inline-block" animate={{ rotate: open ? 90 : 0 }} aria-hidden="true">›</motion.span>
                    {tx("editValues")}
                    <span className="num font-normal text-muted">
                      · Rp {yearDps == null ? "-" : fmtDps(yearDps)} {tx("perShareYr")}
                    </span>
                  </button>
                  <Collapse open={open} className="no-print">
                    <div className="grid gap-3 pt-1 pb-1 sm:grid-cols-[200px_minmax(0,1fr)]">
                      <label className="grid gap-1 self-start text-xs text-muted">
                        {tx("dpsYear")}
                        <input
                          className="field num text-sm text-text"
                          type="number"
                          min={0}
                          step={0.1}
                          value={yearDps ?? ""}
                          placeholder={est == null ? "0" : String(est)}
                          onChange={(e) => setYear(it.code, e.target.value)}
                        />
                        <span className="text-[11px]">{est == null ? tx("noYield") : `${tx("estimate")}: Rp ${est.toLocaleString("id-ID")}`}</span>
                      </label>
                      {it.pays.length > 0 && (
                        <div className="min-w-0">
                          <p className="mb-1 text-xs text-muted">{tx("perMonthShare")}</p>
                          <div className="flex flex-wrap gap-2">
                            {it.pays.map((p) => (
                              <label key={p.m} className="flex items-center gap-1.5 text-xs text-muted">
                                {MONTHS[lang][p.m]}
                                <input className="field num min-h-11 w-24 text-sm text-text" type="number" min={0} step={0.1} value={p.dps} onChange={(e) => setPay(it.code, p.m, e.target.value)} />
                              </label>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </Collapse>
                </motion.li>
              );
            })}
            </AnimatePresence>
          </ul>
        )}

        <div className="no-print mt-4 grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
          <button type="button" className="btn btn-primary col-span-2" onClick={share} disabled={!st.items.length}>{tx("share")}</button>
          <button type="button" className="btn btn-ghost" onClick={postX} disabled={!st.items.length}>
            <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
              <path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.4 22H3.3l7.3-8.3L.8 2h6.4l4.4 5.9L18.9 2Zm-1.1 18h1.7L6.3 3.9H4.5L17.8 20Z" />
            </svg>
            {tx("postX")}
          </button>
          <button type="button" className="btn btn-ghost whitespace-nowrap" onClick={printPdf} disabled={!st.items.length} title="A4">
            <IconPrint size={16} />
            {tx("pdf")}
          </button>
          <button type="button" className="btn btn-ghost col-span-2" onClick={clearAll} disabled={!st.items.length}>{tx("clear")}</button>
          <span className="col-span-2 text-sm text-muted" role="status" aria-live="polite">{msg}</span>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] print:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <section className="glass rounded-[22px] p-4 sm:p-5" aria-labelledby="h-donut">
          <h2 id="h-donut" className="mb-3 text-lg font-semibold">{tx("share2")}</h2>
          <Donut rows={used.map((r) => ({ t: r.it.code, v: r.modal, color: color(r.i) }))} total={c.modal} label={tx("stocksN")} />
          <ul className="mt-4 grid gap-1.5 text-sm">
            {used.length === 0 && <li className="text-muted">{tx("emptyDonut")}</li>}
            {used.map((r) => (
              <li key={r.it.code} className="num flex items-center gap-2">
                <span className="size-3 shrink-0 rounded-[3px]" style={{ background: color(r.i) }} aria-hidden="true" />
                <span className="font-bold">{r.it.code}</span>
                <span className="ml-auto text-muted">
                  {Math.round((r.modal / c.modal) * 100)} % · {rp(r.modal)}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="glass rounded-[22px] p-4 sm:p-5" aria-labelledby="h-bars">
          <h2 id="h-bars" className="mb-3 text-lg font-semibold">{tx("perMonth")}</h2>
          <Bars months={c.months} target={st.target} labels={MONTHS[lang]} long={MONTHS_LONG[lang]} targetLabel={tx("targetKey")} />
          <p className="mt-2 flex items-center gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-[3px] bg-accent" aria-hidden="true" />
              {tx("divKey")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-5 border-t-2 border-dashed border-text" aria-hidden="true" />
              {tx("targetKey")}
            </span>
          </p>
          <details className="no-print mt-3">
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-accent">{tx("seeMonths")}</summary>
            {monthTable}
          </details>
        </section>
      </div>

      <section className="space-y-2 px-1 pb-4" aria-labelledby="h-notes">
        <h2 id="h-notes" className="text-lg font-semibold">{tx("notesTitle")}</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
          <li>{tx("n1")}</li>
          <li>{tx("n2")}</li>
          <li>{tx("n3")}</li>
          <li>{tx("n4")}</li>
          <li>
            {tx("n5")}{" "}
            <a className="text-accent underline underline-offset-2" href="https://www.idx.co.id/id/perusahaan-tercatat/keterbukaan-informasi/" target="_blank" rel="noopener noreferrer">
              {tx("idxLink")}
            </a>
          </li>
        </ul>
      </section>
    </div>
  );
}

const TXT_SCAN = { id: "Pindai pasar", en: "Scan market" };
const TXT_RESCAN = { id: "Pindai ulang", en: "Rescan" };

const fmtDps = (v: number) => v.toLocaleString("id-ID", { maximumFractionDigits: 2 });

function HistoryLine({
  ev,
  lang,
  tx,
  auto,
  onFill,
}: {
  ev: DivEvent[] | "error" | undefined;
  lang: "id" | "en";
  tx: (k: keyof typeof TXT) => string;
  auto: boolean;
  onFill: () => void;
}) {
  if (ev === undefined) return <p className="mt-2 text-[11px] text-muted">{tx("historyLoading")}</p>;
  if (ev === "error") return <p className="mt-2 text-[11px] text-down">{tx("historyFail")}</p>;
  const year = lastYear(ev);
  if (year.length === 0) return <p className="mt-2 text-[11px] text-muted">{tx("historyNone")}</p>;
  const date = (s: number) =>
    new Date(s * 1000).toLocaleDateString(lang === "id" ? "id-ID" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
      <span className="font-medium text-text">{tx("historyShort")}:</span>
      {year.map((e) => (
        <span key={e.exDate} className="num whitespace-nowrap">
          {tx("ex")} {date(e.exDate)}, Rp {e.amount.toLocaleString("id-ID", { maximumFractionDigits: 2 })} ({tx("paid")} {MONTHS[lang][payMonth(e.exDate)]})
        </span>
      ))}
      {!auto && (
        <button type="button" className="no-print min-h-9 rounded-full border border-line px-3 font-semibold text-accent hover:bg-[var(--glass-hover)]" onClick={onFill}>
          {tx("useHistory")}
        </button>
      )}
    </p>
  );
}

function AddButton({ done, onClick, code, addedLabel }: { done: boolean; onClick: () => void; code: string; addedLabel: string }) {
  return done ? (
    <span className="text-xs text-muted">{addedLabel}</span>
  ) : (
    <button type="button" className="btn btn-ghost size-10 min-h-10 p-0" aria-label={`+ ${code}`} onClick={onClick}>
      <IconPlus size={15} />
    </button>
  );
}

function Stat({ label, value, accent, warn }: { label: string; value: string; accent?: boolean; warn?: boolean }) {
  return (
    <div className={`glass rounded-[20px] px-4 py-3 ${accent ? "ring-1 ring-accent" : ""}`}>
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-0.5 text-lg font-bold sm:text-xl ${accent ? "text-accent" : warn ? "text-warn" : ""}`}>
        <Rolling value={value} rollIn />
      </p>
    </div>
  );
}

function Donut({ rows, total, label }: { rows: { t: string; v: number; color: string }[]; total: number; label: string }) {
  const printing = usePrinting();
  const R = 80, W = 26, C = 2 * Math.PI * R;
  const lens = rows.map((r) => (r.v / total) * C);
  const offs = lens.map((_, k) => lens.slice(0, k).reduce((a, b) => a + b, 0));
  return (
    <div className="relative mx-auto w-full max-w-[240px]">
      <svg viewBox="0 0 200 200" role="img" aria-label={label}>
        <circle cx={100} cy={100} r={R} fill="none" stroke="var(--glass-strong)" strokeWidth={W} />
        {rows.map((r, k) => {
          const dash = `${Math.max(0, lens[k] - (rows.length > 1 ? 2 : 0))} ${C}`;
          const title = <title>{`${r.t}: ${rp(r.v)} (${Math.round((r.v / total) * 100)} %)`}</title>;
          return printing ? (
            <circle key={r.t} cx={100} cy={100} r={R} fill="none" stroke={r.color} strokeWidth={W} strokeDasharray={dash} strokeDashoffset={-offs[k]} transform="rotate(-90 100 100)">
              {title}
            </circle>
          ) : (
          <motion.circle
            key={r.t}
            cx={100}
            cy={100}
            r={R}
            fill="none"
            stroke={r.color}
            strokeWidth={W}
            initial={{ strokeDasharray: `0 ${C}`, strokeDashoffset: -offs[k] }}
            animate={{ strokeDasharray: dash, strokeDashoffset: -offs[k] }}
            transition={SPRING_SOFT}
            transform="rotate(-90 100 100)"
          >
            {title}
          </motion.circle>
          );
        })}
      </svg>
      <p className="absolute inset-0 grid place-content-center text-center text-sm text-muted" aria-hidden="true">
        <Rolling value={String(rows.length)} className="block text-3xl font-bold text-text" />
        {label}
      </p>
    </div>
  );
}

function Bars({ months, target, labels, long, targetLabel }: { months: number[]; target: number; labels: string[]; long: string[]; targetLabel: string }) {
  const printing = usePrinting();
  const L = 52, B = 270, T = 16, H = B - T, Wd = 640 - L - 8;
  const top = Math.max(target * 1.25, ...months, 1);
  const y = (v: number) => B - (v / top) * H;
  const step = Wd / 12, bw = Math.min(26, step * 0.6);
  return (
    <svg viewBox="0 0 640 300" className="w-full" role="img" aria-label={long.map((m, i) => `${m} ${rp(months[i])}`).join(", ")}>
      {[0, 1, 2, 3, 4].map((k) => {
        const v = (top / 4) * k;
        return (
          <g key={k}>
            <line x1={L} x2={632} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth={1} />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" className="fill-muted text-[12px] max-sm:text-[21px]">{k ? short(v) : "0"}</text>
          </g>
        );
      })}
      {months.map((v, m) => {
        const x = L + step * m + (step - bw) / 2;
        const low = v < target;
        return (
          <g key={m}>
            {printing ? (
              <rect x={x} y={y(v)} width={bw} height={B - y(v)} rx={4} fill={low ? "var(--faint)" : "var(--accent)"} />
            ) : (
            <motion.rect
              x={x}
              width={bw}
              rx={4}
              initial={{ y: B, height: 0 }}
              animate={{ y: y(v), height: B - y(v) }}
              transition={{ ...SPRING_SOFT, delay: m * 0.025 }}
              fill={low ? "var(--faint)" : "var(--accent)"}
            >
              <title>{`${long[m]}: ${rp(v)}`}</title>
            </motion.rect>
            )}
            <text x={x + bw / 2} y={B + 18} textAnchor="middle" className={`text-[12px] max-sm:text-[21px] ${low ? "fill-down font-bold" : "fill-muted"}`}>
              {labels[m]}
            </text>
          </g>
        );
      })}
      {target > 0 && (
        <g>
          <line x1={L} x2={632} y1={y(target)} y2={y(target)} stroke="var(--text)" strokeWidth={1.5} strokeDasharray="6 4" />
          <text x={632} y={y(target) - 6} textAnchor="end" className="fill-muted text-[12px] max-sm:text-[21px]">
            {targetLabel} {short(target)}
          </text>
        </g>
      )}
    </svg>
  );
}
