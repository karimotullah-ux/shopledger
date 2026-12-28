/**
 * Step 0 database tests.
 *
 * Runs the real migrations against an embedded Postgres (PGlite)
 * with a minimal stub of Supabase's auth/storage schemas, then
 * exercises RLS isolation, record_sale()/void_sale() rules and
 * storage policies as two different business owners.
 *
 * Usage: npm run test:db
 */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");

const db = new PGlite();
let passed = 0;
let failed = 0;
const failures = [];

async function check(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed += 1;
    failures.push(`${name}: ${err.message}`);
    console.log(`  FAIL  ${name}\n        ${err.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function expectError(promise, pattern, label) {
  try {
    await promise;
  } catch (err) {
    if (pattern && !pattern.test(err.message)) {
      throw new Error(`${label}: wrong error: ${err.message}`);
    }
    return;
  }
  throw new Error(`${label}: expected an error, but it succeeded`);
}

/** Run SQL as an authenticated user (RLS applies). */
async function asUser(userId, sql, params = []) {
  await db.query("select set_config('test.user_id', $1, false)", [userId]);
  await db.exec("set role authenticated");
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec("reset role");
    await db.query("select set_config('test.user_id', '', false)");
  }
}

async function asAnon(sql, params = []) {
  await db.exec("set role anon");
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec("reset role");
  }
}

const userA = "11111111-1111-1111-1111-111111111111";
const userB = "22222222-2222-2222-2222-222222222222";

// ---------------------------------------------------------------- setup
await db.exec(readFileSync(join(here, "supabase-stub.sql"), "utf8"));
const migrations = readdirSync(join(root, "supabase", "migrations"))
  .filter((f) => f.endsWith(".sql"))
  .sort();
for (const file of migrations) {
  await db.exec(readFileSync(join(root, "supabase", "migrations", file), "utf8"));
}
console.log(`Applied stub + ${migrations.length} migrations.\n`);

await db.query(
  "insert into auth.users (id, raw_user_meta_data) values ($1, $2), ($3, $4)",
  [userA, JSON.stringify({ full_name: "Owner A" }), userB, JSON.stringify({ full_name: "Owner B" })],
);

let businessA, businessB, bottleId, riceId, oilId;

console.log("Onboarding");
await check("sign-up trigger creates profiles", async () => {
  const { rows } = await db.query("select count(*)::int as n from public.profiles");
  assert(rows[0].n === 2, `expected 2 profiles, got ${rows[0].n}`);
});

await check("create_business creates business + owner membership atomically", async () => {
  const a = await asUser(userA, "select * from public.create_business($1)", ["Shop A"]);
  businessA = a.rows[0].id;
  const b = await asUser(userB, "select * from public.create_business($1)", ["Shop B"]);
  businessB = b.rows[0].id;
  const { rows } = await db.query(
    "select count(*)::int as n from public.business_members where role = 'owner'",
  );
  assert(rows[0].n === 2, `expected 2 owner memberships, got ${rows[0].n}`);
});

await check("second business for same owner is rejected (V1: one per owner)", async () => {
  await expectError(
    asUser(userA, "select * from public.create_business($1)", ["Shop A2"]),
    /already_has_business/,
    "second create_business",
  );
});

await check("direct business insert is denied (onboarding cannot be bypassed)", async () => {
  await expectError(
    asUser(userA, "insert into public.businesses (name) values ('Sneaky')"),
    /permission denied/,
    "direct businesses insert",
  );
});

await check("direct membership insert is denied", async () => {
  await expectError(
    asUser(userA, "insert into public.business_members (business_id, user_id) values ($1, $2)", [businessB, userA]),
    /permission denied/,
    "direct business_members insert",
  );
});

// ------------------------------------------------------------- products
console.log("\nProducts & cross-business isolation");
await check("owner can add products", async () => {
  const bottle = await asUser(
    userA,
    `insert into public.products (business_id, name, description, selling_price_kobo, unit)
     values ($1, 'Coca-Cola 50cl', 'Chilled bottle', 150000, 'bottle') returning id`,
    [businessA],
  );
  bottleId = bottle.rows[0].id;
  const rice = await asUser(
    userA,
    `insert into public.products (business_id, name, selling_price_kobo, unit)
     values ($1, 'Rice', 200000, 'kg') returning id`,
    [businessA],
  );
  riceId = rice.rows[0].id;
  const oil = await asUser(
    userA,
    `insert into public.products (business_id, name, selling_price_kobo, unit)
     values ($1, 'Groundnut oil', 10001, 'litre') returning id`,
    [businessA],
  );
  oilId = oil.rows[0].id;
});

await check("other business cannot see products", async () => {
  const { rows } = await asUser(userB, "select * from public.products");
  assert(rows.length === 0, `B saw ${rows.length} of A's products`);
});

