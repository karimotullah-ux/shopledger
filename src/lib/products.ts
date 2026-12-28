import { z } from "zod";

export const productUnits = [
  "piece",
  "bottle",
  "pack",
  "carton",
  "sachet",
  "kg",
  "litre",
] as const;

export type ProductUnit = (typeof productUnits)[number];

/** Units sold in whole quantities; kg/litre allow up to 3 decimals.
 *  Mirrors the rule enforced in record_sale(); the database is
 *  authoritative, this is for immediate UI feedback. */
export function allowsFractionalQuantity(unit: ProductUnit): boolean {
  return unit === "kg" || unit === "litre";
}

export function isValidQuantity(unit: ProductUnit, quantity: number): boolean {
  if (!Number.isFinite(quantity) || quantity <= 0) return false;
  if (allowsFractionalQuantity(unit)) {
    return Math.abs(quantity * 1000 - Math.round(quantity * 1000)) < 1e-9;
  }
  return Number.isInteger(quantity);
}

export const productInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(280).optional().default(""),
  sellingPriceKobo: z.number().int().positive(),
  unit: z.enum(productUnits),
});

export type ProductInput = z.infer<typeof productInputSchema>;
