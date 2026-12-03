import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession, LOCK_COOKIE_NAME, verifyPin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

const schema = z.object({ pin: z.string().regex(/^\d{6}$/) });

export async function POST(req: NextRequest) {
  try {
    const { user } = await getSession();
    if (!user) {
      return NextResponse.json({ errorKey: "errors.unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ errorKey: "auth.invalidPinFormat" }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: userRow } = await supabase
      .from("users")
      .select("pin_hash")
      .eq("id", user.id)
      .single();

    if (!userRow || !(await verifyPin(parsed.data.pin, userRow.pin_hash))) {
      return NextResponse.json({ errorKey: "auth.invalidCredentials" }, { status: 401 });
    }

    const res = NextResponse.json({ ok: true });
    res.cookies.delete(LOCK_COOKIE_NAME);
    return res;
  } catch {
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
}
