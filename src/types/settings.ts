export type I18nText = Record<string, string>;

export interface BusinessSettings {
  name: I18nText;
  tagline: I18nText;
  logoLight: string;
  logoDark: string;
  favicon: string;
  phone: string;
  email: string;
  address: I18nText;
  vatNumber: string;
  workingHours: I18nText;
  whatsappNumber: string;
  socialLinks: {
    instagram?: string;
    facebook?: string;
    tiktok?: string;
    website?: string;
  };
}

export interface ThemeSettings {
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  sidebarColor: string;
  fontFamily: "cairo-inter" | "system";
  borderRadius: "0.5rem" | "0.75rem" | "1rem" | "1.25rem";
  defaultMode: "light" | "dark";
}

export interface LocalizationSettings {
  defaultLanguage: string;
  enabledLanguages: string[];
  rtlLanguages: string[];
  dateFormat: "DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD";
  timezone: string;
  firstDayOfWeek: 0 | 1 | 6;
  numberSystem: "latn" | "arab";
}

export interface CurrencySettings {
  code: string;
  symbol: string;
  symbolPosition: "before" | "after";
  decimals: 0 | 2 | 3;
  vatPercent: number;
  vatEnabled: boolean;
  pricesIncludeVat: boolean;
  roundingRule: "half_up" | "floor" | "ceil";
}

export interface DocumentSettings {
  invoicePrefix: string;
  invoiceNext: number;
  quotePrefix: string;
  quoteNext: number;
  orderPrefix: string;
  orderNext: number;
  repairPrefix: string;
  repairNext: number;
  receiptFooter: I18nText;
  quoteDefaultTerms: I18nText;
  quoteValidityDays: number;
  invoiceTerms: I18nText;
}

export interface ModulesSettings {
  pos: boolean;
  orders: boolean;
  quotes: boolean;
  requests: boolean;
  repairs: boolean;
  marketing: boolean;
  inventory: boolean;
  loyalty: boolean;
  storefront: boolean;
}

export interface StorefrontBanner {
  id: string;
  title: I18nText;
  subtitle: I18nText;
  image: string;
  link: string;
}

export interface StorefrontSettings {
  heroTitle: I18nText;
  heroSubtitle: I18nText;
  heroImage: string;
  heroCta: I18nText;
  featuredCategoryIds: string[];
  banners: StorefrontBanner[];
  footerText: I18nText;
  seoTitle: I18nText;
  seoDescription: I18nText;
  enableOnlineOrdering: boolean;
  enableRequestProduct: boolean;
  aboutText: I18nText;
  contactText: I18nText;
  termsText: I18nText;
  privacyText: I18nText;
  mapUrl: string;
}

export interface NotificationSettings {
  new_storefront_order: string[];
  new_request: string[];
  low_stock: string[];
  quote_expiring: string[];
  repair_ready: string[];
}

export interface SecuritySettings {
  autoLockMinutes: number;
  whatsappMaxRecipientsPerRun: number;
  whatsappThrottleMs: number;
}

export interface AppSettings {
  business: BusinessSettings;
  theme: ThemeSettings;
  localization: LocalizationSettings;
  currency: CurrencySettings;
  documents: DocumentSettings;
  modules: ModulesSettings;
  storefront: StorefrontSettings;
  notifications: NotificationSettings;
  security: SecuritySettings;
}

