"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentBusiness } from "@/lib/onboarding/business";
import {
  plainSaleError,
  validateQuantity,
  validateSoldAt,
  type SaleFormState,
} from "@/lib/sales/validation";
import { createClient } from "@/lib/supabase/server";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function recordSale(
  _previousState: SaleFormState,
  formData: FormData,
): Promise<SaleFormState> {
  const business = await getCurrentBusiness();
  if (!business) redirect("/app/onboarding");

  const productId = String(formData.get("productId") ?? "");
  const quantityText = String(formData.get("quantity") ?? "");
  const soldAtText = String(formData.get("soldAt") ?? "");
  const idempotencyKey = String(formData.get("idempotencyKey") ?? "");

  if (!UUID_PATTERN.test(productId)) {
    return { error: "Choose a product first." };
  }
  if (!UUID_PATTERN.test(idempotencyKey)) {
    return { error: "Something went wrong. Refresh and try again." };
  }

  const supabase = await createClient();
  const { data: product } = await supabase
    .from("products")
    .select("id, unit, is_active")
    .eq("business_id", business.id)
    .eq("id", productId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!product) {
    return { error: "That product could not be found. Refresh and try again." };
  }
  if (!product.is_active) {
    return {
      error:
        "That product is inactive, so it cannot be sold. Reactivate it in Products first.",
    };
  }

  const quantityResult = validateQuantity(product.unit, quantityText);
  if ("error" in quantityResult) return { error: quantityResult.error };

  const soldAtResult = validateSoldAt(soldAtText);
  if ("error" in soldAtResult) return { error: soldAtResult.error };

  // The database computes the authoritative total, snapshots the
  // product name/unit/price, and makes retries with the same
  // idempotency key return the original sale instead of duplicating.
  const { data: sale, error } = await supabase.rpc("record_sale", {
    p_product_id: productId,
    p_quantity: quantityResult.quantity,
    p_idempotency_key: idempotencyKey,
    p_sold_at: soldAtResult.soldAt,
  });
  if (error || !sale) {
    return { error: plainSaleError(error?.message ?? "") };
  }

  revalidatePath("/app");
  return {
    success: {
      productName: sale.product_name_snapshot,
      quantity: Number(sale.quantity),
      unit: sale.unit_snapshot,
      totalKobo: Number(sale.total_kobo),
      soldAt: sale.sold_at,
    },
  };
}

/**
 * Void a sale with a required reason. The original entry stays
 * visible as VOID; it is excluded from every total immediately.
 */
export async function voidSale(saleId: string, formData: FormData) {
  const business = await getCurrentBusiness();
  if (!business) redirect("/app/onboarding");

  const reason = String(formData.get("reason") ?? "").trim();
  if (!UUID_PATTERN.test(saleId)) {
    redirect("/app/history?message=void-failed");
  }
  if (reason.length < 1 || reason.length > 280) {
    redirect("/app/history?message=void-reason-required");
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("void_sale", {
    p_sale_id: saleId,
    p_reason: reason,
  });
  revalidatePath("/app");
  revalidatePath("/app/history");
  if (error) {
    const message = error.message.includes("sale_already_voided")
      ? "already-voided"
      : "void-failed";
    redirect(`/app/history?message=${message}`);
  }
  redirect("/app/history?message=sale-voided");
}
