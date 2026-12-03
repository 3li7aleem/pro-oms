# White-Label Business OMS + Public Storefront

A production-ready, configurable **Order Management System (OMS)**, **Point of Sale (POS)**, **Repair Ticketing**, **Quotes**, **WhatsApp Marketing (Manual)**, and **Public Storefront** built on free-tier infrastructure:

- **Frontend**: Next.js (App Router) + React + TypeScript + Tailwind CSS
- **Backend / Database / Auth / Storage**: Supabase Free Tier (Postgres + Row Level Security)
- **Hosting**: Vercel Free Tier
- **i18n**: Bilingual Arabic (RTL) & English (LTR) out of the box, extensible via JSON files

---

## 1. Setup (Supabase + Vercel Free Tier)

### Step 1: Create a Supabase Project
1. Sign in to [supabase.com](https://supabase.com) and create a new project (Free tier).
2. Open the **SQL Editor** in Supabase and run the two migration files in order:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_policies.sql`
3. Go to **Project Settings → API** and copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY`

### Step 2: Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your values:
```bash
cp .env.example .env.local
```
Generate a strong `AUTH_SECRET`:
```bash
openssl rand -base64 32
```

### Step 3: Install & Seed Demo Data
```bash
npm install
npm run seed
```
The seed script creates:
- Default neutral settings (`Sample Store`)
- 5 system roles (`admin`, `manager`, `seller`, `technician`, `viewer`)
- Staff accounts with **randomly generated 6-digit PINs printed once to the console** (never stored in plain text)
- Sample categories, neutral products, sample customers, and 36 bilingual WhatsApp templates

### Step 4: Run Locally or Deploy to Vercel
```bash
npm run dev
```
- Public Storefront: `http://localhost:3000/`
- Staff OMS Login: `http://localhost:3000/app/login`

For Vercel free deployment, connect your repository in Vercel, add the environment variables from `.env.example`, and deploy.

---

## 2. How to Rebrand (No Code Changes)
Sign in as `admin` and open **Settings (`/app/settings`)**:
- **Business**: Update store name (EN/AR), tagline, light/dark logos, phone, email, address, VAT number, and WhatsApp number.
- **Theme**: Pick primary, accent, and sidebar colors with live preview, plus default light/dark mode.
- **Currency & Tax**: Set currency code, symbol, decimals (`0`, `2`, or `3` for BHD/KWD/OMR), VAT %, and VAT-inclusive/exclusive pricing.
- **Documents**: Customize prefixes (`INV-`, `QT-{YYYY}-`, `ORD-`, `REP-`), receipt footer, and quote terms.
- **Storefront**: Customize hero title, subtitle, image, online ordering toggle, and static pages.

---

## 3. How to Add a Language
1. Copy `src/messages/en.json` to `src/messages/<lang>.json` (e.g., `fr.json`) and translate the values.
2. In **Settings → Localization** (or `src/types/settings.ts`), add the language code to `enabledLanguages` (and `rtlLanguages` if RTL).

---

## 4. How to Add a Role
1. Go to **Settings → Roles & Users** and click **Add Role**.
2. Enter a lowercase key (e.g., `supervisor`) and English/Arabic labels.
3. Toggle the exact permissions in the **Role Permissions Matrix** (`view`, `view_all`, `create`, `edit`, `delete`, `export`, `view_cost`, `view_profit`, `discount`, `refund`, `approve`, `whatsapp_campaign`).

---

## 5. How to Add a Module Toggle
1. Add the module key to `ModulesSettings` in `src/types/settings.ts`.
2. Toggle it in **Settings → Modules**.
3. The sidebar in `src/components/layout/app-shell.tsx` automatically hides disabled modules.

---

## 6. Optional Future Extensions (Paid / External)
- **Online Payments**: Guest checkout defaults to Cash/Pay on Delivery/Pickup. To add Stripe, BenefitPay, or Tap, integrate a checkout session in `src/app/api/storefront/checkout/route.ts`.
- **AI Photo Diagnosis (Repairs)**: Currently stubbed off for free-tier operation. You can connect a vision model endpoint in `src/app/api/repairs/route.ts`.
