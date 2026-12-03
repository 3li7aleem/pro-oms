import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  authenticateWithPin,
  getClientIp,
  LOCK_COOKIE_NAME,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const loginSchema = z.object({
  identifier: z.string().min(1),
  pin: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
    }

    const ip = await getClientIp();
    const result = await authenticateWithPin(parsed.data.identifier, parsed.data.pin, ip);

    if (!result.ok) {
      await logAudit({
        action: "failed_login",
        entity: "users",
        after: { identifier: parsed.data.identifier, code: result.code },
        ip,
      });

      const status = result.code === "locked" ? 429 : 401;
      return NextResponse.json(result, { status });
    }

    await logAudit({
      userId: result.user.id,
      action: "login",
      entity: "users",
      entityId: result.user.id,
      ip,
    });

    const res = NextResponse.json({ ok: true, user: result.user });
    res.cookies.set(SESSION_COOKIE_NAME, result.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    res.cookies.delete(LOCK_COOKIE_NAME);
    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
}
