import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type CurrentBusiness = {
  id: string;
  name: string;
  logoPath: string | null;
  logoUrl: string | null;
};

/**
 * The signed-in owner's business, or null before onboarding.
 * Cached per request: pages and queries share one lookup instead of
 * repeating auth + membership + business round trips. Membership and
 * business are fetched in a single joined query.
 */
export const getCurrentBusiness = cache(
  async (): Promise<CurrentBusiness | null> => {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email_confirmed_at) return null;

    const { data: membership } = await supabase
      .from("business_members")
      .select("businesses(id, name, logo_path)")
      .eq("user_id", user.id)
      .eq("role", "owner")
      .maybeSingle();
    const business = membership?.businesses as
      | { id: string; name: string; logo_path: string | null }
      | null
      | undefined;
    if (!business) return null;

    let logoUrl: string | null = null;
    if (business.logo_path) {
      const { data } = await supabase.storage
        .from("product-images")
        .createSignedUrl(business.logo_path, 60 * 60);
      logoUrl = data?.signedUrl ?? null;
    }

    return {
      id: business.id,
      name: business.name,
      logoPath: business.logo_path,
      logoUrl,
    };
  },
);
