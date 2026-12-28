import assert from "node:assert/strict";
import {
  forgotPasswordSchema,
  loginSchema,
  plainAuthError,
  resetPasswordSchema,
  safeNextPath,
  signUpSchema,
} from "../../src/lib/auth/validation.ts";

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`ok - ${name}`);
}

check("sign-up accepts a valid owner and normalizes email", () => {
  const result = signUpSchema.parse({
    fullName: "  Amina Bello  ",
    email: "  AMINA@Example.COM ",
    password: "correct horse",
    confirmPassword: "correct horse",
  });
  assert.equal(result.fullName, "Amina Bello");
  assert.equal(result.email, "amina@example.com");
});

check("sign-up rejects short passwords", () => {
  const result = signUpSchema.safeParse({
    fullName: "Amina Bello",
    email: "amina@example.com",
    password: "short",
    confirmPassword: "short",
  });
  assert.equal(result.success, false);
  assert.match(result.error.issues[0].message, /at least 8/);
});

check("sign-up rejects mismatched passwords", () => {
  const result = signUpSchema.safeParse({
    fullName: "Amina Bello",
    email: "amina@example.com",
    password: "correct horse",
    confirmPassword: "different horse",
  });
  assert.equal(result.success, false);
  assert.match(result.error.issues[0].message, /do not match/);
});

check("login rejects an invalid email", () => {
  const result = loginSchema.safeParse({
    email: "not-an-email",
    password: "anything",
  });
  assert.equal(result.success, false);
});

check("forgot password accepts and normalizes email", () => {
  const result = forgotPasswordSchema.parse({ email: " Owner@Example.com " });
  assert.equal(result.email, "owner@example.com");
});

check("reset password rejects mismatched passwords", () => {
  const result = resetPasswordSchema.safeParse({
    password: "new password",
    confirmPassword: "other password",
  });
  assert.equal(result.success, false);
});

check("safeNextPath allows same-site paths", () => {
  assert.equal(safeNextPath("/app"), "/app");
  assert.equal(safeNextPath("/reset-password"), "/reset-password");
});

check("safeNextPath blocks external redirects", () => {
  assert.equal(safeNextPath("https://evil.example"), "/app");
  assert.equal(safeNextPath("//evil.example"), "/app");
  assert.equal(safeNextPath("/\\evil.example"), "/app");
  assert.equal(safeNextPath(null), "/app");
});

check("plainAuthError explains invalid credentials", () => {
  assert.match(
    plainAuthError({ code: "invalid_credentials" }),
    /email or password is not correct/,
  );
});

check("plainAuthError explains unverified email", () => {
  assert.match(
    plainAuthError({ code: "email_not_confirmed" }),
    /verify your email first/,
  );
});

check("plainAuthError explains rate limits", () => {
  assert.match(plainAuthError({ status: 429 }), /wait a few minutes/);
});

check("plainAuthError hides unknown provider details", () => {
  assert.equal(
    plainAuthError({ message: "internal provider detail" }),
    "Something went wrong. Please try again.",
  );
});

console.log(`\nAuth tests: ${passed} passed, 0 failed`);
