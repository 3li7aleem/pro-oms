import { describe, it, expect } from "vitest";
import { calculateDocumentTotals, formatDocumentNumber, roundMoney } from "../money";
import { hasPermission, DEFAULT_ROLE_PERMISSIONS, canViewCost, canViewProfit } from "../../types/permissions";
import { sanitizeForUser } from "../utils";
import { hashPin, verifyPin } from "../auth";

describe("Money & Totals", () => {
  it("calculates VAT-excluded totals with 3 decimals accurately", () => {
    const res = calculateDocumentTotals(
      [{ qty: 2, unitPrice: 10.5, discount: 1 }],
      0,
      { decimals: 3, vatPercent: 10, vatEnabled: true, pricesIncludeVat: false, roundingRule: "half_up" }
    );
    expect(res.subtotal).toBe(21);
    expect(res.lineDiscountTotal).toBe(1);
    expect(res.taxableAmount).toBe(20);
    expect(res.vatAmount).toBe(2);
    expect(res.total).toBe(22);
  });

  it("calculates VAT-included totals accurately", () => {
    const res = calculateDocumentTotals(
      [{ qty: 1, unitPrice: 110 }],
      0,
      { decimals: 2, vatPercent: 10, vatEnabled: true, pricesIncludeVat: true, roundingRule: "half_up" }
    );
    expect(res.taxableAmount).toBe(100);
    expect(res.vatAmount).toBe(10);
    expect(res.total).toBe(110);
  });

  it("rounds money without floating point drift", () => {
    expect(roundMoney(1.005, 2, "half_up")).toBe(1.01);
    expect(roundMoney(12.3456, 3, "half_up")).toBe(12.346);
  });

  it("formats document numbers with year placeholder", () => {
    const num = formatDocumentNumber("QT-{YYYY}-", 42, new Date("2026-05-01T00:00:00Z"));
    expect(num).toBe("QT-2026-0042");
  });
});

describe("Permissions & Sanitization", () => {
  const seller = { roleName: "seller", permissions: DEFAULT_ROLE_PERMISSIONS.seller };
  const admin = { roleName: "admin", permissions: DEFAULT_ROLE_PERMISSIONS.admin };

  it("denies cost, profit, and delete for sellers", () => {
    expect(canViewCost(seller)).toBe(false);
    expect(canViewProfit(seller)).toBe(false);
    expect(hasPermission(seller, "orders", "delete")).toBe(false);
    expect(hasPermission(seller, "orders", "view_all")).toBe(false);
    expect(hasPermission(seller, "pos", "create")).toBe(true);
  });

  it("strips cost and profit fields recursively for sellers", () => {
    const payload = {
      id: "1",
      price: 50,
      cost: 25,
      profit: 25,
      items: [{ name: "Kettle", unit_price: 50, cost_snapshot: 25, margin: 50 }],
    };
    const sanitizedSeller = sanitizeForUser(payload, seller);
    expect(sanitizedSeller.cost).toBeUndefined();
    expect(sanitizedSeller.profit).toBeUndefined();
    expect(sanitizedSeller.items[0].cost_snapshot).toBeUndefined();
    expect(sanitizedSeller.items[0].margin).toBeUndefined();
    expect(sanitizedSeller.price).toBe(50);

    const sanitizedAdmin = sanitizeForUser(payload, admin);
    expect(sanitizedAdmin.cost).toBe(25);
    expect(sanitizedAdmin.profit).toBe(25);
  });
});

describe("PIN Hashing", () => {
  it("verifies a valid 6-digit PIN and rejects a wrong PIN", async () => {
    const hash = await hashPin("123456");
    expect(await verifyPin("123456", hash)).toBe(true);
    expect(await verifyPin("654321", hash)).toBe(false);
  });
});
