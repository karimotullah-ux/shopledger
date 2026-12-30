import { getCurrentBusiness } from "@/lib/onboarding/business";
import { monthRange, type SaleRecord } from "@/lib/sales/reporting";
import { createClient } from "@/lib/supabase/server";

type SaleRow = {
  id: string;
  product_name_snapshot: string;
  unit_snapshot: string;
  unit_price_kobo_snapshot: number;
  quantity: number;
  total_kobo: number;
  sold_at: string;
  voided_at: string | null;
  void_reason: string | null;
};

function toRecord(row: SaleRow): SaleRecord {
  return {
    id: row.id,
    productName: row.product_name_snapshot,
    unit: row.unit_snapshot,
    unitPriceKobo: Number(row.unit_price_kobo_snapshot),
    quantity: Number(row.quantity),
    totalKobo: Number(row.total_kobo),
    soldAt: row.sold_at,
    voidedAt: row.voided_at,
    voidReason: row.void_reason,
  };
}

const COLUMNS =
  "id, product_name_snapshot, unit_snapshot, unit_price_kobo_snapshot, quantity, total_kobo, sold_at, voided_at, void_reason";

/**
 * Sales needed for dashboard + summaries: everything since the
 * start of the current Lagos month (which also covers this week
 * unless the week crosses into last month), plus recent entries.
 * Returns null when onboarding is incomplete.
 */
export async function listSalesForReporting(): Promise<SaleRecord[] | null> {
  const business = await getCurrentBusiness();
  if (!business) return null;
  const supabase = await createClient();
  const monthStart = monthRange().start;
  // Cover a week that started in the previous month too.
  const since = new Date(monthStart.getTime() - 7 * 24 * 60 * 60 * 1000);
  const { data } = await supabase
    .from("sales")
    .select(COLUMNS)
    .eq("business_id", business.id)
    .gte("sold_at", since.toISOString())
    .order("sold_at", { ascending: false })
    .limit(1000);
  return ((data ?? []) as SaleRow[]).map(toRecord);
}

/** Recent sales history, newest first. */
export async function listSalesHistory(limit = 200): Promise<SaleRecord[] | null> {
  const business = await getCurrentBusiness();
  if (!business) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("sales")
    .select(COLUMNS)
    .eq("business_id", business.id)
    .order("sold_at", { ascending: false })
    .limit(limit);
  return ((data ?? []) as SaleRow[]).map(toRecord);
}

export async function countActiveProducts(): Promise<number | null> {
  const business = await getCurrentBusiness();
  if (!business) return null;
  const supabase = await createClient();
  const { count } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id)
    .eq("is_active", true)
    .is("deleted_at", null);
  return count ?? 0;
}
