import assert from "node:assert/strict";
import {
  MAX_PRODUCT_IMAGE_BYTES,
  parseProductForm,
  validateProductImage,
} from "../../src/lib/products/validation.ts";

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`ok - ${name}`);
}

function form(values) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

check("valid product parses price to integer kobo", () => {
  const result = parseProductForm(
    form({ name: "Rice 50kg", description: "", price: "1,500.50", unit: "pack" }),
  );
  assert.equal(result.sellingPriceKobo, 150050);
  assert.equal(result.values.unit, "pack");
});

check("missing name is rejected", () => {
  const result = parseProductForm(
    form({ name: "  ", description: "", price: "500", unit: "piece" }),
  );
  assert.match(result.error, /product name/);
});

check("zero price is rejected", () => {
  const result = parseProductForm(
    form({ name: "Soap", description: "", price: "0", unit: "piece" }),
  );
  assert.match(result.error, /above ₦0/);
});

check("negative and malformed prices are rejected", () => {
  for (const price of ["-100", "abc", "10.999"]) {
    const result = parseProductForm(
      form({ name: "Soap", description: "", price, unit: "piece" }),
    );
    assert.match(result.error, /valid selling price/);
  }
});

check("unknown unit is rejected", () => {
  const result = parseProductForm(
    form({ name: "Soap", description: "", price: "500", unit: "crate" }),
  );
  assert.match(result.error, /how this product is sold/);
});

check("over-long description is rejected", () => {
  const result = parseProductForm(
    form({
      name: "Soap",
      description: "x".repeat(281),
      price: "500",
      unit: "piece",
    }),
  );
  assert.match(result.error, /280/);
});

check("no photo is allowed", () => {
  assert.equal(validateProductImage({ size: 0, type: "" }), null);
});

check("non-image photo is rejected", () => {
  assert.match(
    validateProductImage({ size: 100, type: "application/pdf" }),
    /JPG, PNG, or WebP/,
  );
});

check("photo over 5 MB is rejected", () => {
  assert.match(
    validateProductImage({
      size: MAX_PRODUCT_IMAGE_BYTES + 1,
      type: "image/jpeg",
    }),
    /under 5 MB/,
  );
});

console.log(`\nProduct tests: ${passed} passed, 0 failed`);
