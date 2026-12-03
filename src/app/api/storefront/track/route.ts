import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const number = req.nextUrl.searchParams.get("number")?.trim() || "";
  const phone = req.nextUrl.searchParams.get("phone")?.trim() || "";
  if (!number || !phone) {
    return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
  }

  const supabase = createAdminClient();

  const { data: order } = await supabase
    .from("orders")
    .select("number, status, total, created_at, customer_phone, customers(phone)")
    .ilike("number", number)
    .is("deleted_at", null)
    .maybeSingle();

  if (order) {
    const custPhone =
      order.customer_phone ||
      (Array.isArray(order.customers) ? order.customers[0]?.phone : (order.customers as { phone?: string } | null)?.phone) ||
      "";
    if (custPhone.replace(/\D/g, "").endsWith(phone.replace(/\D/g, "").slice(-6))) {
      return NextResponse.json({
        type: "order",
        number: order.number,
        status: order.status,
        total: order.total,
        created_at: order.created_at,
      });
    }
  }

  const { data: repair } = await supabase
    .from("repair_tickets")
    .select("number, status, device_type, expected_date, customer_phone_text, customers(phone)")
    .ilike("number", number)
    .is("deleted_at", null)
    .maybeSingle();

  if (repair) {
    const custPhone =
      repair.customer_phone_text ||
      (Array.isArray(repair.customers) ? repair.customers[0]?.phone : (repair.customers as { phone?: string } | null)?.phone) ||
      "";
    if (custPhone.replace(/\D/g, "").endsWith(phone.replace(/\D/g, "").slice(-6))) {
      return NextResponse.json({
        type: "repair",
        number: repair.number,
        status: repair.status,
        device_type: repair.device_type,
        expected_date: repair.expected_date,
      });
    }
  }

  return NextResponse.json({ errorKey: "errors.notFound" }, { status: 404 });
}
