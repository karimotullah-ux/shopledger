import { createClient } from "@/lib/supabase/server";

export type CurrentBusiness = {
  id: string;
  name: string;
  logoPath: string | null;
  logoUrl: string | null;
};

/** The signed-in owner's business, or null before onboarding. */
export async function getCurrentBusiness(): Promise<CurrentBusiness | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) return null;

  const { data: membership } = await supabase
    .from("business_members")
    .select("business_id")
    .eq("user_id", user.id)
    .eq("role", "owner")
    .maybeSingle();
  if (!membership) return null;

  const { data: business } = await supabase
    .from("businesses")
    .select("id, name, logo_path")
    .eq("id", membership.business_id)
    .maybeSingle();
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
}
