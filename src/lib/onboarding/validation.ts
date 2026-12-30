import { z } from "zod";

export const businessNameSchema = z
  .string()
  .trim()
  .min(1, "Enter your shop name.")
  .max(120, "Your shop name is too long. Use 120 characters or fewer.");

export const MAX_LOGO_BYTES = 5 * 1024 * 1024;
export const LOGO_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export type OnboardingFormState = {
  error?: string;
  message?: string;
  businessName?: string;
};

export function validateLogoFile(file: {
  size: number;
  type: string;
}): string | null {
  if (file.size === 0) return null;
  if (!LOGO_TYPES[file.type]) {
    return "Choose a JPG, PNG, or WebP image for your logo.";
  }
  if (file.size > MAX_LOGO_BYTES) {
    return "That logo image is too large. Choose one under 5 MB.";
  }
  return null;
}

export function plainOnboardingError(error: {
  code?: string;
  message?: string;
}): string {
  const message = (error.message ?? "").toLowerCase();
  if (message.includes("already_has_business")) {
    return "Your shop is already set up.";
  }
  if (message.includes("invalid_business_name")) {
    return "Enter your shop name.";
  }
  if (message.includes("not_authenticated")) {
    return "Please log in again, then set up your shop.";
  }
  return "Something went wrong while setting up your shop. Please try again.";
}
