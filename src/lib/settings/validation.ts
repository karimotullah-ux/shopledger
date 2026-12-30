// Self-contained so the node test runner can import it directly.

export type SettingsFormState = {
  error?: string;
  message?: string;
  businessName?: string;
};

export type PasswordFormState = {
  error?: string;
  message?: string;
};

export function validateBusinessName(
  name: string,
): { name: string } | { error: string } {
  const trimmed = name.trim();
  if (trimmed.length < 1) return { error: "Enter your shop name." };
  if (trimmed.length > 120) return { error: "The shop name is too long." };
  return { name: trimmed };
}

export function validateNewPassword(
  password: string,
  confirmPassword: string,
): { password: string } | { error: string } {
  if (password.length < 8) {
    return { error: "Use at least 8 characters for your new password." };
  }
  if (password.length > 72) {
    return { error: "That password is too long. Use at most 72 characters." };
  }
  if (password !== confirmPassword) {
    return { error: "The two passwords do not match." };
  }
  return { password };
}

export function plainPasswordError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("reauthentication") || lower.includes("reauthenticate")) {
    return "For safety, log out and log back in, then change your password straight away.";
  }
  if (lower.includes("same") && lower.includes("password")) {
    return "That is already your current password. Choose a different one.";
  }
  if (lower.includes("weak") || lower.includes("at least")) {
    return "That password is too weak. Use at least 8 characters with a mix of letters and numbers.";
  }
  return "Your password could not be changed. Please try again.";
}
