import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { LOCALE_COOKIE_NAME } from "@/lib/i18n";

const schema = z.object({ locale: z.string().min(2).max(10) });

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid locale" }, { status: 400 });
    }
    const res = NextResponse.json({ ok: true, locale: parsed.data.locale });
    res.cookies.set(LOCALE_COOKIE_NAME, parsed.data.locale, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
