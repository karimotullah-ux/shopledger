"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentBusiness } from "@/lib/onboarding/business";
import {
  LOGO_TYPES,
  validateLogoFile,
} from "@/lib/onboarding/validation";
import {
  plainPasswordError,
  validateBusinessName,
  validateNewPassword,
  type PasswordFormState,
  type SettingsFormState,
} from "@/lib/settings/validation";
import { createClient } from "@/lib/supabase/server";

export async function updateBusinessSettings(
  _previousState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  const business = await getCurrentBusiness();
  if (!business) redirect("/app/onboarding");

  const nameResult = validateBusinessName(
    String(formData.get("businessName") ?? ""),
  );
  if ("error" in nameResult) return { error: nameResult.error };

  const logo = formData.get("logo");
  const logoFile = logo instanceof File && logo.size > 0 ? logo : null;
  if (logoFile) {
    const logoError = validateLogoFile(logoFile);
    if (logoError) {
      return { error: logoError, businessName: nameResult.name };
    }
  }

  const supabase = await createClient();
  let logoPath = business.logoPath;
  if (logoFile) {
    const extension = LOGO_TYPES[logoFile.type] ?? "jpg";
    const path = `${business.id}/logo/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from("product-images")
      .upload(path, logoFile, { contentType: logoFile.type });
    if (uploadError) {
      return {
        error: "The new logo could not be uploaded. Nothing was changed.",
        businessName: nameResult.name,
      };
    }
    logoPath = path;
  }

  const { error } = await supabase
    .from("businesses")
    .update({ name: nameResult.name, logo_path: logoPath })
    .eq("id", business.id);
  if (error) {
    if (logoPath && logoPath !== business.logoPath) {
      await supabase.storage.from("product-images").remove([logoPath]);
    }
    return {
      error: "Your settings could not be saved. Please try again.",
      businessName: nameResult.name,
    };
  }
  if (logoFile && business.logoPath && business.logoPath !== logoPath) {
    await supabase.storage
      .from("product-images")
      .remove([business.logoPath]);
  }

  revalidatePath("/app");
  revalidatePath("/app/settings");
  return {
    message: "Settings saved. Your shop name and logo are updated everywhere.",
    businessName: nameResult.name,
  };
}

export async function changePassword(
  _previousState: PasswordFormState,
  formData: FormData,
): Promise<PasswordFormState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) redirect("/login?next=/app/settings");

  const result = validateNewPassword(
    String(formData.get("password") ?? ""),
    String(formData.get("confirmPassword") ?? ""),
  );
  if ("error" in result) return { error: result.error };

  const { error } = await supabase.auth.updateUser({
    password: result.password,
  });
  if (error) return { error: plainPasswordError(error.message) };

  return {
    message: "Password changed. Use the new password next time you log in.",
  };
}
