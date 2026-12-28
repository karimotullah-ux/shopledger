import { NextResponse } from "next/server";

/** Foundation health check only — no user-facing screens in Step 0. */
export function GET() {
  return NextResponse.json({ status: "ok", service: "shopledger" });
}
