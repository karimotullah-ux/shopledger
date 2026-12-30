// Self-contained (no path-alias imports) so the node test runner can
// import this file directly, like the other validation modules.
// The database function record_sale() is authoritative; these checks
// give immediate, plain-language feedback and mirror its rules.

export type SaleFormState = {
  error?: string;
  success?: {
    productName: string;
    quantity: number;
    unit: string;
    totalKobo: number;
    soldAt: string;
  };
};

export function allowsFractionalQuantity(unit: string): boolean {
  return unit === "kg" || unit === "litre";
}

export function validateQuantity(
  unit: string,
  quantityText: string,
): { quantity: number } | { error: string } {
  const quantity = Number(quantityText);
  if (!quantityText.trim() || !Number.isFinite(quantity) || quantity <= 0) {
    return { error: "Enter a quantity above zero." };
  }
  if (allowsFractionalQuantity(unit)) {
    if (Math.abs(quantity * 1000 - Math.round(quantity * 1000)) > 1e-9) {
      return {
        error: `For ${unit}, use at most 3 decimal places, like 0.75.`,
      };
    }
  } else if (!Number.isInteger(quantity)) {
    return {
      error: `This product is sold by the ${unit}, so the quantity must be a whole number like 1, 2, or 3.`,
    };
  }
  return { quantity };
}

/** Mirrors record_sale(): round half up to whole kobo. */
export function saleTotalKobo(quantity: number, unitPriceKobo: number): number {
  return Math.floor(quantity * unitPriceKobo + 0.5);
}

export function validateSoldAt(
  soldAtIso: string,
  now: Date = new Date(),
): { soldAt: string } | { error: string } {
  if (!soldAtIso) return { soldAt: now.toISOString() };
  const soldAt = new Date(soldAtIso);
  if (Number.isNaN(soldAt.getTime())) {
    return { error: "That date and time does not look right." };
  }
  // Small clock-skew allowance so "now" never reads as future.
  if (soldAt.getTime() > now.getTime() + 60_000) {
    return {
      error: "A sale cannot be recorded in the future. Check the date and time.",
    };
  }
  return { soldAt: soldAt.toISOString() };
}

export function plainSaleError(message: string): string {
  if (message.includes("product_not_active")) {
    return "That product is inactive, so it cannot be sold. Reactivate it in Products first.";
  }
  if (message.includes("product_not_found")) {
    return "That product could not be found. Refresh and try again.";
  }
  if (message.includes("invalid_quantity_precision")) {
    return "That quantity is not valid for how this product is sold.";
  }
  if (message.includes("invalid_quantity")) {
    return "Enter a quantity above zero.";
  }
  if (message.includes("future_dated_sale")) {
    return "A sale cannot be recorded in the future. Check the date and time.";
  }
  if (message.includes("not_authenticated")) {
    return "Please log in again to record this sale.";
  }
  return "The sale could not be saved. Please try again.";
}
