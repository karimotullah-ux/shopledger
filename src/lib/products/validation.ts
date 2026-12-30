import { z } from "zod";
// Self-contained (no path-alias imports) so the node test runner can
// import this file directly, like the auth/onboarding validation.
const productUnits = [
  "piece",
  "bottle",
  "pack",
  "carton",
  "sachet",
  "kg",
  "litre",
] as const;

/** Parse a naira amount like "1,500.50" into integer kobo, or null. */
function parseNairaToKobo(input: string): number | null {
  const cleaned = input.replace(/[₦,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [naira, kobo = ""] = cleaned.split(".");
  const total = Number(naira) * 100 + Number(kobo.padEnd(2, "0"));
  return total > 0 ? total : null;
}

export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
export const PRODUCT_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export type ProductFormState = {
  error?: string;
  message?: string;
  name?: string;
  description?: string;
  price?: string;
  unit?: string;
};

export const productFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter the product name.")
    .max(120, "The product name is too long."),
  description: z
    .string()
    .trim()
    .max(280, "Keep the description under 280 characters.")
    .default(""),
  price: z.string().trim().min(1, "Enter the selling price."),
  unit: z.enum(productUnits, { message: "Choose how this product is sold." }),
});

export function parseProductForm(formData: FormData) {
  const parsed = productFormSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    price: formData.get("price"),
    unit: formData.get("unit"),
  });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check the form and try again.",
    } as const;
  }
  const sellingPriceKobo = parseNairaToKobo(parsed.data.price);
  if (sellingPriceKobo === null) {
    return {
      error: "Enter a valid selling price above ₦0, like 1500 or 1500.50.",
      values: parsed.data,
    } as const;
  }
  return { values: parsed.data, sellingPriceKobo } as const;
}

export function validateProductImage(file: {
  size: number;
  type: string;
}): string | null {
  if (file.size === 0) return null;
  if (!PRODUCT_IMAGE_TYPES[file.type]) {
    return "Choose a JPG, PNG, or WebP image for the product photo.";
  }
  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    return "That photo is too large. Choose one under 5 MB.";
  }
  return null;
}
