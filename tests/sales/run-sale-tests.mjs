import assert from "node:assert/strict";
import {
  plainSaleError,
  saleTotalKobo,
  validateQuantity,
  validateSoldAt,
} from "../../src/lib/sales/validation.ts";

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`ok - ${name}`);
}

check("whole quantity accepted for piece", () => {
  assert.equal(validateQuantity("piece", "3").quantity, 3);
});

check("1.5 bottles is refused", () => {
  assert.match(validateQuantity("bottle", "1.5").error, /whole number/);
});

check("0.75 kg is accepted", () => {
  assert.equal(validateQuantity("kg", "0.75").quantity, 0.75);
});

check("kg quantity beyond 3 decimals is refused", () => {
  assert.match(validateQuantity("kg", "0.1234").error, /3 decimal/);
});

check("zero, negative, and blank quantities are refused", () => {
  for (const text of ["0", "-2", "", "abc"]) {
    assert.match(validateQuantity("piece", text).error, /above zero/);
  }
});

check("total rounds half up to whole kobo like the database", () => {
  assert.equal(saleTotalKobo(3, 150000), 450000);
  assert.equal(saleTotalKobo(0.75, 100001), 75001);
  assert.equal(saleTotalKobo(0.5, 333), 167);
});

check("backdated sale is allowed", () => {
  const now = new Date("2026-12-30T12:00:00Z");
  assert.equal(
    validateSoldAt("2026-12-29T09:00:00Z", now).soldAt,
    "2026-12-29T09:00:00.000Z",
  );
});

check("future-dated sale is refused", () => {
  const now = new Date("2026-12-30T12:00:00Z");
  assert.match(
    validateSoldAt("2026-12-31T09:00:00Z", now).error,
    /cannot be recorded in the future/,
  );
});

check("database errors map to plain language", () => {
  assert.match(plainSaleError("product_not_active"), /inactive/);
  assert.match(plainSaleError("future_dated_sale"), /future/);
  assert.match(plainSaleError("something else"), /could not be saved/);
});

console.log(`\nSale tests: ${passed} passed, 0 failed`);
