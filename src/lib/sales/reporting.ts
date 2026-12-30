// Africa/Lagos reporting boundaries. Lagos is UTC+1 year-round
// (no daylight saving), so day/week/month boundaries are exact
// offsets. All figures exclude voided sales and are labelled
// sales revenue, never profit.

export type SaleRecord = {
  id: string;
  productName: string;
  unit: string;
  unitPriceKobo: number;
  quantity: number;
  totalKobo: number;
  soldAt: string;
  voidedAt: string | null;
  voidReason: string | null;
};

const LAGOS_OFFSET_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Lagos calendar parts for an instant. */
export function lagosParts(date: Date): {
  year: number;
  month: number; // 1-12
  day: number;
  weekday: number; // 0=Sunday
} {
  const shifted = new Date(date.getTime() + LAGOS_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
  };
}

/** UTC instant of Lagos midnight starting the given Lagos date. */
function lagosMidnightUtc(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day) - LAGOS_OFFSET_MS);
}

export type Range = { start: Date; end: Date };

export function todayRange(now: Date = new Date()): Range {
  const { year, month, day } = lagosParts(now);
  const start = lagosMidnightUtc(year, month, day);
  return { start, end: new Date(start.getTime() + DAY_MS) };
}

/** Week starts Monday (Lagos). */
export function weekRange(now: Date = new Date()): Range {
  const { weekday } = lagosParts(now);
  const daysSinceMonday = (weekday + 6) % 7;
  const today = todayRange(now).start;
  const start = new Date(today.getTime() - daysSinceMonday * DAY_MS);
  return { start, end: new Date(start.getTime() + 7 * DAY_MS) };
}

export function monthRange(now: Date = new Date()): Range {
  const { year, month } = lagosParts(now);
  const start = lagosMidnightUtc(year, month, 1);
  const end =
    month === 12
      ? lagosMidnightUtc(year + 1, 1, 1)
      : lagosMidnightUtc(year, month + 1, 1);
  return { start, end };
}

export function lagosDayKey(iso: string): string {
  const { year, month, day } = lagosParts(new Date(iso));
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function formatLagosDayLabel(dayKey: string, now: Date = new Date()): string {
  const today = lagosDayKey(now.toISOString());
  const yesterday = lagosDayKey(new Date(now.getTime() - DAY_MS).toISOString());
  if (dayKey === today) return "Today";
  if (dayKey === yesterday) return "Yesterday";
  const [year, month, day] = dayKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Lagos",
  }).format(lagosMidnightUtc(year, month, day).getTime() + 12 * 60 * 60 * 1000);
}

export function formatLagosTime(iso: string): string {
  return new Intl.DateTimeFormat("en-NG", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Africa/Lagos",
  }).format(new Date(iso));
}

export type Summary = { revenueKobo: number; transactions: number };

export function summarize(sales: SaleRecord[], range: Range): Summary {
  let revenueKobo = 0;
  let transactions = 0;
  for (const sale of sales) {
    if (sale.voidedAt) continue;
    const soldAt = new Date(sale.soldAt).getTime();
    if (soldAt >= range.start.getTime() && soldAt < range.end.getTime()) {
      revenueKobo += sale.totalKobo;
      transactions += 1;
    }
  }
  return { revenueKobo, transactions };
}

export function groupByLagosDay(
  sales: SaleRecord[],
): { dayKey: string; sales: SaleRecord[]; summary: Summary }[] {
  const groups = new Map<string, SaleRecord[]>();
  for (const sale of sales) {
    const key = lagosDayKey(sale.soldAt);
    const group = groups.get(key) ?? [];
    group.push(sale);
    groups.set(key, group);
  }
  return [...groups.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([dayKey, daySales]) => ({
      dayKey,
      sales: daySales,
      summary: {
        revenueKobo: daySales
          .filter((sale) => !sale.voidedAt)
          .reduce((sum, sale) => sum + sale.totalKobo, 0),
        transactions: daySales.filter((sale) => !sale.voidedAt).length,
      },
    }));
}

/** Per-day revenue for the last `days` Lagos days, oldest first. */
export function perDayBreakdown(
  sales: SaleRecord[],
  days: number,
  now: Date = new Date(),
): { dayKey: string; summary: Summary }[] {
  const todayStart = todayRange(now).start.getTime();
  const result: { dayKey: string; summary: Summary }[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const start = new Date(todayStart - offset * DAY_MS);
    const range = { start, end: new Date(start.getTime() + DAY_MS) };
    result.push({
      dayKey: lagosDayKey(start.toISOString()),
      summary: summarize(sales, range),
    });
  }
  return result;
}
