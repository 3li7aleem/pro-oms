export interface SeedTemplate {
  category: "order_updates" | "offers" | "follow_up" | "general";
  name_i18n: { en: string; ar: string };
  body_i18n: { en: string; ar: string };
  tags: string[];
}

const RAW_TEMPLATES: Array<[SeedTemplate["category"], string, string, string, string]> = [
  ["order_updates", "Order Confirmed", "تأكيد الطلب", "Hello [Name], your order [Order_No] at [Store] is confirmed. Total: [Amount].", "مرحباً [Name]، تم تأكيد طلبك رقم [Order_No] لدى [Store]. الإجمالي: [Amount]."],
  ["order_updates", "Order Preparing", "جاري تجهيز الطلب", "Hi [Name], we are preparing your order [Order_No] at [Store].", "أهلاً [Name]، جاري تجهيز طلبك رقم [Order_No] في [Store]."],
  ["order_updates", "Ready for Pickup", "جاهز للاستلام", "Hello [Name], order [Order_No] is ready for pickup at [Store]. Call [Phone] for help.", "مرحباً [Name]، طلبك [Order_No] جاهز للاستلام من [Store]. للاستفسار: [Phone]."],
  ["order_updates", "Out for Delivery", "في الطريق للتوصيل", "Hi [Name], your order [Order_No] is out for delivery today!", "أهلاً [Name]، طلبك [Order_No] خرج للتوصيل اليوم!"],
  ["order_updates", "Order Delivered", "تم تسليم الطلب", "Thank you [Name]! Your order [Order_No] has been delivered. Enjoy!", "شكراً لك [Name]! تم تسليم طلبك [Order_No]. نتمنى لك تجربة رائعة!"],
  ["order_updates", "Payment Reminder", "تذكير بالدفع", "Hello [Name], a friendly reminder regarding balance [Amount] on order [Order_No] at [Store].", "مرحباً [Name]، تذكير لطيف بالمبلغ المتبقي [Amount] للطلب [Order_No] لدى [Store]."],
  ["order_updates", "Quote Sent", "إرسال عرض السعر", "Hi [Name], please find your quote [Quote_No] for [Amount], valid until [Expiry_Date].", "أهلاً [Name]، عرض السعر رقم [Quote_No] بقيمة [Amount] صالح حتى [Expiry_Date]."],
  ["order_updates", "Quote Expiring Soon", "قرب انتهاء عرض السعر", "Hello [Name], quote [Quote_No] expires on [Expiry_Date]. Reply to confirm!", "مرحباً [Name]، عرض السعر [Quote_No] ينتهي في [Expiry_Date]. تواصل معنا للتأكيد!"],
  ["order_updates", "Repair Received", "استلام جهاز الصيانة", "Hi [Name], we received your device under ticket [Order_No] at [Store].", "أهلاً [Name]، تم استلام جهازك للصيانة برقم [Order_No] لدى [Store]."],
  ["order_updates", "Repair Ready", "الجهاز جاهز للاستلام", "Hello [Name], your repair [Order_No] is complete and ready for pickup. Amount: [Amount].", "مرحباً [Name]، تمت صيانة جهازك رقم [Order_No] وهو جاهز للاستلام. المبلغ: [Amount]."],
  ["offers", "Welcome Discount", "خصم ترحيبي", "Welcome [Name] to [Store]! Use code [Discount_Code] for a special discount.", "أهلاً بك [Name] في [Store]! استخدم الكود [Discount_Code] للحصول على خصم خاص."],
  ["offers", "Weekend Flash Sale", "عرض نهاية الأسبوع", "Hi [Name], enjoy our weekend sale at [Store] with code [Discount_Code] until [Expiry_Date]!", "أهلاً [Name]، استمتع بعروض نهاية الأسبوع في [Store] بكود [Discount_Code] حتى [Expiry_Date]!"],
  ["offers", "Kitchen Bundle Offer", "عرض باقة المطبخ", "Hello [Name], upgrade your kitchen at [Store]! Use [Discount_Code] before [Expiry_Date].", "مرحباً [Name]، جدد مطبخك مع [Store]! استخدم [Discount_Code] قبل [Expiry_Date]."],
  ["offers", "Appliance Trade-In", "عرض استبدال الأجهزة", "Hi [Name], trade in your old appliance at [Store] and save with [Discount_Code].", "أهلاً [Name]، استبدل جهازك القديم في [Store] ووفر مع [Discount_Code]."],
  ["offers", "Seasonal Clearance", "تصفية موسمية", "Hello [Name], seasonal clearance is live at [Store]! Extra savings with [Discount_Code].", "مرحباً [Name]، بدأت التصفية الموسمية في [Store]! وفر أكثر مع [Discount_Code]."],
  ["offers", "VIP Customer Offer", "عرض كبار العملاء", "Hi [Name], as a valued customer at [Store], enjoy [Discount_Code] until [Expiry_Date].", "أهلاً [Name]، كعميل مميز لدى [Store]، استمتع بكود [Discount_Code] حتى [Expiry_Date]."],
  ["offers", "New Arrivals Alert", "وصول تشكيلة جديدة", "Hello [Name], new arrivals are now in stock at [Store]! Visit us or call [Phone].", "مرحباً [Name]، وصلت تشكيلة جديدة إلى [Store]! تفضل بزيارتنا أو اتصل على [Phone]."],
  ["offers", "Free Installation Offer", "عرض التركيب المجاني", "Hi [Name], get free installation on select items at [Store] until [Expiry_Date]!", "أهلاً [Name]، احصل على تركيب مجاني على منتجات مختارة في [Store] حتى [Expiry_Date]!"],
  ["offers", "Loyalty Bonus Points", "مضاعفة نقاط الولاء", "Hello [Name], earn double loyalty points at [Store] this week!", "مرحباً [Name]، اكسب ضعف نقاط الولاء في [Store] هذا الأسبوع!"],
  ["offers", "Bundle & Save", "اشترِ الباقة ووفر", "Hi [Name], bundle 2+ items at [Store] and save with code [Discount_Code].", "أهلاً [Name]، عند شراء منتجين أو أكثر من [Store] وفر باستخدام [Discount_Code]."],
  ["follow_up", "Post-Purchase Check", "متابعة ما بعد الشراء", "Hi [Name], thank you for choosing [Store]! How is your recent purchase [Order_No]?", "أهلاً [Name]، شكراً لاختيارك [Store]! كيف كانت تجربتك مع الطلب [Order_No]؟"],
  ["follow_up", "Installation Follow-up", "متابعة التركيب", "Hello [Name], checking in to ensure your installation from [Store] went smoothly.", "مرحباً [Name]، نطمئن بأن عملية التركيب من [Store] تمت على أكمل وجه."],
  ["follow_up", "Maintenance Reminder", "تذكير الصيانة الدورية", "Hi [Name], it is time for your routine appliance check at [Store]. Call [Phone] to book.", "أهلاً [Name]، حان موعد الصيانة الدورية لجهازك لدى [Store]. للحجز: [Phone]."],
  ["follow_up", "Back in Stock", "المنتج متوفر الآن", "Good news [Name]! The item you requested at [Store] is back in stock.", "أخبار سارة [Name]! المنتج الذي طلبته في [Store] أصبح متوفراً الآن."],
  ["follow_up", "Quote Follow-up", "متابعة عرض السعر", "Hello [Name], any questions about quote [Quote_No] from [Store]? We are happy to help.", "مرحباً [Name]، هل لديك أي استفسار حول عرض السعر [Quote_No] من [Store]؟"],
  ["follow_up", "Repair Satisfaction", "تقييم خدمة الصيانة", "Hi [Name], we hope your repaired device is working great! Let us know at [Store].", "أهلاً [Name]، نأمل أن يعمل جهازك بكفاءة بعد الصيانة! يسعدنا رأيك في [Store]."],
  ["follow_up", "Loyalty Points Balance", "رصيد نقاط الولاء", "Hello [Name], you have loyalty points waiting at [Store]! Redeem them on your next visit.", "مرحباً [Name]، لديك نقاط ولاء في [Store]! يمكنك استبدالها في زيارتك القادمة."],
  ["follow_up", "We Miss You", "اشتقنا لزيارتك", "Hi [Name], it has been a while! Visit [Store] and enjoy [Discount_Code] on your next order.", "أهلاً [Name]، لم نرك منذ فترة! تفضل بزيارة [Store] واستخدم [Discount_Code]."],
  ["general", "Holiday Greetings", "تهنئة بالمناسبة", "Warm greetings from [Store] to you and your family, [Name]!", "أطيب التهاني من فريق [Store] لك ولعائلتك، [Name]!"],
  ["general", "Updated Working Hours", "تحديث ساعات العمل", "Hello [Name], please note our updated working hours at [Store]. Contact [Phone] anytime.", "مرحباً [Name]، نود إعلامكم بتحديث ساعات العمل في [Store]. للتواصل: [Phone]."],
  ["general", "Showroom Relocation", "انتقال المعرض", "Hi [Name], [Store] has a new showroom location! Call [Phone] for directions.", "أهلاً [Name]، انتقل معرض [Store] لموقع جديد! اتصل على [Phone] للموقع."],
  ["general", "Warranty Information", "معلومات الضمان", "Hello [Name], keep your invoice [Order_No] for warranty service at [Store].", "مرحباً [Name]، يرجى الاحتفاظ بالفاتورة [Order_No] لخدمة الضمان لدى [Store]."],
  ["general", "Customer Support", "خدمة العملاء", "Hi [Name], need assistance from [Store]? Reply here or call [Phone].", "أهلاً [Name]، هل تحتاج مساعدة من [Store]؟ راسلنا هنا أو اتصل على [Phone]."],
  ["general", "Catalog Link", "رابط الكتالوج", "Hello [Name], browse our latest products online at [Store]!", "مرحباً [Name]، تصفح أحدث منتجاتنا عبر المتجر الإلكتروني لـ [Store]!"],
  ["general", "Feedback Request", "طلب تقييم", "Hi [Name], your feedback helps [Store] serve you better. Thank you!", "أهلاً [Name]، رأيك يساعد [Store] على تقديم خدمة أفضل. شكراً لك!"],
  ["general", "Thank You Note", "رسالة شكر", "Thank you for being a valued customer of [Store], [Name]!", "شكراً لكونك عميلاً مميزاً لدى [Store]، [Name]!"],
];

export const WHATSAPP_SEED_TEMPLATES: SeedTemplate[] = RAW_TEMPLATES.map(
  ([category, nameEn, nameAr, bodyEn, bodyAr]) => ({
    category,
    name_i18n: { en: nameEn, ar: nameAr },
    body_i18n: { en: bodyEn, ar: bodyAr },
    tags: [category],
  })
);
