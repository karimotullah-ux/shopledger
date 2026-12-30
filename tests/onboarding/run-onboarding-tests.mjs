import assert from "node:assert/strict";
import {
  MAX_LOGO_BYTES,
  businessNameSchema,
  plainOnboardingError,
  validateLogoFile,
} from "../../src/lib/onboarding/validation.ts";

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`ok - ${name}`);
}

check("business name is trimmed and accepted", () => {
  assert.equal(
    businessNameSchema.parse("  Amina Provisions Store  "),
    "Amina Provisions Store",
  );
});

check("empty business name is rejected", () => {
  assert.equal(businessNameSchema.safeParse("   ").success, false);
});

check("over-long business name is rejected", () => {
  assert.equal(businessNameSchema.safeParse("x".repeat(121)).success, false);
});

check("no logo is allowed", () => {
  assert.equal(validateLogoFile({ size: 0, type: "" }), null);
});

check("jpeg/png/webp logos under 5 MB are allowed", () => {
  for (const type of ["image/jpeg", "image/png", "image/webp"]) {
    assert.equal(validateLogoFile({ size: 1024, type }), null);
  }
});

check("non-image logo is rejected", () => {
  assert.match(
    validateLogoFile({ size: 1024, type: "application/pdf" }),
    /JPG, PNG, or WebP/,
  );
});

check("logo over 5 MB is rejected", () => {
  assert.match(
    validateLogoFile({ size: MAX_LOGO_BYTES + 1, type: "image/png" }),
    /under 5 MB/,
  );
});

check("already_has_business maps to plain language", () => {
  assert.equal(
    plainOnboardingError({ message: "already_has_business" }),
    "Your shop is already set up.",
  );
});

check("unknown errors stay generic", () => {
  assert.match(
    plainOnboardingError({ message: "connection reset by peer" }),
    /Something went wrong/,
  );
});

console.log(`\nOnboarding tests: ${passed} passed, 0 failed`);
