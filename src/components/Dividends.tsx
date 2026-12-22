"use client";

import { useEffect, useMemo, useState } from "react";
import { useApp } from "./AppProvider";

// Dividend calculator: the visitor enters lots, the page sums the last recorded dividend per lot by payment month.
// Inputs stay in this browser (localStorage, plus the URL hash when the visitor shares a link).

type Pay = { m: number; kind: "Interim" | "Final"; dps: number | null };
type Row = { t: string; name: string; price: number; pays: Pay[] };

// price = close 22 Dec 2026 (used until a scan gives a newer close); dps = Rp per share of the last payment, null = not found.
const DEFAULT_DATA: Row[] = [
  { t: "BBRI", name: "Bank Rakyat Indonesia", price: 2980, pays: [{ m: 0, kind: "Interim", dps: 137 }] },
  { t: "BMRI", name: "Bank Mandiri", price: 3950, pays: [{ m: 0, kind: "Interim", dps: 100 }] },
  { t: "ADRO", name: "Alamtri Resources Indonesia", price: 2370, pays: [{ m: 0, kind: "Interim", dps: null }] },
  { t: "BBCA", name: "Bank Central Asia", price: 5950, pays: [{ m: 3, kind: "Final", dps: 250 }, { m: 11, kind: "Interim", dps: null }] },
  { t: "ITMG", name: "Indo Tambangraya Megah", price: 24925, pays: [{ m: 4, kind: "Final", dps: 2245 }, { m: 10, kind: "Interim", dps: 738 }] },
  { t: "ASII", name: "Astra International", price: 5575, pays: [{ m: 5, kind: "Final", dps: 209 }, { m: 9, kind: "Interim", dps: 98 }] },
  { t: "HMSP", name: "HM Sampoerna", price: 680, pays: [{ m: 5, kind: "Final", dps: 56 }] },
  { t: "TLKM", name: "Telkom Indonesia", price: 2170, pays: [{ m: 6, kind: "Final", dps: 223 }] },
  { t: "UNVR", name: "Unilever Indonesia", price: 1405, pays: [{ m: 6, kind: "Final", dps: 47 }, { m: 11, kind: "Interim", dps: 87 }] },
];
const COLORS = ["#257de0", "#f47230", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#6a4ce2", "#ec4647", "#878787"];
const KEY = "haka:dividends";

const TXT = {
  title: { id: "Kalkulator dividen", en: "Dividend calculator" },
  intro: {
    id: "Isi jumlah lot. Halaman ini menghitung modal, dividen per bulan, dan bulan yang masih di bawah target Anda. Angkanya dari pembayaran terakhir, bukan janji pembayaran berikutnya.",
    en: "Enter your lots. This page works out the capital, the dividend per month, and the months still under your target. Figures come from the last payment, not a promise of the next one.",
  },
  capital: { id: "Modal", en: "Capital" },
  year: { id: "Dividen setahun", en: "Dividends a year" },
  avg: { id: "Rata-rata per bulan", en: "Average a month" },
  low: { id: "Bulan di bawah target", en: "Months under target" },
  of12: { id: "dari 12", en: "of 12" },
  lots: { id: "Lot per saham", en: "Lots per stock" },
  target: { id: "Target per bulan", en: "Target a month" },
  stock: { id: "Saham", en: "Stock" },
  price: { id: "Harga", en: "Price" },
  months: { id: "Bulan bayar", en: "Paid in" },
  lot: { id: "Lot", en: "Lots" },
  badLot: { id: "Isi bilangan bulat 0 atau lebih.", en: "Enter a whole number, 0 or more." },
  share: { id: "Salin tautan isian ini", en: "Copy a link to these lots" },
  copied: { id: "Tautan disalin. Harga dan data yang Anda ubah tidak ikut.", en: "Link copied. Edited prices and dividends are not included." },
  copyFail: { id: "Tidak bisa menyalin otomatis. Salin alamat di bilah peramban.", en: "Couldn't copy. Copy the address from the browser bar." },
  clear: { id: "Kosongkan lot", en: "Clear lots" },
  cleared: { id: "Semua lot dikosongkan.", en: "All lots cleared." },
  share2: { id: "Porsi modal", en: "Share of capital" },
  stocksN: { id: "saham", en: "stocks" },
  emptyDonut: { id: "Isi lot di tabel untuk melihat porsi modal.", en: "Enter lots in the table to see the split." },
  perMonth: { id: "Dividen per bulan", en: "Dividends per month" },
  divKey: { id: "Dividen", en: "Dividends" },
  targetKey: { id: "Target", en: "Target" },
  seeMonths: { id: "Lihat angka per bulan", en: "Show the figures per month" },
  month: { id: "Bulan", en: "Month" },
  from: { id: "Dari", en: "From" },
  data: { id: "Data dividen", en: "Dividend data" },
  dataNote: {
    id: "Dividen per lembar dari pembayaran terakhir yang tercatat. Ubah kalau ada pengumuman baru. Kotak kosong berarti nilainya belum ditemukan, dan dihitung 0.",
    en: "Dividend per share from the last recorded payment. Change it when a new one is announced. An empty box means no figure was found yet; it counts as 0.",
  },
  kind: { id: "Jenis", en: "Type" },
  perShare: { id: "Rp per lembar", en: "Rp per share" },
  perLot: { id: "Rp per lot", en: "Rp per lot" },
  notFound: { id: "belum ada", en: "not found" },
  restore: { id: "Kembalikan data awal", en: "Restore the original data" },
  restored: { id: "Data awal dikembalikan.", en: "Original data restored." },
  livePrice: { id: "harga pindai terakhir", en: "last scan price" },
  notesTitle: { id: "Sebelum memakai angka ini", en: "Before you use these figures" },
  n1: { id: "Ini kalkulator, bukan rekomendasi membeli atau menjual saham. Keputusan dan risikonya ada pada Anda.", en: "This is a calculator, not a recommendation to buy or sell. The decision and the risk are yours." },
  n2: {
    id: "Harga awal adalah penutupan 22 Desember 2026 (Yahoo Finance, tertunda dan tidak resmi). Setelah Anda memindai pasar, halaman ini memakai harga pindai terakhir.",
    en: "Starting prices are the 22 December 2026 close (Yahoo Finance, delayed and unofficial). After you scan the market, this page uses the last scan price.",
  },
  n3: {
    id: "Bulan bayar mengikuti pola 2025 sampai 2026. Dividen final dibayar setelah RUPS, jadi bulannya bisa bergeser, dan dividen interim tidak selalu ada.",
    en: "Payment months follow the 2025 to 2026 pattern. Final dividends are paid after the AGM, so the month can move, and interim dividends are not guaranteed.",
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
const clone = (r: Row[]): Row[] => JSON.parse(JSON.stringify(r));

type State = { lots: Record<string, number>; target: number; data: Row[] };

function initial(): State {
  let s: State = { lots: {}, target: 1_000_000, data: clone(DEFAULT_DATA) };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null") as State | null;
    if (saved && Array.isArray(saved.data) && saved.data.length === DEFAULT_DATA.length) s = saved;
  } catch {
    /* storage blocked or corrupt: start from the defaults */
  }
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.has("lot")) {
    s = { ...s, lots: {} };
    for (const part of (h.get("lot") || "").split("-")) {
      const [t, n] = part.split(".");
      if (DEFAULT_DATA.some((d) => d.t === t) && /^\d{1,7}$/.test(n || "")) s.lots[t] = +n;
    }
  }
  if (/^\d{1,12}$/.test(h.get("target") || "")) s.target = +(h.get("target") as string);
  return s;
}

export function Dividends() {
  const { lang, snapshots } = useApp();
  const tx = (k: keyof typeof TXT) => TXT[k][lang];
  const [st, setSt] = useState<State | null>(null);
  const [bad, setBad] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage and the URL hash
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

  // A scan close beats the stored 22 Dec price, unless the visitor typed their own price.
  const priceOf = (r: Row, i: number) => {
    const edited = st && st.data[i].price !== DEFAULT_DATA[i].price;
    const live = snapshots[r.t]?.v.close;
    return !edited && live ? { v: live, live: true } : { v: r.price, live: false };
  };

  const c = useMemo(() => {
    if (!st) return null;
    const rows = st.data.map((d, i) => {
      const lots = st.lots[d.t] || 0;
      const price = priceOf(d, i);
      const perMonth = Array.from({ length: 12 }, (_, m) => d.pays.filter((p) => p.m === m).reduce((a, p) => a + (p.dps || 0) * 100 * lots, 0));
      return { d, i, lots, price, modal: lots * 100 * price.v, perMonth, year: perMonth.reduce((a, b) => a + b, 0) };
    });
    const months = Array.from({ length: 12 }, (_, m) => rows.reduce((a, r) => a + r.perMonth[m], 0));
    return { rows, months, modal: rows.reduce((a, r) => a + r.modal, 0), year: months.reduce((a, b) => a + b, 0) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st, snapshots]);

  if (!st || !c) {
    return (
      <div className="glass rounded-[22px] p-6 text-sm text-muted" role="status">
        {lang === "id" ? "Memuat kalkulator…" : "Loading the calculator…"}
      </div>
    );
  }

  const setLot = (t: string, raw: string) => {
    setDraft((d) => ({ ...d, [t]: raw }));
    const ok = raw.trim() === "" || /^\d{1,7}$/.test(raw.trim());
    setBad((b) => ({ ...b, [t]: !ok }));
    if (ok) setSt({ ...st, lots: { ...st.lots, [t]: raw.trim() === "" ? 0 : +raw } });
  };
  const setData = (i: number, j: number | null, raw: string) => {
    const v = raw.trim() === "" ? null : Number(raw);
    if (v != null && !(v >= 0)) return;
    const data = clone(st.data);
    if (j == null) {
      if (v) data[i].price = v;
    } else data[i].pays[j].dps = v;
    setSt({ ...st, data });
  };
  const share = async () => {
    const lot = st.data.filter((d) => st.lots[d.t] > 0).map((d) => d.t + "." + st.lots[d.t]).join("-");
    const url = location.origin + location.pathname + "#" + new URLSearchParams({ lot, target: String(st.target) });
    history.replaceState(null, "", url);
    try {
      await navigator.clipboard.writeText(url);
      setMsg(tx("copied"));
    } catch {
      setMsg(tx("copyFail"));
    }
  };
  const clearLots = () => {
    setSt({ ...st, lots: {} });
    setDraft({});
    setBad({});
    history.replaceState(null, "", location.pathname);
    setMsg(tx("cleared"));
  };
  const restore = () => {
    setSt({ ...st, data: clone(DEFAULT_DATA) });
    setMsg(tx("restored"));
  };

  const lowCount = c.months.filter((v) => v < st.target).length;
  const used = c.rows.filter((r) => r.modal > 0);

  return (
    <div className="space-y-4 pt-2">
      <div className="space-y-2 px-1">
        <h1 className="text-2xl font-bold tracking-tight">{tx("title")}</h1>
        <p className="max-w-2xl text-sm text-muted">{tx("intro")}</p>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label={tx("title")}>
        <Stat label={tx("capital")} value={rp(c.modal)} />
        <Stat label={tx("year")} value={rp(c.year)} accent />
        <Stat label={tx("avg")} value={rp(c.year / 12)} />
        <Stat label={tx("low")} value={`${lowCount} ${tx("of12")}`} warn={lowCount > 0} />
      </section>

      <section className="glass rounded-[22px] p-4 sm:p-5" aria-labelledby="h-lots">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <h2 id="h-lots" className="text-lg font-semibold">{tx("lots")}</h2>
          <label className="grid gap-1 text-xs text-muted">
            {tx("target")}
            <span className="flex items-center gap-2 text-sm text-text">
              Rp
              <input
                className="field num w-40"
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
        <div className="-mx-1 overflow-x-auto">
          <table className="num w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="px-1 py-2 font-medium">{tx("stock")}</th>
                <th className="px-1 py-2 text-right font-medium">{tx("price")}</th>
                <th className="px-1 py-2 font-medium">{tx("months")}</th>
                <th className="px-1 py-2 font-medium">{tx("lot")}</th>
                <th className="px-1 py-2 text-right font-medium">{tx("capital")}</th>
                <th className="px-1 py-2 text-right font-medium">{tx("year")}</th>
              </tr>
            </thead>
            <tbody>
              {c.rows.map((r) => (
                <tr key={r.d.t} className="border-t border-line">
                  <th scope="row" className="px-1 py-2 text-left font-normal">
                    <span className="flex items-center gap-2">
                      <span className="size-3 shrink-0 rounded-[3px]" style={{ background: COLORS[r.i] }} aria-hidden="true" />
                      <span>
                        <span className="block font-bold">{r.d.t}</span>
                        <span className="block text-xs text-muted">{r.d.name}</span>
                      </span>
                    </span>
                  </th>
                  <td className="px-1 py-2 text-right">
                    {rp(r.price.v)}
                    {r.price.live && <span className="block text-[11px] text-muted">{tx("livePrice")}</span>}
                  </td>
                  <td className="px-1 py-2">{r.d.pays.map((p) => MONTHS[lang][p.m]).join(", ")}</td>
                  <td className="px-1 py-2">
                    <input
                      className="field num w-24"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      aria-label={`${tx("lot")} ${r.d.t}`}
                      aria-invalid={bad[r.d.t] || undefined}
                      value={draft[r.d.t] ?? String(st.lots[r.d.t] || 0)}
                      onChange={(e) => setLot(r.d.t, e.target.value)}
                    />
                    {bad[r.d.t] && <span className="mt-1 block text-xs text-down">{tx("badLot")}</span>}
                  </td>
                  <td className="px-1 py-2 text-right">{rp(r.modal)}</td>
                  <td className="px-1 py-2 text-right">{rp(r.year)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-primary" onClick={share}>{tx("share")}</button>
          <button type="button" className="btn btn-ghost" onClick={clearLots}>{tx("clear")}</button>
          <span className="text-sm text-muted" role="status" aria-live="polite">{msg}</span>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <section className="glass rounded-[22px] p-4 sm:p-5" aria-labelledby="h-donut">
          <h2 id="h-donut" className="mb-3 text-lg font-semibold">{tx("share2")}</h2>
          <Donut rows={used.map((r) => ({ t: r.d.t, v: r.modal, color: COLORS[r.i] }))} total={c.modal} label={tx("stocksN")} />
          <ul className="mt-4 grid gap-1.5 text-sm">
            {used.length === 0 && <li className="text-muted">{tx("emptyDonut")}</li>}
            {used.map((r) => (
              <li key={r.d.t} className="num flex items-center gap-2">
                <span className="size-3 shrink-0 rounded-[3px]" style={{ background: COLORS[r.i] }} aria-hidden="true" />
                <span className="font-bold">{r.d.t}</span>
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
          <details className="mt-3">
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-accent">{tx("seeMonths")}</summary>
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
                    <td className="py-1.5 pl-3 text-muted">{c.rows.filter((r) => r.perMonth[m] > 0).map((r) => r.d.t).join(", ") || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>
      </div>

      <section className="glass rounded-[22px] p-4 sm:p-5" aria-labelledby="h-data">
        <h2 id="h-data" className="text-lg font-semibold">{tx("data")}</h2>
        <p className="mt-1 mb-3 text-sm text-muted">{tx("dataNote")}</p>
        <div className="-mx-1 overflow-x-auto">
          <table className="num w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="px-1 py-2 font-medium">{tx("stock")}</th>
                <th className="px-1 py-2 font-medium">{tx("month")}</th>
                <th className="px-1 py-2 font-medium">{tx("kind")}</th>
                <th className="px-1 py-2 font-medium">{tx("perShare")}</th>
                <th className="px-1 py-2 text-right font-medium">{tx("perLot")}</th>
              </tr>
            </thead>
            <tbody>
              {st.data.map((d, i) =>
                d.pays.map((p, j) => (
                  <tr key={d.t + j} className="border-t border-line">
                    <th scope="row" className="px-1 py-2 text-left font-normal">
                      {j === 0 ? (
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-bold">{d.t}</span>
                          <label className="flex items-center gap-1.5 text-xs text-muted">
                            {tx("price")}
                            <input className="field num w-24" type="number" min={1} step={1} value={d.price} onChange={(e) => setData(i, null, e.target.value)} />
                          </label>
                        </span>
                      ) : (
                        <span className="sr-only">{d.t}</span>
                      )}
                    </th>
                    <td className="px-1 py-2">{MONTHS_LONG[lang][p.m]}</td>
                    <td className="px-1 py-2">{p.kind}</td>
                    <td className="px-1 py-2">
                      <input
                        className="field num w-28"
                        type="number"
                        min={0}
                        step={0.1}
                        placeholder={tx("notFound")}
                        aria-label={`${tx("perShare")} ${d.t} ${MONTHS_LONG[lang][p.m]}`}
                        value={p.dps ?? ""}
                        onChange={(e) => setData(i, j, e.target.value)}
                      />
                    </td>
                    <td className="px-1 py-2 text-right">{rp((p.dps || 0) * 100)}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
        <button type="button" className="btn btn-ghost mt-4" onClick={restore}>{tx("restore")}</button>
      </section>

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

function Stat({ label, value, accent, warn }: { label: string; value: string; accent?: boolean; warn?: boolean }) {
  return (
    <div className={`glass rounded-[20px] px-4 py-3 ${accent ? "ring-1 ring-accent" : ""}`}>
      <p className="text-xs text-muted">{label}</p>
      <p className={`num mt-0.5 text-lg font-bold sm:text-xl ${accent ? "text-accent" : warn ? "text-warn" : ""}`}>{value}</p>
    </div>
  );
}

function Donut({ rows, total, label }: { rows: { t: string; v: number; color: string }[]; total: number; label: string }) {
  const R = 80, W = 26, C = 2 * Math.PI * R;
  const lens = rows.map((r) => (r.v / total) * C);
  const offs = lens.map((_, k) => lens.slice(0, k).reduce((a, b) => a + b, 0));
  return (
    <div className="relative mx-auto w-full max-w-[240px]">
      <svg viewBox="0 0 200 200" role="img" aria-label={label}>
        <circle cx={100} cy={100} r={R} fill="none" stroke="var(--glass-strong)" strokeWidth={W} />
        {rows.map((r, k) => (
            <circle
              key={r.t}
              cx={100}
              cy={100}
              r={R}
              fill="none"
              stroke={r.color}
              strokeWidth={W}
              strokeDasharray={`${Math.max(0, lens[k] - (rows.length > 1 ? 2 : 0))} ${C}`}
              strokeDashoffset={-offs[k]}
              transform="rotate(-90 100 100)"
            >
              <title>{`${r.t}: ${rp(r.v)} (${Math.round((r.v / total) * 100)} %)`}</title>
            </circle>
        ))}
      </svg>
      <p className="absolute inset-0 grid place-content-center text-center text-sm text-muted" aria-hidden="true">
        <span className="num block text-3xl font-bold text-text">{rows.length}</span>
        {label}
      </p>
    </div>
  );
}

function Bars({ months, target, labels, long, targetLabel }: { months: number[]; target: number; labels: string[]; long: string[]; targetLabel: string }) {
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
            {v > 0 && (
              <rect x={x} y={y(v)} width={bw} height={B - y(v)} rx={4} fill={low ? "var(--faint)" : "var(--accent)"}>
                <title>{`${long[m]}: ${rp(v)}`}</title>
              </rect>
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
