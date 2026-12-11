# DineFlow — Frontend UI/UX Redesign Blueprint (Phase 1 Discovery)

**Date**: 2026-12-11  
**Frontend Stack**: React `19.3.1`, TypeScript `~7.0.2` (`strict: true`), Vite `8.3.8`, Tailwind CSS `4.3.5`, TanStack React Query `5.108.2`, React Router `7.18.6`, Lucide Icons, Vitest `5.1.1`.

---

## 1. Existing Frontend Inventory

### Routes & Pages (`12` Lazy-Loaded Pages + `NotFoundPage`)
| Route | Page | Allowed Roles | Layout Need |
|---|---|---|---|
| `/` | `LandingPage` | Public | Marketing / Public Shell |
| `/admin/login`, `/staff/login` | `StaffLoginPage` | Public | Clean Auth Shell |
| `/super-admin/login` | `SuperAdminLoginPage` | Public | Dedicated Dark/Charcoal Auth Shell |
| `/customer/entry` | `CustomerEntryPage` | Public (QR Token) | Mobile-First Customer Shell |
| `/customer/menu` | `CustomerMenuPage` | `GUEST` | Mobile-First Customer Shell |
| `/customer/orders/:orderId` | `CustomerOrderTrackingPage` | `GUEST` | Mobile-First Customer Shell |
| `/admin/dashboard`, `/admin/menu` | `MenuManagementPage` | `HOTEL_OWNER`, `HOTEL_ADMIN`, `BRANCH_MANAGER` | Admin SaaS Sidebar Shell |
| `/admin/promotions` | `PromotionManagementPage` | `HOTEL_OWNER`, `HOTEL_ADMIN`, `BRANCH_MANAGER` | Admin SaaS Sidebar Shell |
| `/admin/reports` | `FinancialDashboardPage` | `HOTEL_OWNER`, `HOTEL_ADMIN`, `BRANCH_MANAGER` | Admin SaaS Sidebar Shell |
| `/admin/finance` | `FinancialAdminDashboardPage` | `SUPER_ADMIN`, `HOTEL_OWNER`, `HOTEL_ADMIN`, `BRANCH_MANAGER`, `CASHIER`, `WAITER` | Admin SaaS Sidebar Shell |
| `/waiter/dashboard` | `WaiterDashboardPage` | `WAITER`, `BRANCH_MANAGER`, `HOTEL_ADMIN`, `HOTEL_OWNER` | Touch-First Operational Shell |
| `/kitchen/kds` | `KitchenDisplayPage` | `KITCHEN_STAFF`, `BRANCH_MANAGER`, `HOTEL_ADMIN`, `HOTEL_OWNER` | High-Contrast KDS Shell |
| `/super-admin/dashboard` | `SuperAdminDashboardPage` *(currently inline `div` in `App.tsx`!)* | `SUPER_ADMIN` | Platform Control Center Shell |

### Existing Design Consistency Gaps Identified
1. **No Design Token Layer**: `src/style.css` is 7 lines; colors (`emerald-600`, `slate-900`, `stone-50`, `amber-500`, `blue-700`) are hardcoded ad-hoc across pages.
2. **Minimal UI Primitives**: Only `Button.tsx` and `Card.tsx` exist in `components/ui/`. Inputs, password toggles, search bars, selects, tabs, modals, drawers, empty states, skeletons, and confirm dialogs are duplicated inline in every page.
3. **Single Flat Top Navbar for All Roles**: Admin/Finance/Promotions/Reports lack a dedicated SaaS sidebar navigation, breadcrumbs, and mobile navigation drawer; meanwhile `Navbar` and `Footer` awkwardly wrap mobile-first customer QR pages and auth pages.
4. **Placeholder Super Admin Dashboard**: `/super-admin/dashboard` in `App.tsx` renders a single raw `<h1>` div instead of a real control center wired to `/api/v1/health` and `/api/v1/payments/reconciliation/locks`.
5. **Stale Copy**: `Footer.tsx` still says `Architectural Foundation Sprint 1` and `Spring Boot 3+`.

---

## 2. Target Visual Identity (Inspired by Reference Quality)
- **Canvas**: Warm Ivory `#FAF8F3` (`--df-bg`) + Pure White surfaces `#FFFFFF` (`--df-surface`) + Soft Warm Neutral inner panels `#F4F1EA` (`--df-surface-muted`).
- **Ink**: Deep Charcoal `#141518` (`--df-ink`), Warm Slate `#575B63` (`--df-ink-secondary`), Muted `#8B8F96` (`--df-ink-muted`).
- **Brand Accent**: Refined Golden Amber `#F5B800` (`--df-accent`, hover `#E0A600`, soft `#FEF6D8`) paired strictly with `#141518` charcoal text (contrast ratio `10.8:1` — exceeds WCAG 2.2 AAA), complemented by Deep Charcoal `#141518` primary surfaces and semantic Emerald (`#0F8A5F`), Amber (`#B45309`), and Rose (`#C81E1E`) strictly for status meaning.
- **Geometry**: Generous `rounded-2xl` / `rounded-3xl` cards, `rounded-full` primary CTAs & badges, crisp `1px solid #EAE6DC` borders, subtle soft elevation, `tabular-nums` for all currency/financial numbers.
