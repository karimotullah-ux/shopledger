"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentBusiness } from "@/lib/onboarding/business";
import {
  PRODUCT_IMAGE_TYPES,
  parseProductForm,
  validateProductImage,
  type ProductFormState,
} from "@/lib/products/validation";
import { createClient } from "@/lib/supabase/server";

async function requireBusiness() {
  const business = await getCurrentBusiness();
  if (!business) redirect("/app/onboarding");
  return business;
}

function imageFrom(formData: FormData): File | null {
  const image = formData.get("image");
  return image instanceof File && image.size > 0 ? image : null;
}

async function uploadProductImage(
  businessId: string,
  file: File,
): Promise<string | null> {
  const supabase = await createClient();
  const extension = PRODUCT_IMAGE_TYPES[file.type] ?? "jpg";
  const path = `${businessId}/products/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from("product-images")
    .upload(path, file, { contentType: file.type });
  return error ? null : path;
}

async function removeProductImage(path: string | null) {
  if (!path) return;
  const supabase = await createClient();
  await supabase.storage.from("product-images").remove([path]);
}

export async function createProduct(
  _previousState: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const business = await requireBusiness();
  const parsed = parseProductForm(formData);
  if ("error" in parsed) {
    return { error: parsed.error, ...parsed.values };
  }
  const image = imageFrom(formData);
  if (image) {
    const imageError = validateProductImage(image);
    if (imageError) return { error: imageError, ...parsed.values };
  }

  let imagePath: string | null = null;
  if (image) {
    imagePath = await uploadProductImage(business.id, image);
    if (!imagePath) {
      return {
        error: "The photo could not be uploaded. Try again, or save without a photo.",
        ...parsed.values,
      };
    }
  }

  const supabase = await createClient();
  const { error } = await supabase.from("products").insert({
    business_id: business.id,
    name: parsed.values.name,
    description: parsed.values.description,
    selling_price_kobo: parsed.sellingPriceKobo,
    unit: parsed.values.unit,
    image_path: imagePath,
  });
  if (error) {
    await removeProductImage(imagePath);
    return {
      error: "The product could not be saved. Please try again.",
      ...parsed.values,
    };
  }

  revalidatePath("/app/products");
  redirect("/app/products?message=product-added");
}

export async function updateProduct(
  productId: string,
  _previousState: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const business = await requireBusiness();
  const parsed = parseProductForm(formData);
  if ("error" in parsed) {
    return { error: parsed.error, ...parsed.values };
  }
  const image = imageFrom(formData);
  if (image) {
    const imageError = validateProductImage(image);
    if (imageError) return { error: imageError, ...parsed.values };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("products")
    .select("id, image_path")
    .eq("business_id", business.id)
    .eq("id", productId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!existing) redirect("/app/products");

  let imagePath = existing.image_path as string | null;
  if (image) {
    const uploaded = await uploadProductImage(business.id, image);
    if (!uploaded) {
      return {
        error: "The new photo could not be uploaded. Your product was not changed.",
        ...parsed.values,
      };
    }
    imagePath = uploaded;
  }

  const { error } = await supabase
    .from("products")
    .update({
      name: parsed.values.name,
      description: parsed.values.description,
      selling_price_kobo: parsed.sellingPriceKobo,
      unit: parsed.values.unit,
      image_path: imagePath,
    })
    .eq("business_id", business.id)
    .eq("id", productId);
  if (error) {
    if (imagePath !== existing.image_path) await removeProductImage(imagePath);
    return {
      error: "The product could not be updated. Please try again.",
      ...parsed.values,
    };
  }
  if (image && existing.image_path && existing.image_path !== imagePath) {
    await removeProductImage(existing.image_path);
  }

  revalidatePath("/app/products");
  redirect("/app/products?message=product-updated");
}

export async function setProductActive(productId: string, isActive: boolean) {
  const business = await requireBusiness();
  const supabase = await createClient();
  await supabase
    .from("products")
    .update({ is_active: isActive })
    .eq("business_id", business.id)
    .eq("id", productId)
    .is("deleted_at", null);
  revalidatePath("/app/products");
  redirect(
    `/app/products?message=${isActive ? "product-reactivated" : "product-deactivated"}`,
  );
}

/**
 * Delete a product. If sales exist, the product is archived
 * (deleted_at set, deactivated) so sales history stays intact;
 * otherwise the row and its photo are removed.
 */
export async function deleteProduct(productId: string) {
  const business = await requireBusiness();
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("products")
    .select("id, image_path")
    .eq("business_id", business.id)
    .eq("id", productId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!existing) redirect("/app/products");

  const { count } = await supabase
    .from("sales")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id)
    .eq("product_id", productId);

  if ((count ?? 0) > 0) {
    await supabase
      .from("products")
      .update({ deleted_at: new Date().toISOString(), is_active: false })
      .eq("business_id", business.id)
      .eq("id", productId);
    revalidatePath("/app/products");
    redirect("/app/products?message=product-archived");
  }

  const { error } = await supabase
    .from("products")
    .delete()
    .eq("business_id", business.id)
    .eq("id", productId);
  if (!error) await removeProductImage(existing.image_path);
  revalidatePath("/app/products");
  redirect("/app/products?message=product-deleted");
}
