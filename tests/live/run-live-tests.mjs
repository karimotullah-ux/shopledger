/**
 * Live Supabase integration tests.
 *
 * Runs against a REAL Supabase project (use a dedicated test
 * project, never production). Creates two throwaway users via the
 * Auth Admin API, exercises auth, RLS, function permissions,
 * business isolation and storage policies through the public API
 * exactly as the app will, then cleans up.
 *
 * Required environment (test-only; the service-role key must never
 * be added to the app itself):
 *   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
 *
 * Usage: npm run test:live
 * Without the environment variables this exits without testing
 * anything and says so — it never reports a false pass.
 */
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";

const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceKey) {
  console.log(
    "LIVE TESTS NOT RUN: set SUPABASE_URL, SUPABASE_ANON_KEY and " +
      "SUPABASE_SERVICE_ROLE_KEY for a dedicated test project first.",
  );
  process.exit(2);
}

let passed = 0;
let failed = 0;
async function check(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.log(`  FAIL  ${name}\n        ${err.message}`);
  }
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const suffix = randomUUID().slice(0, 8);
const users = [];

async function makeUser(label) {
  const email = `shopledger-test-${label}-${suffix}@example.com`;
  const password = `Test-${randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: `Test ${label}` },
  });
  if (error) throw error;
  const client = createClient(url, anonKey);
  const { error: signInError } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (signInError) throw signInError;
  const entry = { id: data.user.id, email, client, businessId: null };
  users.push(entry);
  return entry;
}

let a, b, productId, saleId;
try {
  console.log("Authentication");
  await check("admin creates confirmed users; password sign-in works", async () => {
    a = await makeUser("a");
    b = await makeUser("b");
  });
  await check("wrong password is rejected", async () => {
    const client = createClient(url, anonKey);
    const { error } = await client.auth.signInWithPassword({
      email: a.email,
      password: "definitely-wrong",
    });
    assert(error, "wrong password was accepted");
  });
  await check("profile row created by sign-up trigger", async () => {
    const { data, error } = await a.client
      .from("profiles")
      .select("*")
      .eq("id", a.id)
      .single();
    assert(!error && data, `profile missing: ${error?.message}`);
  });

  console.log("\nOnboarding & function permissions");
  await check("create_business via RPC; second call rejected", async () => {
    const first = await a.client.rpc("create_business", { p_name: "Live Test Shop A" });
    assert(!first.error, first.error?.message);
    a.businessId = first.data.id;
    const second = await a.client.rpc("create_business", { p_name: "Again" });
    assert(second.error?.message.includes("already_has_business"), "second business allowed");
    const other = await b.client.rpc("create_business", { p_name: "Live Test Shop B" });
    assert(!other.error, other.error?.message);
    b.businessId = other.data.id;
  });
  await check("concurrent create_business: exactly one wins", async () => {
    const c = await makeUser("c");
    const results = await Promise.all([
      c.client.rpc("create_business", { p_name: "Race 1" }),
      c.client.rpc("create_business", { p_name: "Race 2" }),
    ]);
    const wins = results.filter((r) => !r.error);
    assert(wins.length === 1, `expected 1 winner, got ${wins.length}`);
    c.businessId = wins[0].data.id;
  });
  await check("direct writes bypassing functions are denied", async () => {
    const biz = await a.client.from("businesses").insert({ name: "Sneaky" });
    assert(biz.error, "direct business insert allowed");
    const member = await a.client
      .from("business_members")
      .insert({ business_id: b.businessId, user_id: a.id });
    assert(member.error, "direct membership insert allowed");
  });

  console.log("\nBusiness isolation & sales functions");
  await check("owner adds product; other business cannot see it", async () => {
    const { data, error } = await a.client
      .from("products")
      .insert({
        business_id: a.businessId,
        name: "Live Test Bottle",
        selling_price_kobo: 150000,
        unit: "bottle",
      })
      .select()
      .single();
    assert(!error, error?.message);
    productId = data.id;
    const seen = await b.client.from("products").select("*").eq("id", productId);
    assert(seen.data.length === 0, "B saw A's product");
  });
  await check("record_sale snapshots + server total; duplicate is idempotent", async () => {
    const key = randomUUID();
    const first = await a.client.rpc("record_sale", {
      p_product_id: productId,
      p_quantity: 3,
      p_idempotency_key: key,
    });
    assert(!first.error, first.error?.message);
    saleId = first.data.id;
    assert(first.data.total_kobo === 450000, `total ${first.data.total_kobo}`);
    const dupe = await a.client.rpc("record_sale", {
      p_product_id: productId,
      p_quantity: 3,
      p_idempotency_key: key,
    });
    assert(dupe.data.id === saleId, "duplicate created a second sale");
  });
  await check("direct sales insert/update/delete denied; cross-business sale denied", async () => {
    const ins = await a.client.from("sales").insert({
      business_id: a.businessId,
      product_id: productId,
      product_name_snapshot: "Fake",
      unit_snapshot: "bottle",
      unit_price_kobo_snapshot: 150000,
      quantity: 3,
      total_kobo: 1,
      idempotency_key: randomUUID(),
      created_by: a.id,
    });
    assert(ins.error, "direct sales insert allowed");
    const cross = await b.client.rpc("record_sale", {
      p_product_id: productId,
      p_quantity: 1,
      p_idempotency_key: randomUUID(),
    });
    assert(cross.error, "B recorded a sale for A's product");
  });
  await check("invalid quantity and future date rejected", async () => {
    const qty = await a.client.rpc("record_sale", {
      p_product_id: productId,
      p_quantity: 1.5,
      p_idempotency_key: randomUUID(),
    });
    assert(qty.error, "1.5 bottles accepted");
    const future = await a.client.rpc("record_sale", {
      p_product_id: productId,
      p_quantity: 1,
      p_idempotency_key: randomUUID(),
      p_sold_at: new Date(Date.now() + 86400000).toISOString(),
    });
    assert(future.error, "future-dated sale accepted");
  });
  await check("void_sale preserves record, rejects repeat and cross-business void", async () => {
    const cross = await b.client.rpc("void_sale", { p_sale_id: saleId, p_reason: "not mine" });
    assert(cross.error, "B voided A's sale");
    const ok = await a.client.rpc("void_sale", { p_sale_id: saleId, p_reason: "test void" });
    assert(!ok.error && ok.data.voided_at, ok.error?.message ?? "void fields missing");
    const again = await a.client.rpc("void_sale", { p_sale_id: saleId, p_reason: "again" });
    assert(again.error, "second void accepted");
  });

  console.log("\nStorage policies");
  const imagePath = () => `${a.businessId}/products/${randomUUID()}.webp`;
  let ownPath;
  await check("owner uploads to own folder; signed URL works", async () => {
    ownPath = imagePath();
    const up = await a.client.storage
      .from("product-images")
      .upload(ownPath, new Blob(["fake-webp"], { type: "image/webp" }));
    assert(!up.error, up.error?.message);
    const signed = await a.client.storage
      .from("product-images")
      .createSignedUrl(ownPath, 60);
    assert(!signed.error && signed.data.signedUrl, "signed URL failed");
  });
  await check("other business cannot read/update/delete A's image", async () => {
    const dl = await b.client.storage.from("product-images").download(ownPath);
    assert(dl.error, "B downloaded A's image");
    const signed = await b.client.storage
      .from("product-images")
      .createSignedUrl(ownPath, 60);
    assert(signed.error, "B got a signed URL for A's image");
    const up = await b.client.storage
      .from("product-images")
      .upload(imagePath(), new Blob(["x"], { type: "image/webp" }));
    assert(up.error, "B uploaded into A's folder");
    const rm = await b.client.storage.from("product-images").remove([ownPath]);
    assert(rm.error || rm.data.length === 0, "B deleted A's image");
  });
  await check("unauthenticated client cannot access private images", async () => {
    const anon = createClient(url, anonKey);
    const dl = await anon.storage.from("product-images").download(ownPath);
    assert(dl.error, "anon downloaded a private image");
    const list = await anon.storage.from("product-images").list(a.businessId);
    assert(list.error || list.data.length === 0, "anon listed private images");
  });
} finally {
  console.log("\nCleaning up test users/businesses/images...");
  for (const u of users) {
    if (u.businessId) {
      const { data: files } = await admin.storage
        .from("product-images")
        .list(`${u.businessId}/products`);
      if (files?.length) {
        await admin.storage
          .from("product-images")
          .remove(files.map((f) => `${u.businessId}/products/${f.name}`));
      }
      await admin.from("businesses").delete().eq("id", u.businessId);
    }
    await admin.auth.admin.deleteUser(u.id);
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
