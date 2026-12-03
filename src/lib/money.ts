import type { CurrencySettings, LocalizationSettings } from "@/types/settings";

export function roundMoney(
  amount: number,
  decimals: 0 | 2 | 3,
  rule: CurrencySettings["roundingRule"] = "half_up"
): number {
  const scaled = Number(`${amount}e${decimals}`);
  let rounded: number;
  if (rule === "floor") {
    rounded = Math.floor(scaled);
  } else if (rule === "ceil") {
    rounded = Math.ceil(scaled);
  } else {
    rounded = Math.round(scaled);
  }
  return Number(`${rounded}e-${decimals}`);
}

export function toSubunits(amount: number, decimals: 0 | 2 | 3): number {
  const factor = Math.pow(10, decimals);
  return Math.round((amount + Number.EPSILON) * factor);
}

export function fromSubunits(subunits: number, decimals: 0 | 2 | 3): number {
  const factor = Math.pow(10, decimals);
  return subunits / factor;
}

export function formatMoney(
  amount: number,
  currency: Pick<CurrencySettings, "symbol" | "symbolPosition" | "decimals" | "roundingRule">,
  localization?: Pick<LocalizationSettings, "numberSystem">,
  locale = "en"
): string {
  const rounded = roundMoney(Number(amount) || 0, currency.decimals, currency.roundingRule);
  const numberingSystem = localization?.numberSystem === "arab" ? "arab" : "latn";
  const intlLocale = locale === "ar" ? `ar-BH-u-nu-${numberingSystem}` : `en-US-u-nu-${numberingSystem}`;

  const formattedNum = new Intl.NumberFormat(intlLocale, {
    minimumFractionDigits: currency.decimals,
    maximumFractionDigits: currency.decimals,
  }).format(rounded);

  return currency.symbolPosition === "before"
    ? `${currency.symbol} ${formattedNum}`
    : `${formattedNum} ${currency.symbol}`;
}

export function formatDate(
  dateInput: string | Date | null | undefined,
  localization: Pick<LocalizationSettings, "dateFormat" | "timezone" | "numberSystem">,
  locale = "en"
): string {
  if (!dateInput) return "";
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "";

  const numberingSystem = localization.numberSystem === "arab" ? "arab" : "latn";
  const intlLocale = locale === "ar" ? `ar-BH-u-nu-${numberingSystem}` : `en-GB-u-nu-${numberingSystem}`;

  return new Intl.DateTimeFormat(intlLocale, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: localization.timezone || "UTC",
  }).format(d);
}

export interface LineItemInput {
  qty: number;
  unitPrice: number;
  discount?: number;
  taxRate?: number;
}

export interface DocumentTotalsResult {
  subtotal: number;
  lineDiscountTotal: number;
  orderDiscount: number;
  taxableAmount: number;
  vatAmount: number;
  total: number;
}

export function calculateDocumentTotals(
  items: LineItemInput[],
  orderDiscount: number,
  currency: Pick<CurrencySettings, "decimals" | "vatPercent" | "vatEnabled" | "pricesIncludeVat" | "roundingRule">,
  overrideVatPercent?: number
): DocumentTotalsResult {
  const factor = Math.pow(10, currency.decimals);
  let subtotalSub = 0;
  let lineDiscountSub = 0;

  for (const item of items) {
    const qty = Number(item.qty) || 0;
    const priceSub = Math.round((Number(item.unitPrice) || 0) * factor);
    const discSub = Math.round((Number(item.discount) || 0) * factor);
    subtotalSub += Math.round(qty * priceSub);
    lineDiscountSub += discSub;
  }

  const orderDiscSub = Math.round((Number(orderDiscount) || 0) * factor);
  const netBeforeVatSub = Math.max(0, subtotalSub - lineDiscountSub - orderDiscSub);

  const effectiveVat = currency.vatEnabled
    ? overrideVatPercent !== undefined
      ? overrideVatPercent
      : currency.vatPercent
    : 0;

  let taxableSub = netBeforeVatSub;
  let vatSub = 0;
  let totalSub = netBeforeVatSub;

  if (effectiveVat > 0) {
    if (currency.pricesIncludeVat) {
      taxableSub = Math.round(netBeforeVatSub / (1 + effectiveVat / 100));
      vatSub = netBeforeVatSub - taxableSub;
      totalSub = netBeforeVatSub;
    } else {
      vatSub = Math.round((netBeforeVatSub * effectiveVat) / 100);
      totalSub = netBeforeVatSub + vatSub;
    }
  }

  return {
    subtotal: subtotalSub / factor,
    lineDiscountTotal: lineDiscountSub / factor,
    orderDiscount: orderDiscSub / factor,
    taxableAmount: taxableSub / factor,
    vatAmount: vatSub / factor,
    total: totalSub / factor,
  };
}

export function formatDocumentNumber(prefix: string, seq: number, date = new Date()): string {
  const yyyy = String(date.getFullYear());
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const resolvedPrefix = prefix
    .replace(/\{YYYY\}/g, yyyy)
    .replace(/\{MM\}/g, mm)
    .replace(/\{DD\}/g, dd);
  return `${resolvedPrefix}${String(seq).padStart(4, "0")}`;
}
