import { basketMonths, decodeBasket } from "@/lib/basket";
import { renderBasketImage, renderSiteImage } from "@/lib/og";

// Preview image for a shared dividend basket (/dividen?p=...), used by X and chat link cards.
export async function GET(req: Request) {
  const s = decodeBasket(new URL(req.url).searchParams.get("p"));
  if (!s || !s.items.length) return renderSiteImage();
  const res = await renderBasketImage(s, basketMonths(s));
  res.headers.set("Cache-Control", "public, max-age=86400, s-maxage=31536000, immutable");
  return res;
}
