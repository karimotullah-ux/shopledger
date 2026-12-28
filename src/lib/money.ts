/**
 * Money is integer kobo everywhere in ShopLedger (₦1 = 100 kobo).
 * These helpers are for display and input parsing only; the
 * database computes authoritative sale totals in record_sale().
 */

export function formatNaira(kobo: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
  }).format(kobo / 100);
}

/** Parse a user-entered naira amount (e.g. "1,500.50") into kobo.
 *  Returns null for anything that is not a valid positive amount
 *  with at most 2 decimal places. */
export function parseNairaToKobo(input: string): number | null {
  const cleaned = input.replace(/[₦,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [naira, kobo = ""] = cleaned.split(".");
  const total = Number(naira) * 100 + Number(kobo.padEnd(2, "0"));
  return total > 0 ? total : null;
}
