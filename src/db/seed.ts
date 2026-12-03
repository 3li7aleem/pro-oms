import crypto from "crypto";
import { createAdminClient } from "../lib/supabase/server";
import { hashPin } from "../lib/auth";
import { DEFAULT_SETTINGS } from "../types/settings";
import { DEFAULT_ROLE_PERMISSIONS } from "../types/permissions";
import { WHATSAPP_SEED_TEMPLATES } from "./whatsapp-templates-seed";

function generateRandomPin(): string {
  return String(crypto.randomInt(100000, 999999));
}

export async function runSeed() {
  const supabase = createAdminClient();

  // 1. Seed Settings
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    const { error } = await supabase
      .from("settings")
      .upsert({ key, value }, { onConflict: "key" });
    if (error) throw new Error(`Settings seed failed (did you run SQL migrations?): ${error.message}`);
  }

  // 2. Seed Roles
  const roleDefs = [
    { name: "admin", label_i18n: { en: "Administrator", ar: "مدير النظام" }, is_system: true },
    { name: "manager", label_i18n: { en: "Manager", ar: "مدير" }, is_system: true },
    { name: "seller", label_i18n: { en: "Seller / Cashier", ar: "بائع / كاشير" }, is_system: true },
    { name: "technician", label_i18n: { en: "Technician", ar: "فني صيانة" }, is_system: true },
    { name: "viewer", label_i18n: { en: "Viewer", ar: "مشاهد" }, is_system: true },
  ];

  const roleMap = new Map<string, string>();
  for (const r of roleDefs) {
    const { data } = await supabase
      .from("roles")
      .upsert(
        {
          name: r.name,
          label_i18n: r.label_i18n,
          permissions: DEFAULT_ROLE_PERMISSIONS[r.name] || {},
          is_system: r.is_system,
        },
        { onConflict: "name" }
      )
      .select("id, name")
      .single();
    if (data) roleMap.set(data.name, data.id);
  }

  // 3. Seed Users with random 6-digit PINs printed once to console
  const userDefs = [
    { username: "admin", name: "System Admin", role: "admin", language: "en" },
    { username: "manager", name: "Store Manager", role: "manager", language: "ar" },
    { username: "seller", name: "Cashier Seller", role: "seller", language: "ar" },
    { username: "tech", name: "Repair Technician", role: "technician", language: "ar" },
    { username: "viewer", name: "Read-Only Viewer", role: "viewer", language: "en" },
  ];

  const generatedCredentials: Array<{ username: string; role: string; pin: string }> = [];
  for (const u of userDefs) {
    const roleId = roleMap.get(u.role);
    if (!roleId) continue;

    const { data: existing } = await supabase
      .from("users")
      .select("id")
      .eq("username", u.username)
      .maybeSingle();

    if (!existing) {
      const pin = generateRandomPin();
      const pin_hash = await hashPin(pin);
      await supabase.from("users").insert({
        name: u.name,
        username: u.username,
        role_id: roleId,
        pin_hash,
        active: true,
        language: u.language,
      });
      generatedCredentials.push({ username: u.username, role: u.role, pin });
    }
  }

  // 4. Seed Categories
  const { data: existingCats } = await supabase.from("categories").select("id").limit(1);
  let catIds: string[] = [];
  if (!existingCats || existingCats.length === 0) {
    const { data: cats } = await supabase
      .from("categories")
      .insert([
        { name_i18n: { en: "Kitchen Appliances", ar: "أجهزة المطبخ" }, sort: 1 },
        { name_i18n: { en: "Home Hardware", ar: "أدوات ومستلزمات منزلية" }, sort: 2 },
        { name_i18n: { en: "Furniture", ar: "أثاث" }, sort: 3 },
      ])
      .select("id");
    catIds = (cats || []).map((c) => c.id);
  } else {
    const { data: cats } = await supabase.from("categories").select("id");
    catIds = (cats || []).map((c) => c.id);
  }

  // 5. Seed Neutral Demo Products
  const sampleProducts = [
    {
      sku: "APP-1001",
      barcode: "6291000100011",
      name_i18n: { en: "Stainless Steel Kettle 1.7L", ar: "غلاية مياه ستانلس ستيل 1.7 لتر" },
      description_i18n: { en: "Fast boil electric kettle with auto shut-off.", ar: "غلاية كهربائية سريعة مع إيقاف تلقائي." },
      category_id: catIds[0] || null,
      brand: "Generic",
      price: 14.5,
      cost: 8.2,
      stock_qty: 25,
      min_stock: 5,
    },
    {
      sku: "APP-1002",
      barcode: "6291000100028",
      name_i18n: { en: "Countertop Blender 800W", ar: "خلاط كهربائي 800 واط" },
      description_i18n: { en: "Multi-speed glass jar blender.", ar: "خلاط بوعاء زجاجي متعدد السرعات." },
      category_id: catIds[0] || null,
      brand: "Generic",
      price: 29.9,
      cost: 17.5,
      stock_qty: 12,
      min_stock: 4,
    },
    {
      sku: "HDW-2001",
      barcode: "6291000200018",
      name_i18n: { en: "Pull-Out Kitchen Mixer Tap", ar: "خلاط مغسلة مطبخ قابل للسحب" },
      description_i18n: { en: "Brushed nickel swivel faucet.", ar: "صنبور مطبخ دوار بلون نيكل مطفي." },
      category_id: catIds[1] || null,
      brand: "Generic",
      price: 38.0,
      cost: 21.0,
      stock_qty: 8,
      min_stock: 3,
    },
    {
      sku: "FUR-3001",
      barcode: "6291000300015",
      name_i18n: { en: "Compact Storage Cabinet", ar: "خزانة تخزين مدمجة" },
      description_i18n: { en: "Durable utility cabinet for home or kitchen.", ar: "خزانة عملية متينة للمنزل أو المطبخ." },
      category_id: catIds[2] || null,
      brand: "Generic",
      price: 65.0,
      cost: 40.0,
      stock_qty: 4,
      min_stock: 2,
    },
  ];

  for (const p of sampleProducts) {
    await supabase.from("products").upsert(p, { onConflict: "sku" });
  }

  // 6. Seed Sample Customers
  const { data: existingCust } = await supabase.from("customers").select("id").limit(1);
  if (!existingCust || existingCust.length === 0) {
    await supabase.from("customers").insert([
      {
        name: "Sample Customer 1",
        phone: "97333000001",
        type: "individual",
        flat: "12",
        building: "45",
        road: "120",
        block: "305",
        area: "Manama",
        loyalty_points: 120,
        whatsapp_opt_in: true,
      },
      {
        name: "Sample Trading Co.",
        phone: "97333000002",
        type: "company",
        building: "88",
        road: "40",
        block: "410",
        area: "Seef",
        loyalty_points: 450,
        whatsapp_opt_in: true,
      },
    ]);
  }

  // 7. Seed 36 WhatsApp Templates
  const { data: existingTpls } = await supabase.from("whatsapp_templates").select("id").limit(1);
  if (!existingTpls || existingTpls.length === 0) {
    await supabase.from("whatsapp_templates").insert(WHATSAPP_SEED_TEMPLATES);
  }

  return generatedCredentials;
}

if (require.main === module) {
  runSeed()
    .then((creds) => {
      console.log("\n=== SEED COMPLETE ===");
      if (creds.length > 0) {
        console.log("Generated Staff Credentials (printed once, not stored in plain text):");
        for (const c of creds) {
          console.log(`  username: ${c.username} | role: ${c.role} | PIN: ${c.pin}`);
        }
      } else {
        console.log("Users already existed; no new PINs generated.");
      }
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}