export const DEFAULT_SETTINGS: AppSettings = {
  business: {
    name: { en: "Sample Store", ar: "المتجر النموذجي" },
    tagline: {
      en: "Home Appliances, Kitchen Hardware & More",
      ar: "أجهزة منزلية، مستلزمات مطابخ والمزيد",
    },
    logoLight: "",
    logoDark: "",
    favicon: "",
    phone: "+973 1700 0000",
    email: "info@samplestore.example",
    address: {
      en: "Building 100, Road 10, Block 301, Manama",
      ar: "مبنى 100، طريق 10، مجمع 301، المنامة",
    },
    vatNumber: "VAT-000000000",
    workingHours: {
      en: "Sat - Thu: 9:00 AM - 9:00 PM",
      ar: "السبت - الخميس: 9:00 صباحاً - 9:00 مساءً",
    },
    whatsappNumber: "97317000000",
    socialLinks: {
      instagram: "",
      facebook: "",
      tiktok: "",
      website: "",
    },
  },
  theme: {
    primaryColor: "#14213D",
    accentColor: "#F59E0B",
    backgroundColor: "#F8FAFC",
    sidebarColor: "#0F172A",
    fontFamily: "cairo-inter",
    borderRadius: "1.25rem",
    defaultMode: "light",
  },
  localization: {
    defaultLanguage: "ar",
    enabledLanguages: ["ar", "en"],
    rtlLanguages: ["ar"],
    dateFormat: "DD/MM/YYYY",
    timezone: "Asia/Bahrain",
    firstDayOfWeek: 6,
    numberSystem: "latn",
  },
  currency: {
    code: "BHD",
    symbol: "BD",
    symbolPosition: "after",
    decimals: 3,
    vatPercent: 10,
    vatEnabled: true,
    pricesIncludeVat: false,
    roundingRule: "half_up",
  },
  documents: {
    invoicePrefix: "INV-",
    invoiceNext: 1001,
    quotePrefix: "QT-{YYYY}-",
    quoteNext: 1001,
    orderPrefix: "ORD-",
    orderNext: 1001,
    repairPrefix: "REP-",
    repairNext: 1001,
    receiptFooter: {
      en: "Thank you for your business! Goods sold can be exchanged within 7 days with original receipt.",
      ar: "شكراً لتسوقكم معنا! يمكن استبدال البضاعة خلال 7 أيام مع الفاتورة الأصلية.",
    },
    quoteDefaultTerms: {
      en: "1. Prices are valid for 14 days.\n2. 50% advance payment required on confirmation.",
      ar: "1. الأسعار صالحة لمدة 14 يوماً.\n2. يُطلب دفع 50% مقدماً عند التأكيد.",
    },
    quoteValidityDays: 14,
    invoiceTerms: {
      en: "Warranty applies as per manufacturer terms.",
      ar: "يسري الضمان حسب شروط الشركة المصنعة.",
    },
  },
  modules: {
    pos: true,
    orders: true,
    quotes: true,
    requests: true,
    repairs: true,
    marketing: true,
    inventory: true,
    loyalty: true,
    storefront: true,
  },
  storefront: {
    heroTitle: {
      en: "Modern Living & Kitchen Essentials",
      ar: "أساسيات المنزل العصري والمطابخ",
    },
    heroSubtitle: {
      en: "Quality appliances, hardware and furniture built to last.",
      ar: "أجهزة منزلية ومستلزمات مطابخ وأثاث بجودة عالية تدوم طويلاً.",
    },
    heroImage: "",
    heroCta: { en: "Shop Catalog", ar: "تصفح الكتالوج" },
    featuredCategoryIds: [],
    banners: [],
    footerText: {
      en: "All rights reserved.",
      ar: "جميع الحقوق محفوظة.",
    },
    seoTitle: { en: "Sample Store — Retail & Hardware", ar: "المتجر النموذجي — تجارة وتجهيزات" },
    seoDescription: {
      en: "Browse our catalog of home appliances, kitchen hardware, and furniture.",
      ar: "تصفح كتالوج الأجهزة المنزلية ومستلزمات المطابخ والأثاث.",
    },
    enableOnlineOrdering: true,
    enableRequestProduct: true,
    aboutText: {
      en: "We are a trusted retail and trading business offering quality home appliances, kitchen hardware, and furniture.",
      ar: "نحن متجر متخصص في توفير الأجهزة المنزلية ومستلزمات المطابخ والأثاث بأعلى جودة.",
    },
    contactText: {
      en: "Reach us by phone, email, or visit our showroom during working hours.",
      ar: "تواصل معنا عبر الهاتف أو البريد الإلكتروني أو تفضل بزيارة معرضنا خلال ساعات العمل.",
    },
    termsText: {
      en: "Standard retail terms and conditions apply to all orders and repairs.",
      ar: "تطبق الشروط والأحكام القياسية على جميع الطلبات وأعمال الصيانة.",
    },
    privacyText: {
      en: "We respect your privacy and only use your contact information to fulfill orders and service requests.",
      ar: "نحترم خصوصيتك ونستخدم بيانات التواصل فقط لتنفيذ الطلبات وخدمات الصيانة.",
    },
    mapUrl: "",
  },
  notifications: {
    new_storefront_order: ["admin", "manager", "seller"],
    new_request: ["admin", "manager", "seller"],
    low_stock: ["admin", "manager"],
    quote_expiring: ["admin", "manager", "seller"],
    repair_ready: ["admin", "manager", "seller", "technician"],
  },
  security: {
    autoLockMinutes: 15,
    whatsappMaxRecipientsPerRun: 25,
    whatsappThrottleMs: 1500,
  },
};
