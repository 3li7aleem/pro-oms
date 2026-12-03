import { NextResponse } from "next/server";
import { getSession, LOCK_COOKIE_NAME } from "@/lib/auth";

export async function POST() {
  const { user } = await getSession();
  if (!user) {
    return NextResponse.json({ errorKey: "errors.unauthorized" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(LOCK_COOKIE_NAME, "1", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
  return res;
}
