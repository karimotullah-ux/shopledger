import assert from "node:assert/strict";
import {
  plainPasswordError,
  validateBusinessName,
  validateNewPassword,
} from "../../src/lib/settings/validation.ts";

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`ok - ${name}`);
}

check("business name is trimmed and accepted", () => {
  assert.equal(validateBusinessName("  Amina Store  ").name, "Amina Store");
});

check("empty business name is rejected", () => {
  assert.match(validateBusinessName("   ").error, /shop name/);
});

check("over-long business name is rejected", () => {
  assert.match(validateBusinessName("x".repeat(121)).error, /too long/);
});

check("valid new password is accepted", () => {
  assert.equal(
    validateNewPassword("correct horse", "correct horse").password,
    "correct horse",
  );
});

check("short password is rejected", () => {
  assert.match(validateNewPassword("short", "short").error, /at least 8/);
});

check("mismatched passwords are rejected", () => {
  assert.match(
    validateNewPassword("password-one", "password-two").error,
    /do not match/,
  );
});

check("password errors map to plain language", () => {
  assert.match(plainPasswordError("reauthentication required"), /log back in/);
  assert.match(plainPasswordError("New password should be different"), /could not be changed|different/);
  assert.match(plainPasswordError("unknown"), /could not be changed/);
});

console.log(`\nSettings tests: ${passed} passed, 0 failed`);
