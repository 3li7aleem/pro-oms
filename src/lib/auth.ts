import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { createAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  hasPermission,
  type PermissionAction,
  type PermissionMatrix,
  type PermissionModule,
  type SessionUser,
} from "@/types/permissions";

export const SESSION_COOKIE_NAME = "oms_session";
export const LOCK_COOKIE_NAME = "oms_locked";
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MINUTES = 15;

function getAuthSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET || "dev-only-fallback-secret-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

export async function hashPin(pin: string): Promise<string> {
  const normalized = pin.trim();
  return bcrypt.hash(normalized, 10);
}

export async function verifyPin(pin: string, pinHash: string): Promise<boolean> {
  if (!pin || !pinHash) return false;
  const normalized = pin.trim();
  return bcrypt.compare(normalized, pinHash);
}

export async function signSessionToken(payload: {
  sub: string;
  roleId: string;
  roleName: string;
}): Promise<string> {
  return new SignJWT({
    sub: payload.sub,
    roleId: payload.roleId,
    roleName: payload.roleName,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getAuthSecret());
}

export async function verifySessionToken(
  token: string
): Promise<{ sub: string; roleId: string; roleName: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    if (!payload.sub) return null;
    return {
      sub: String(payload.sub),
      roleId: String(payload.roleId || ""),
      roleName: String(payload.roleName || ""),
    };
  } catch {
    return null;
  }
}

export async function getClientIp(): Promise<string> {
  try {
    const h = await headers();
    const forwarded = h.get("x-forwarded-for");
    if (forwarded) return forwarded.split(",")[0].trim();
    return h.get("x-real-ip") || "unknown";
  } catch {
    return "unknown";
  }
}

export async function getSession(): Promise<{
  user: SessionUser | null;
  locked: boolean;
}> {
  if (!isSupabaseConfigured()) {
    return { user: null, locked: false };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return { user: null, locked: false };
  }

  const claims = await verifySessionToken(token);
  if (!claims) {
    return { user: null, locked: false };
  }

  const locked = cookieStore.get(LOCK_COOKIE_NAME)?.value === "1";

  const supabase = createAdminClient();
  const { data: userRow, error } = await supabase
    .from("users")
    .select("id, name, username, phone, role_id, active, avatar, language, roles(id, name, permissions)")
    .eq("id", claims.sub)
    .is("deleted_at", null)
    .single();

  if (error || !userRow || !userRow.active) {
    return { user: null, locked: false };
  }

  const roleObj = Array.isArray(userRow.roles) ? userRow.roles[0] : userRow.roles;
  const user: SessionUser = {
    id: userRow.id,
    name: userRow.name,
    username: userRow.username,
    phone: userRow.phone,
    roleId: userRow.role_id,
    roleName: roleObj?.name || claims.roleName,
    permissions: (roleObj?.permissions || {}) as PermissionMatrix,
    language: userRow.language || "ar",
    avatar: userRow.avatar,
  };

  return { user, locked };
}

export async function requireApiAuth(
  module?: PermissionModule,
  action?: PermissionAction
): Promise<
  | { ok: true; user: SessionUser }
  | { ok: false; status: 401 | 403 | 423; errorKey: string }
> {
  const { user, locked } = await getSession();
  if (!user) {
    return { ok: false, status: 401, errorKey: "errors.unauthorized" };
  }
  if (locked) {
    return { ok: false, status: 423, errorKey: "errors.sessionLocked" };
  }
  if (module && action && !hasPermission(user, module, action)) {
    return { ok: false, status: 403, errorKey: "errors.forbidden" };
  }
  return { ok: true, user };
}

export type PinLoginResult =
  | { ok: true; user: SessionUser; token: string }
  | {
      ok: false;
      code: "invalid_credentials" | "locked" | "inactive" | "invalid_pin_format";
      lockedUntil?: string;
      remainingAttempts?: number;
    };

