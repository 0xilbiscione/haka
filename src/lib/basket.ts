// Dividend basket state shared by the calculator (client) and its share preview (server).
// A basket travels in the URL as base64url JSON in the `p` query parameter (older links used `#p=`).

export type Pay = { m: number; dps: number };
export type Item = { code: string; lots: number; pays: Pay[]; dpsYear: number | null; auto?: boolean };
export type State = { items: Item[]; target: number };

const CODE = /^[A-Z0-9]{2,6}$/;

export function validBasket(x: unknown): x is State {
  if (!x || typeof x !== "object") return false;
  const s = x as State;
  return (
    Array.isArray(s.items) &&
    typeof s.target === "number" &&
    s.items.every(
      (i) =>
        i && CODE.test(i.code) && Number.isInteger(i.lots) && i.lots >= 0 && Array.isArray(i.pays) &&
        i.pays.every((p) => Number.isInteger(p.m) && p.m >= 0 && p.m < 12 && typeof p.dps === "number" && p.dps >= 0) &&
        (i.dpsYear === null || (typeof i.dpsYear === "number" && i.dpsYear >= 0)) &&
        (i.auto === undefined || typeof i.auto === "boolean"),
    )
  );
}

export function encodeBasket(s: State) {
  return btoa(unescape(encodeURIComponent(JSON.stringify(s)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeBasket(h: string | null | undefined): State | null {
  if (!h || h.length > 8000) return null;
  try {
    const x = JSON.parse(decodeURIComponent(escape(atob(h.replace(/-/g, "+").replace(/_/g, "/")))));
    return validBasket(x) ? x : null;
  } catch {
    return null;
  }
}

/** Rupiah received in each month (lots x 100 shares x Rp per share), from the entered payment months only. */
export function basketMonths(s: State) {
  const months = Array<number>(12).fill(0);
  for (const it of s.items) for (const p of it.pays) months[p.m] += it.lots * 100 * p.dps;
  return months;
}