await check("other business cannot update or delete products", async () => {
  const upd = await asUser(userB, "update public.products set name = 'Hacked' where id = $1", [bottleId]);
  assert(upd.affectedRows === 0, "B updated A's product");
  const del = await asUser(userB, "delete from public.products where id = $1", [bottleId]);
  assert(del.affectedRows === 0, "B deleted A's product");
});

await check("cannot insert a product into another business", async () => {
  await expectError(
    asUser(userB, "insert into public.products (business_id, name, selling_price_kobo) values ($1, 'Intruder', 100)", [businessA]),
    /row-level security/,
    "cross-business product insert",
  );
});

await check("anonymous role has no access", async () => {
  await expectError(asAnon("select * from public.products"), /permission denied/, "anon select");
});

await check("RLS enabled on every public table", async () => {
  const { rows } = await db.query(
    `select tablename from pg_tables
     where schemaname = 'public' and rowsecurity = false`,
  );
  assert(rows.length === 0, `tables without RLS: ${rows.map((r) => r.tablename).join(", ")}`);
});

// ---------------------------------------------------------------- sales
console.log("\nrecord_sale()");
const key1 = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
let sale1;

await check("records a sale with snapshot and server-computed total", async () => {
  const { rows } = await asUser(
    userA,
    "select * from public.record_sale($1, 3, $2)",
    [bottleId, key1],
  );
  sale1 = rows[0];
  assert(sale1.product_name_snapshot === "Coca-Cola 50cl", "snapshot name wrong");
  assert(sale1.unit_snapshot === "bottle", "snapshot unit wrong");
  assert(Number(sale1.unit_price_kobo_snapshot) === 150000, "snapshot price wrong");
  assert(Number(sale1.total_kobo) === 450000, `total ${sale1.total_kobo} != 450000`);
  assert(sale1.business_id === businessA, "business not derived from product");
});

await check("duplicate submission returns original, creates no second sale", async () => {
  const { rows } = await asUser(userA, "select * from public.record_sale($1, 3, $2)", [bottleId, key1]);
  assert(rows[0].id === sale1.id, "duplicate returned a different sale");
  const count = await db.query("select count(*)::int as n from public.sales");
  assert(count.rows[0].n === 1, `expected 1 sale, got ${count.rows[0].n}`);
});

await check("fractional kg quantity works; total computed server-side", async () => {
  const { rows } = await asUser(
    userA,
    "select * from public.record_sale($1, 0.75, $2)",
    [riceId, "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"],
  );
  assert(Number(rows[0].total_kobo) === 150000, `0.75kg x 200000 = ${rows[0].total_kobo}`);
});

await check("half-kobo totals round half-up", async () => {
  const { rows } = await asUser(
    userA,
    "select * from public.record_sale($1, 0.5, $2)",
    [oilId, "cccccccc-cccc-cccc-cccc-cccccccccccc"],
  );
  assert(Number(rows[0].total_kobo) === 5001, `0.5 x 10001 = ${rows[0].total_kobo}, expected 5001`);
});

await check("snapshot survives product rename + reprice", async () => {
  await asUser(
    userA,
    "update public.products set name = 'Coke (new)', selling_price_kobo = 200000 where id = $1",
    [bottleId],
  );
  const { rows } = await asUser(userA, "select * from public.sales where id = $1", [sale1.id]);
  assert(rows[0].product_name_snapshot === "Coca-Cola 50cl", "snapshot name changed");
  assert(Number(rows[0].unit_price_kobo_snapshot) === 150000, "snapshot price changed");
  assert(Number(rows[0].total_kobo) === 450000, "historical total changed");
});