export async function authenticateWithPin(
  identifier: string,
  pin: string,
  ip: string
): Promise<PinLoginResult> {
  const trimmedId = identifier.trim();
  const trimmedPin = pin.trim();

  if (!/^\d{6}$/.test(trimmedPin)) {
    return { ok: false, code: "invalid_pin_format" };
  }

  const supabase = createAdminClient();
  const now = new Date();

  // Check IP rate limit first
  const ipKey = `ip:${ip}`;
  const { data: ipLimit } = await supabase
    .from("login_rate_limits")
    .select("*")
    .eq("rate_key", ipKey)
    .maybeSingle();

  if (ipLimit?.locked_until && new Date(ipLimit.locked_until) > now) {
    return { ok: false, code: "locked", lockedUntil: ipLimit.locked_until };
  }

  // Look up user by username or phone
  const { data: userRow } = await supabase
    .from("users")
    .select("*, roles(id, name, permissions)")
    .or(`username.eq.${trimmedId},phone.eq.${trimmedId}`)
    .is("deleted_at", null)
    .maybeSingle();

  if (!userRow) {
    // Increment IP attempts for unknown username
    const nextIpAttempts = (ipLimit?.attempts || 0) + 1;
    const ipLockedUntil =
      nextIpAttempts >= MAX_FAILED_ATTEMPTS
        ? new Date(now.getTime() + LOCK_DURATION_MINUTES * 60_000).toISOString()
        : null;
    await supabase.from("login_rate_limits").upsert(
      {
        rate_key: ipKey,
        attempts: nextIpAttempts,
        locked_until: ipLockedUntil,
        updated_at: now.toISOString(),
      },
      { onConflict: "rate_key" }
    );
    if (ipLockedUntil) {
      return { ok: false, code: "locked", lockedUntil: ipLockedUntil };
    }
    return {
      ok: false,
      code: "invalid_credentials",
      remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - nextIpAttempts),
    };
  }

  if (!userRow.active) {
    return { ok: false, code: "inactive" };
  }

  if (userRow.locked_until && new Date(userRow.locked_until) > now) {
    return { ok: false, code: "locked", lockedUntil: userRow.locked_until };
  }

  // Verify PIN: if valid, NEVER count as failed attempt and reset counters!
  const isValid = await verifyPin(trimmedPin, userRow.pin_hash);
  if (isValid) {
    await Promise.all([
      supabase
        .from("users")
        .update({ failed_pin_attempts: 0, locked_until: null })
        .eq("id", userRow.id),
      supabase
        .from("login_rate_limits")
        .upsert(
          { rate_key: ipKey, attempts: 0, locked_until: null, updated_at: now.toISOString() },
          { onConflict: "rate_key" }
        ),
    ]);

    const roleObj = Array.isArray(userRow.roles) ? userRow.roles[0] : userRow.roles;
    const sessionUser: SessionUser = {
      id: userRow.id,
      name: userRow.name,
      username: userRow.username,
      phone: userRow.phone,
      roleId: userRow.role_id,
      roleName: roleObj?.name || "viewer",
      permissions: (roleObj?.permissions || {}) as PermissionMatrix,
      language: userRow.language || "ar",
      avatar: userRow.avatar,
    };

    const token = await signSessionToken({
      sub: sessionUser.id,
      roleId: sessionUser.roleId,
      roleName: sessionUser.roleName,
    });

    return { ok: true, user: sessionUser, token };
  }

  // PIN was invalid: increment user & IP failed attempts
  const nextUserAttempts = (userRow.failed_pin_attempts || 0) + 1;
  const userLockedUntil =
    nextUserAttempts >= MAX_FAILED_ATTEMPTS
      ? new Date(now.getTime() + LOCK_DURATION_MINUTES * 60_000).toISOString()
      : null;

  const nextIpAttempts = (ipLimit?.attempts || 0) + 1;
  const ipLockedUntil =
    nextIpAttempts >= MAX_FAILED_ATTEMPTS
      ? new Date(now.getTime() + LOCK_DURATION_MINUTES * 60_000).toISOString()
      : null;

  await Promise.all([
    supabase
      .from("users")
      .update({
        failed_pin_attempts: nextUserAttempts,
        locked_until: userLockedUntil,
      })
      .eq("id", userRow.id),
    supabase.from("login_rate_limits").upsert(
      {
        rate_key: ipKey,
        attempts: nextIpAttempts,
        locked_until: ipLockedUntil,
        updated_at: now.toISOString(),
      },
      { onConflict: "rate_key" }
    ),
  ]);

  if (userLockedUntil || ipLockedUntil) {
    return {
      ok: false,
      code: "locked",
      lockedUntil: userLockedUntil || ipLockedUntil || undefined,
    };
  }

  return {
    ok: false,
    code: "invalid_credentials",
    remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - nextUserAttempts),
  };
}
