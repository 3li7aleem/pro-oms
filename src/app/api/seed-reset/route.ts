import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { runSeed } from "@/db/seed";
import { invalidateSettingsCache } from "@/lib/settings";

export async function POST() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Disabled in production" }, { status: 403 });
  }
  const auth = await requireApiAuth("settings", "edit");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const creds = await runSeed();
  invalidateSettingsCache();
  return NextResponse.json({ ok: true, generatedCredentials: creds });
}