await check("direct sales insert with tampered total is denied", async () => {
  await expectError(
    asUser(
      userA,
      `insert into public.sales (business_id, product_id, product_name_snapshot, unit_snapshot,
         unit_price_kobo_snapshot, quantity, total_kobo, idempotency_key, created_by)
       values ($1, $2, 'Fake', 'bottle', 150000, 3, 1, gen_random_uuid(), $3)`,
      [businessA, bottleId, userA],
    ),
    /permission denied/,
    "direct sales insert",
  );
});

await check("direct sales update/delete are denied", async () => {
  await expectError(
    asUser(userA, "update public.sales set total_kobo = 1 where id = $1", [sale1.id]),
    /permission denied/,
    "direct sales update",
  );
  await expectError(
    asUser(userA, "delete from public.sales where id = $1", [sale1.id]),
    /permission denied/,
    "direct sales delete",
  );
});

await check("other business cannot record a sale for A's product", async () => {
  await expectError(
    asUser(userB, "select * from public.record_sale($1, 1, $2)", [bottleId, "dddddddd-dddd-dddd-dddd-dddddddddddd"]),
    /product_not_found/,
    "cross-business record_sale",
  );
});

await check("other business cannot see A's sales", async () => {
  const { rows } = await asUser(userB, "select * from public.sales");
  assert(rows.length === 0, `B saw ${rows.length} of A's sales`);
});

await check("invalid quantities are rejected", async () => {
  await expectError(
    asUser(userA, "select * from public.record_sale($1, 1.5, gen_random_uuid())", [bottleId]),
    /invalid_quantity_precision/,
    "1.5 bottles",
  );
  await expectError(
    asUser(userA, "select * from public.record_sale($1, 0.0001, gen_random_uuid())", [riceId]),
    /invalid_quantity_precision/,
    "0.0001 kg (4dp)",
  );
  await expectError(
    asUser(userA, "select * from public.record_sale($1, 0, gen_random_uuid())", [bottleId]),
    /invalid_quantity/,
    "zero quantity",
  );
  await expectError(
    asUser(userA, "select * from public.record_sale($1, -2, gen_random_uuid())", [bottleId]),
    /invalid_quantity/,
    "negative quantity",
  );
});

await check("future-dated sale is rejected; backdated sale is accepted", async () => {
  await expectError(
    asUser(
      userA,
      "select * from public.record_sale($1, 1, gen_random_uuid(), now() + interval '1 day')",
      [bottleId],
    ),
    /future_dated_sale/,
    "future sale",
  );
  const { rows } = await asUser(
    userA,
    "select * from public.record_sale($1, 1, gen_random_uuid(), now() - interval '2 days')",
    [bottleId],
  );
  assert(rows[0].id, "backdated sale not recorded");
});

await check("inactive product cannot be sold; idempotent retry still returns original", async () => {
  await asUser(userA, "update public.products set is_active = false where id = $1", [riceId]);
  await expectError(
    asUser(userA, "select * from public.record_sale($1, 1, gen_random_uuid())", [riceId]),
    /product_not_active/,
    "inactive product sale",
  );
  const retry = await asUser(userA, "select * from public.record_sale($1, 3, $2)", [bottleId, key1]);
  assert(retry.rows[0].id === sale1.id, "retry after changes did not return original");
});

// ---------------------------------------------------------------- voiding
console.log("\nvoid_sale()");
await check("void requires a reason", async () => {
  await expectError(
    asUser(userA, "select * from public.void_sale($1, '  ')", [sale1.id]),
    /void_reason_required/,
    "empty void reason",
  );
});

await check("other business cannot void A's sale", async () => {
  await expectError(
    asUser(userB, "select * from public.void_sale($1, 'not mine')", [sale1.id]),
    /sale_not_found/,
    "cross-business void",
  );
});

await check("void preserves the record and stamps void fields", async () => {
  const { rows } = await asUser(userA, "select * from public.void_sale($1, 'Wrong quantity entered')", [sale1.id]);
  assert(rows[0].voided_at !== null, "voided_at not set");
  assert(rows[0].voided_by === userA, "voided_by wrong");
  assert(rows[0].void_reason === "Wrong quantity entered", "void_reason wrong");
  assert(Number(rows[0].total_kobo) === 450000, "original total not preserved");
});

