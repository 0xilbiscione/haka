import { dataSource, mapLimit } from "@/lib/server/data";
import { fetchYahooDividends, type DividendEvent } from "@/lib/server/yahoo";

const MAX_CODES = 60;

/** GET /api/dividends?codes=BBRI,TLKM → cash dividend events (ex-date, Rp per share) of the last two years per code. */
export async function GET(req: Request) {
  const raw = (new URL(req.url).searchParams.get("codes") ?? "").toUpperCase().split(",").filter(Boolean);
  const codes = [...new Set(raw)];
  if (codes.length === 0 || codes.length > MAX_CODES || !codes.every((c) => /^[A-Z]{4}$/.test(c))) {
    return Response.json({ error: `codes: 1-${MAX_CODES} IDX codes, comma separated` }, { status: 400 });
  }
  if (dataSource === "fixture") {
    return Response.json({ source: dataSource, dividends: Object.fromEntries(codes.map((c) => [c, []])), failed: [] });
  }
  const failed: string[] = [];
  const rows = await mapLimit(codes, 8, async (code): Promise<[string, DividendEvent[]] | null> => {
    try {
      return [code, await fetchYahooDividends(code, 86400)];
    } catch {
      failed.push(code);
      return null;
    }
  });
  return Response.json(
    { source: dataSource, dividends: Object.fromEntries(rows.filter((r) => r != null)), failed },
    { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=172800" } },
  );
}
