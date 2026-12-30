"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  LOGO_TYPES,
  businessNameSchema,
  plainOnboardingError,
  validateLogoFile,
  type OnboardingFormState,
} from "@/lib/onboarding/validation";

/**
 * Screen 2 onboarding. The business + owner membership are created
 * atomically by the create_business() database function (one
 * business per owner is enforced by a unique index, so a double
 * submit cannot create two shops). The optional logo is uploaded
 * afterwards, because storage policies only allow members of the
 * business named in the path — and membership exists only once
 * create_business() has run. If the logo upload fails, the shop
 * still exists; the owner is told plainly and can add a logo
 * later in Settings (Screen 9).
 */
export async function createBusiness(
  _previousState: OnboardingFormState,
  formData: FormData,
): Promise<OnboardingFormState> {
  const parsed = businessNameSchema.safeParse(formData.get("businessName"));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Enter your shop name." };
  }
  const businessName = parsed.data;

  const logo = formData.get("logo");
  const logoFile =
    logo instanceof File && logo.size > 0 ? logo : null;
  if (logoFile) {
    const logoError = validateLogoFile(logoFile);
    if (logoError) return { error: logoError, businessName };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) {
    redirect("/login?next=/app/onboarding");
  }

  const { data: business, error } = await supabase.rpc("create_business", {
    p_name: businessName,
  });

  if (error) {
    if ((error.message ?? "").includes("already_has_business")) {
      // Double submit or returning owner: the shop already exists.
      redirect("/app");
    }
    return { error: plainOnboardingError(error), businessName };
  }

  const businessId = (business as { id?: string } | null)?.id;
  let logoFailed = false;

  if (logoFile && businessId) {
    const extension = LOGO_TYPES[logoFile.type] ?? "jpg";
    const logoPath = `${businessId}/logo/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from("product-images")
      .upload(logoPath, logoFile, { contentType: logoFile.type });
    if (uploadError) {
      logoFailed = true;
    } else {
      const { error: updateError } = await supabase
        .from("businesses")
        .update({ logo_path: logoPath })
        .eq("id", businessId);
      if (updateError) logoFailed = true;
    }
  }

  redirect(logoFailed ? "/app?message=logo-not-saved" : "/app?message=shop-created");
}
