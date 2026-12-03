# Permission Matrix (`docs/PERMISSIONS.md`)

All permissions are enforced **server-side** in API routes (`requireApiAuth(module, action)`), in Postgres **Row Level Security (RLS)** policies (`002_rls_policies.sql`), and via `sanitizeForUser()` which strips `cost`, `cost_snapshot`, `profit`, `net_profit`, and `margin` fields from responses when a role lacks `view_cost` / `view_profit`.

## Roles

| Module | `admin` | `manager` | `seller` | `technician` | `viewer` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **dashboard** | all | `view`, `view_all`, `view_profit` | `view` (own stats only) | `view` (own stats only) | `view`, `view_all` |
| **pos** | all | `view`, `create`, `discount` | `view`, `create`, `discount` | — | — |
| **orders** | all | `view`, `view_all`, `create`, `edit`, `export`, `view_profit`, `discount`, `refund`, `approve` | `view` (own), `create`, `edit` (own) | — | `view`, `view_all` |
| **quotes** | all | `view`, `view_all`, `create`, `edit`, `export`, `view_profit`, `discount`, `approve` | `view` (own), `create`, `edit` (own) | — | `view`, `view_all` |
| **requests** | all | `view`, `view_all`, `create`, `edit`, `approve` | `view` (own), `create`, `edit` (own) | `view` | `view`, `view_all` |
| **repairs** | all | `view`, `view_all`, `create`, `edit`, `view_cost`, `approve` | `view` (own), `create`, `edit` (own) | `view` (assigned), `create`, `edit` | `view`, `view_all` |
| **customers** | all | `view`, `create`, `edit`, `export` | `view`, `create`, `edit` | — | `view` |
| **marketing** | all | `view`, `create`, `edit`, `whatsapp_campaign` | — | — | — |
| **inventory** | all | `view`, `create`, `edit`, `export`, `view_cost` | `view` (no cost) | `view` (no cost) | `view` (no cost) |
| **loyalty** | all | `view`, `create` | — | — | — |
| **reports** | all | `view`, `export`, `view_cost`, `view_profit` | — | — | — |
| **settings** | all | — | — | — | — |

## Mandatory Security Rules
1. **No Cost/Profit Leak**: Sellers never see cost price, profit, margin, or revenue dashboards in UI or API responses.
2. **No Delete for Sellers**: Delete buttons do not render and delete APIs return `403`. Deletes are soft deletes (`deleted_at`) logged in `audit_log`.
3. **Own-Record Scoping**: Sellers only see their own orders, quotes, requests, and repair tickets unless granted `view_all`.
4. **PIN Security**: PINs are hashed with `bcryptjs` and never returned by any API. 5 failed attempts lock the account/IP for 15 minutes; a valid PIN never increments failed attempts.
