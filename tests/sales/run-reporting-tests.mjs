import assert from "node:assert/strict";
import {
  groupByLagosDay,
  lagosDayKey,
  monthRange,
  perDayBreakdown,
  summarize,
  todayRange,
  weekRange,
} from "../../src/lib/sales/reporting.ts";

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`ok - ${name}`);
}

function sale(soldAt, totalKobo, voidedAt = null) {
  return {
    id: soldAt + totalKobo,
    productName: "Rice",
    unit: "pack",
    unitPriceKobo: totalKobo,
    quantity: 1,
    totalKobo,
    soldAt,
    voidedAt,
    voidReason: voidedAt ? "mistake" : null,
  };
}

// 2026-12-30 is a Wednesday. Lagos midnight = 23:00 UTC previous day.
const wednesdayNoonLagos = new Date("2026-12-30T11:00:00Z"); // 12:00 Lagos

check("Lagos day key flips at 23:00 UTC, not midnight UTC", () => {
  assert.equal(lagosDayKey("2026-12-30T22:59:59Z"), "2026-12-30");
  assert.equal(lagosDayKey("2026-12-30T23:00:00Z"), "2026-12-31");
});

check("today range is Lagos midnight to Lagos midnight", () => {
  const range = todayRange(wednesdayNoonLagos);
  assert.equal(range.start.toISOString(), "2026-12-29T23:00:00.000Z");
  assert.equal(range.end.toISOString(), "2026-12-30T23:00:00.000Z");
});

check("week range starts Monday Lagos", () => {
  const range = weekRange(wednesdayNoonLagos);
  // Monday 2026-12-28 Lagos midnight = 2026-12-27T23:00Z
  assert.equal(range.start.toISOString(), "2026-12-27T23:00:00.000Z");
  assert.equal(range.end.toISOString(), "2027-01-03T23:00:00.000Z");
});

check("month range covers December Lagos exactly", () => {
  const range = monthRange(wednesdayNoonLagos);
  assert.equal(range.start.toISOString(), "2026-11-30T23:00:00.000Z");
  assert.equal(range.end.toISOString(), "2026-12-31T23:00:00.000Z");
});

check("summary excludes voided and out-of-range sales", () => {
  const sales = [
    sale("2026-12-30T08:00:00Z", 50000),
    sale("2026-12-30T09:00:00Z", 30000, "2026-12-30T10:00:00Z"),
    sale("2026-12-29T08:00:00Z", 90000),
  ];
  const today = summarize(sales, todayRange(wednesdayNoonLagos));
  assert.equal(today.revenueKobo, 50000);
  assert.equal(today.transactions, 1);
  const week = summarize(sales, weekRange(wednesdayNoonLagos));
  assert.equal(week.revenueKobo, 140000);
  assert.equal(week.transactions, 2);
});

check("sale at exactly Lagos midnight belongs to the new day", () => {
  const sales = [sale("2026-12-29T23:00:00Z", 10000)];
  const today = summarize(sales, todayRange(wednesdayNoonLagos));
  assert.equal(today.transactions, 1);
  const yesterday = summarize(
    sales,
    todayRange(new Date("2026-12-29T11:00:00Z")),
  );
  assert.equal(yesterday.transactions, 0);
});

check("grouping by Lagos day with void excluded from day total", () => {
  const groups = groupByLagosDay([
    sale("2026-12-30T08:00:00Z", 50000),
    sale("2026-12-30T09:00:00Z", 30000, "2026-12-30T10:00:00Z"),
    sale("2026-12-29T08:00:00Z", 90000),
  ]);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].dayKey, "2026-12-30");
  assert.equal(groups[0].summary.revenueKobo, 50000);
  assert.equal(groups[0].sales.length, 2); // voided stays visible
});

check("per-day breakdown returns 7 Lagos days oldest first", () => {
  const breakdown = perDayBreakdown(
    [sale("2026-12-30T08:00:00Z", 50000)],
    7,
    wednesdayNoonLagos,
  );
  assert.equal(breakdown.length, 7);
  assert.equal(breakdown[0].dayKey, "2026-12-24");
  assert.equal(breakdown[6].dayKey, "2026-12-30");
  assert.equal(breakdown[6].summary.revenueKobo, 50000);
  assert.equal(breakdown[0].summary.revenueKobo, 0);
});

console.log(`\nReporting tests: ${passed} passed, 0 failed`);
