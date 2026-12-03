import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, requireApiAuth } from "@/lib/auth";
import { getAppSettings, updateSettingsSection } from "@/lib/settings";
import { logAudit } from "@/lib/audit";
import type { AppSettings } from "@/types/settings";

const updateSchema = z.object({
  key: z.enum([
    "business",
    "theme",
    "localization",
    "currency",
    "documents",
    "modules",
    "storefront",
    "notifications",
    "security",
  ]),
  value: z.record(z.string(), z.unknown()),
});

export async function GET() {
  const settings = await getAppSettings();
  return NextResponse.json({ settings });
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth("settings", "edit");
  if (!auth.ok) {
    return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errorKey: "errors.validationError", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const beforeSettings = await getAppSettings();
    const key = parsed.data.key as keyof AppSettings;
    const before = beforeSettings[key];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updated = await updateSettingsSection(key, parsed.data.value as any, auth.user.id);

    await logAudit({
      userId: auth.user.id,
      action: "update_settings",
      entity: "settings",
      before,
      after: updated[key],
      ip: await getClientIp(),
    });

    return NextResponse.json({ ok: true, settings: updated });
  } catch (err) {
    console.error("Update settings error:", err);
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
}
