import { getCurrentBusiness } from "@/lib/onboarding/business";
import type { ProductUnit } from "@/lib/products";
import { createClient } from "@/lib/supabase/server";

export type Product = {
  id: string;
  name: string;
  description: string;
  sellingPriceKobo: number;
  unit: ProductUnit;
  imagePath: string | null;
  imageUrl: string | null;
  isActive: boolean;
};

type ProductRow = {
  id: string;
  name: string;
  description: string;
  selling_price_kobo: number;
  unit: ProductUnit;
  image_path: string | null;
  is_active: boolean;
};

async function withSignedUrls(rows: ProductRow[]): Promise<Product[]> {
  const supabase = await createClient();
  const paths = rows
    .map((row) => row.image_path)
    .filter((path): path is string => Boolean(path));
  const urlByPath = new Map<string, string>();
  if (paths.length > 0) {
    const { data } = await supabase.storage
      .from("product-images")
      .createSignedUrls(paths, 60 * 60);
    for (const entry of data ?? []) {
      if (entry.path && entry.signedUrl) {
        urlByPath.set(entry.path, entry.signedUrl);
      }
    }
  }
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    sellingPriceKobo: Number(row.selling_price_kobo),
    unit: row.unit,
    imagePath: row.image_path,
    imageUrl: row.image_path ? (urlByPath.get(row.image_path) ?? null) : null,
    isActive: row.is_active,
  }));
}

/** All non-deleted products for the owner's business, newest first. */
export async function listProducts(): Promise<Product[] | null> {
  const business = await getCurrentBusiness();
  if (!business) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("id, name, description, selling_price_kobo, unit, image_path, is_active")
    .eq("business_id", business.id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  return withSignedUrls((data ?? []) as ProductRow[]);
}

export async function getProduct(id: string): Promise<Product | null> {
  const business = await getCurrentBusiness();
  if (!business) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("id, name, description, selling_price_kobo, unit, image_path, is_active")
    .eq("business_id", business.id)
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!data) return null;
  const [product] = await withSignedUrls([data as ProductRow]);
  return product ?? null;
}