await check("repeated voiding is rejected", async () => {
  await expectError(
    asUser(userA, "select * from public.void_sale($1, 'again')", [sale1.id]),
    /sale_already_voided/,
    "second void",
  );
});

await check("voided sale is excluded from revenue summary", async () => {
  const { rows } = await asUser(
    userA,
    `select coalesce(sum(total_kobo), 0)::bigint as revenue, count(*)::int as n
     from public.sales where voided_at is null`,
  );
  // Non-voided: rice 150000 + oil 5001 + backdated bottle 200000 (new price)
  assert(Number(rows[0].revenue) === 355001, `revenue ${rows[0].revenue} != 355001`);
  assert(rows[0].n === 3, `expected 3 non-voided sales, got ${rows[0].n}`);
});

// ---------------------------------------------------------------- storage
console.log("\nStorage policies");
await check("owner can upload into own business folder", async () => {
  await asUser(
    userA,
    "insert into storage.objects (bucket_id, name) values ('product-images', $1)",
    [`${businessA}/products/test.webp`],
  );
});

await check("other business cannot see or write into A's folder", async () => {
  const { rows } = await asUser(userB, "select * from storage.objects");
  assert(rows.length === 0, "B saw A's image objects");
  await expectError(
    asUser(
      userB,
      "insert into storage.objects (bucket_id, name) values ('product-images', $1)",
      [`${businessA}/products/intruder.webp`],
    ),
    /row-level security/,
    "cross-business storage insert",
  );
});

await check("malformed storage path is rejected", async () => {
  await expectError(
    asUser(
      userA,
      "insert into storage.objects (bucket_id, name) values ('product-images', 'not-a-uuid/products/x.webp')",
    ),
    /row-level security/,
    "malformed storage path",
  );
});

await check("bucket is private with image-only mime types", async () => {
  const { rows } = await db.query("select * from storage.buckets where id = 'product-images'");
  assert(rows[0].public === false, "bucket is public");
  assert(rows[0].allowed_mime_types.includes("image/webp"), "webp not allowed");
});

console.log("\nConcurrent onboarding guard");
await check("unique index rejects a second owner membership even bypassing create_business", async () => {
  const other = await db.query(
    "insert into public.businesses (name) values ('Bypass attempt') returning id",
  );
  await expectError(
    db.query(
      "insert into public.business_members (business_id, user_id, role) values ($1, $2, 'owner')",
      [other.rows[0].id, userA],
    ),
    /duplicate key|unique/i,
    "second owner membership insert",
  );
  await db.query("delete from public.businesses where id = $1", [other.rows[0].id]);
});

console.log("\nStorage security (extended)");
await check("other business cannot update or delete A's images", async () => {
  const upd = await asUser(
    userB,
    "update storage.objects set name = $1 where bucket_id = 'product-images'",
    [`${businessB}/products/stolen.webp`],
  );
  assert(upd.affectedRows === 0, "B updated A's image object");
  const del = await asUser(
    userB,
    "delete from storage.objects where bucket_id = 'product-images'",
  );
  assert(del.affectedRows === 0, "B deleted A's image object");
  const { rows } = await asUser(userA, "select name from storage.objects");
  assert(rows.length === 1 && rows[0].name.endsWith("test.webp"), "A's image missing/renamed");
});

await check("unauthenticated users cannot access private images", async () => {
  await expectError(asAnon("select * from storage.objects"), /permission denied/, "anon storage select");
  await expectError(
    asAnon("insert into storage.objects (bucket_id, name) values ('product-images', $1)", [
      `${businessA}/products/anon.webp`,
    ]),
    /permission denied/,
    "anon storage insert",
  );
});

await check("owner can update and delete own images", async () => {
  const upd = await asUser(
    userA,
    "update storage.objects set name = $1 where bucket_id = 'product-images'",
    [`${businessA}/products/renamed.webp`],
  );
  assert(upd.affectedRows === 1, "owner could not rename own image");
  const del = await asUser(
    userA,
    "delete from storage.objects where bucket_id = 'product-images'",
  );
  assert(del.affectedRows === 1, "owner could not delete own image");
});

// ---------------------------------------------------------------- summary
console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) {
  console.log("\nFailures:");
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
