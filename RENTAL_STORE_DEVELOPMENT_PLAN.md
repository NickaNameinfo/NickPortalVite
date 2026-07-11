# Rental Store — End-to-End Development Plan

> **NickPortal** | Per-store equipment & product rental (separate from e-commerce sale and one-day delivery)

This plan covers rental as its **own store module** — like One-Day Delivery — with two ways to add rentable items, advance booking, **30% upfront payment**, and **customer proof uploads** (identity + payment).

---

## Table of Contents

1. [Goals & Principles](#1-goals--principles)
2. [Scope Summary](#2-scope-summary)
3. [User Roles](#3-user-roles)
4. [Dashboard Menu Structure](#4-dashboard-menu-structure)
5. [Rentable Products — Two Sources](#5-rentable-products--two-sources)
6. [Pricing Model (Hour / Day)](#6-pricing-model-hour--day)
7. [Advance Booking & 30% Payment](#7-advance-booking--30-payment)
8. [Customer Proof Uploads](#8-customer-proof-uploads)
9. [Rental Order Lifecycle](#9-rental-order-lifecycle)
10. [Store Operations](#10-store-operations)
11. [Customer Experience (Web)](#11-customer-experience-web)
12. [Data Model](#12-data-model)
13. [API Endpoints](#13-api-endpoints)
14. [Phased Implementation](#14-phased-implementation)
15. [Open Decisions](#15-open-decisions)

---

## 1. Goals & Principles

| Principle | Detail |
|-----------|--------|
| **Any product can be rented** | Not limited to e-commerce-enabled products |
| **Separate rental module** | Own Dashboard menu group (like One-Day Delivery), own customer routes |
| **Flexible catalog** | Pick from existing product list **or** create rental-only items (image + description + price) |
| **Book early** | Customer selects future start/end date-time; availability checked at quote time |
| **30% booking payment** | Customer pays 30% of total rental amount to confirm booking; balance on handover/return per store policy |
| **Proof-based booking** | Customer uploads **ID/person proof** + **payment proof** before store confirms |
| **No Shiprocket** | Rental orders never use standard shipping integration |
| **Reuse platform** | Upload API, payments table, store bank settings, reports patterns from one-day |

---

## 2. Scope Summary

### In scope (v1)

- Store toggle: `rentalEnabled`
- Dashboard **Rental** menu (settings, products, bookings, payments, reports)
- **Type A:** Link existing `products` row → add rental hour/day rates
- **Type B:** Rental-only item (`rental_catalog_items`) — image, name, description, hour/day rates only
- Date-time picker for **advance booking**
- Quote API (duration, total, 30% due now, balance later)
- Checkout: 30% payment + ID proof + payment proof upload
- Booking status pipeline + store approve/reject
- Customer **My Rentals** list and detail
- Payment history (advance, balance, refunds) in store dashboard
- Day / week / month filters on bookings & payments

### Out of scope (v1)

- Per-serial asset tracking (optional Phase 2)
- Automated Razorpay partial capture hold (v1: record 30% payment + manual balance)
- Native Flutter screens (responsive web first)
- Multi-item cart rental (v1: one product per booking)

---

## 3. User Roles

| Role | Code | Access |
|------|------|--------|
| Admin | `0` | Cross-store rental reports |
| Store owner | `3` | Full Rental menu for own store |
| Store staff | sub-user | Bookings, proofs, payments (menu permission) |
| Customer | logged-in | Browse, book, upload proofs, pay 30%, track |

Add **`RentalStore`** to menu permissions (same pattern as `OneDayDelivery`).

---

## 4. Dashboard Menu Structure

Mirror **One-Day Delivery** in `_nav.tsx` and `routes.tsx`:

```
Rental Store
├── Overview          /Rental
├── Settings          /Rental/Settings
├── Products          /Rental/Products        (both types listed)
├── Add from catalog  /Rental/Products/link  (pick existing product)
├── Add rental item   /Rental/Products/add   (image + desc only)
├── Bookings          /Rental/Bookings
├── Payment History   /Rental/Payments
└── Reports           /Rental/Reports
```

**Admin (`0`):**

```
Rental Store
├── Booking Reports   /Rental/AdminReports/bookings
└── Revenue Reports   /Rental/AdminReports/revenue
```

Frontend customer routes:

```
/Store/:storeId/Rental              — catalog
/Rental/Book/:storeId/:itemId       — book (type A or B)
/Rentals                            — my bookings
/Rentals/:bookingId                — detail + proofs + payment status
```

---

## 5. Rentable Products — Two Sources

### Type A — From existing product list (e-commerce product)

Store selects from **existing `products`** (same list as store inventory / e-commerce).

| Action | Detail |
|--------|--------|
| Select product | Search/list from `products` where `createdId = storeId` |
| Enable for rental | `isRentalEnabled = true` on product OR link row in `rental_product_links` |
| Set rental pricing | Hour rate, day rate (at least one required) |
| E-commerce unchanged | Product can still be sold normally; rental is additive |

**Use when:** Item already in catalog (camera, dress, tool) with photos, SKU, stock awareness.

### Type B — Rental-only item (lightweight)

Store creates item **without** full e-commerce product fields.

**New table: `rental_catalog_items`**

| Column | Type | Required |
|--------|------|----------|
| `id` | int | PK |
| `storeId` | int | |
| `name` | string | yes |
| `description` | text | yes |
| `photoUrl` | text | yes (single image v1) |
| `pricePerHour` | int | nullable |
| `pricePerDay` | int | nullable |
| `minDurationHours` | int | default 1 |
| `maxDurationDays` | int | default 30 |
| `status` | enum | `active` / `inactive` |
| `sortOrder` | int | optional |

**Use when:** Service-style rental (venue hour, equipment not in shop catalog, seasonal listing).

### Unified rental catalog API

`GET /rental/products/public/:storeId` returns merged list:

```json
{
  "items": [
    { "source": "product", "productId": 101, "name": "...", "photo": "...", "pricePerHour": 200, "pricePerDay": 1200 },
    { "source": "catalog", "catalogItemId": 5, "name": "...", "photoUrl": "...", "pricePerDay": 800 }
  ]
}
```

---

## 6. Pricing Model (Hour / Day)

### Store / product settings

| Field | Location | Notes |
|-------|----------|-------|
| `pricePerHour` | product link or catalog item | Optional |
| `pricePerDay` | product link or catalog item | Optional |
| `rentalBillingMode` | store default | `hour` \| `day` \| `auto` (cheaper of computed) |
| `minDurationHours` | item | Minimum booking length |
| `maxDurationDays` | item | Maximum booking length |

### Quote calculation

1. Customer picks `startAt`, `endAt` (datetime).
2. Compute duration in hours (and fractional days).
3. Apply rate:
   - **Hour mode:** `ceil(hours) × pricePerHour`
   - **Day mode:** `ceil(days) × pricePerDay`
   - **Auto:** `min(hourTotal, dayTotal)` if both set
4. `totalAmount` = rental fee (+ optional delivery fee if enabled later)
5. `bookingAdvancePercent` = **30** (store-level default, configurable in Settings)
6. `advanceAmount` = `round(totalAmount × 0.30)`
7. `balanceAmount` = `totalAmount - advanceAmount`

---

## 7. Advance Booking & 30% Payment

### Early booking

- Customer can book **any future slot** where item is available (no same-day-only limit unless store sets it).
- Store Settings: `rentalMinLeadTimeHours` (e.g. book at least 2 hours ahead), `rentalMaxAdvanceBookingDays` (e.g. 90 days ahead).
- Optional: block dates in `rentalHolidayDates` (reuse JSON pattern from one-day).

### Payment split

| Term | Amount | When |
|------|--------|------|
| **Booking advance (30%)** | 30% of `totalAmount` | At checkout — required to submit booking |
| **Balance (70%)** | Remaining | On pickup/handover (COD/UPI) or before return — store setting |

### Booking states (payment-aware)

```
pending_proofs → pending_payment → pending_approval → confirmed → active → completed
                              ↘ rejected (store)
                              ↘ cancelled (customer, before confirmed)
```

- **`pending_proofs`:** Customer filling ID + payment proof uploads
- **`pending_payment`:** Proofs uploaded; 30% not yet verified/paid
- **`pending_approval`:** 30% paid + proofs uploaded; store reviews
- **`confirmed`:** Store approved; booking locked for date range
- **`active`:** Handover done, rental period started
- **`completed`:** Returned + balance settled

### Razorpay / COD

- **Online:** Razorpay for exactly `advanceAmount` (30%)
- **COD/UPI manual:** Customer uploads **payment proof** screenshot; store verifies → moves to `pending_approval`

---

## 8. Customer Proof Uploads

Required **before** store confirms booking.

### 8.1 Person / identity proof

| Field | Detail |
|-------|--------|
| `idProofUrl` | Image/PDF — Aadhaar, PAN, driving licence, etc. |
| `idProofType` | optional dropdown |
| `bookerName` | as on ID |
| `bookerPhone` | contact |

Uploaded via existing `POST /auth/upload-file`.

### 8.2 Payment proof (30% advance)

| Field | Detail |
|-------|--------|
| `paymentProofUrl` | Screenshot of UPI/bank transfer or Razorpay receipt |
| `paymentMethod` | `upi` \| `bank` \| `razorpay` \| `cash` |
| `paymentReference` | UTR / transaction id (optional text) |

If paid via Razorpay successfully, `paymentProofUrl` can be auto-filled from gateway; manual proof still allowed for COD/UPI.

### 8.3 Store review UI

**Bookings → Booking detail**

- View ID proof + payment proof (images)
- Buttons: **Approve booking** / **Reject** (with reason)
- On approve: status → `confirmed`, block calendar for date range
- On reject: refund advance if paid (manual status in Payment History)

**New table: `rental_booking_proofs`**

| Column | Type |
|--------|------|
| `bookingId` | FK |
| `idProofUrl` | text |
| `paymentProofUrl` | text |
| `bookerName`, `bookerPhone` | string |
| `paymentReference` | string |
| `reviewedAt`, `reviewedBy` | |
| `rejectReason` | text |

---

## 9. Rental Order Lifecycle

Use `orders` parent row with `deliveryType = 'rental'` (consistent with one-day).

**Extend `orders` / rental fields:**

| Field | Purpose |
|-------|---------|
| `rentalStatus` | pipeline status |
| `rentalSource` | `product` \| `catalog` |
| `rentalProductId` | if source product |
| `rentalCatalogItemId` | if source catalog |
| `rentalStartAt`, `rentalEndAt` | booking window |
| `rentalTotalAmount` | full rent |
| `rentalAdvancePercent` | 30 |
| `rentalAdvanceAmount` | 30% amount |
| `rentalBalanceAmount` | 70% remaining |
| `rentalBalancePaidAt` | when balance collected |

**Timeline:** `rental_booking_events` (like `one_day_order_events`).

---

## 10. Store Operations

### Settings (`/Rental/Settings`)

- Enable rental
- Default billing: hour / day / auto
- **Booking advance %** (default **30**)
- Min lead time, max advance booking days
- Working hours for pickup/return
- Holiday dates
- Terms PDF, cancellation policy
- Payment QR, UPI, bank details (for balance collection & refunds)
- Require ID proof: on/off (default **on**)

### Products (`/Rental/Products`)

| Tab | Content |
|-----|---------|
| **All rental items** | Type A + Type B merged |
| **From shop catalog** | Link existing product → set hour/day price |
| **Rental-only** | Create: name, image, description, hour/day price |

### Bookings (`/Rental/Bookings`)

- Filters: status, period (day/week/month), product
- Columns: customer, item, dates, total, 30% paid, balance, proof status
- Actions: view proofs, approve/reject, mark active, mark returned, record balance payment

### Payment History (`/Rental/Payments`)

- Advance payments (30%)
- Balance payments (70%)
- Refunds on cancel/reject
- Deposit/refund status updates (reuse pattern from one-day Payment History)

---

## 11. Customer Experience (Web)

### Catalog (`/Store/:id/Rental`)

- Grid of rentable items (Type A + B)
- Shows from-price (per hour or per day)
- “Book now” → booking flow

### Booking flow (`/Rental/Book/...`)

1. **Select dates** — start & end datetime (calendar + time); show quote
2. **Review total** — full amount, **30% due now**, balance later
3. **Booker details** — name, phone
4. **Upload ID proof** — required file
5. **Pay 30%** — Razorpay **or** upload payment proof + reference
6. **Submit booking** — status `pending_approval`
7. Confirmation screen — “Store will verify your proofs and confirm”

### My Rentals (`/Rentals`)

- Upcoming / active / past
- Status chip: pending approval, confirmed, active, completed, rejected
- Open detail → timeline, proofs status, amounts paid/ due

### Cancel

- Customer can cancel while `pending_approval` or `confirmed` (before `active`) per store cancellation policy
- Store processes advance refund via Payment History

---

## 12. Data Model

### New tables

| Table | Purpose |
|-------|---------|
| `rental_catalog_items` | Type B lightweight items |
| `rental_product_links` | Type A: productId + hour/day rates (or columns on `products`) |
| `rental_booking_proofs` | ID + payment proof |
| `rental_booking_events` | Timeline |
| `rental_availability_blocks` | Optional: manual block dates per item |

### Store columns (add to `stores`)

```
rentalEnabled, rentalBillingMode, rentalAdvancePercent (default 30),
rentalMinLeadTimeHours, rentalMaxAdvanceBookingDays,
rentalWorkingHours, rentalHolidayDates,
rentalTermsUrl, rentalCancellationPolicy,
rentalPaymentQrUrl, rentalUpiId, rentalPaymentReturnNote
```

### Product columns (Type A — add to `products`)

```
isRentalEnabled, rentalPricePerHour, rentalPricePerDay,
rentalMinDurationHours, rentalMaxDurationDays
```

---

## 13. API Endpoints

Prefix: `/api/rental`

| Method | Path | Description |
|--------|------|-------------|
| GET/PUT | `/settings/:storeId` | Store rental settings |
| GET | `/products/public/:storeId` | Merged catalog (customer) |
| GET | `/products/:storeId` | Store management list |
| POST | `/products/link` | Link existing product + rates |
| POST/PUT/DELETE | `/catalog-items` | Type B CRUD |
| GET | `/availability` | `?itemType=&itemId=&from=&to=` |
| POST | `/bookings/quote` | Price + 30% breakdown |
| POST | `/bookings` | Create booking + proof URLs |
| GET | `/bookings/:storeId` | Store list |
| GET | `/bookings/customer` | My bookings |
| GET | `/bookings/:id` | Detail + events + proofs |
| PATCH | `/bookings/:id/approve` | Store approve |
| PATCH | `/bookings/:id/reject` | Store reject |
| PATCH | `/bookings/:id/cancel` | Customer cancel |
| PATCH | `/bookings/:id/status` | active / completed |
| POST | `/bookings/:id/balance-payment` | Record 70% payment |
| GET | `/payments/:storeId` | Payment history |
| PATCH | `/payments/:bookingId/refund` | Refund status |
| GET | `/reports/:storeId` | Reports |

**Order create:** `deliveryType: 'rental'`, skip Shiprocket (same as one-day).

---

## 14. Phased Implementation

### Phase 1 — Foundation (Backend + DB)

- [ ] Migrations: store rental settings, `rental_catalog_items`, product rental columns, order rental columns, `rental_booking_proofs`, `rental_booking_events`
- [ ] `api/resources/rental/*` — settings, catalog, quote, create booking
- [ ] Skip Shiprocket for `deliveryType === 'rental'`
- [ ] `RentalStore` menu key

**Exit:** Postman quote + create booking with proofs.

### Phase 2 — Store Dashboard

- [ ] Rental menu + routes (mirror one-day)
- [ ] Settings page (30% default, policies, payment QR/bank)
- [ ] Products: link from catalog + rental-only add form
- [ ] Bookings list + approve/reject with proof viewer
- [ ] Overview KPIs

**Exit:** Store manages catalog and approves bookings.

### Phase 3 — Customer Web

- [ ] Rental catalog per store
- [ ] Booking flow: dates → quote → ID proof → 30% pay/proof → submit
- [ ] My Rentals + detail timeline
- [ ] Cancel request

**Exit:** Customer books early with 30% + proofs end-to-end.

### Phase 4 — Payments & Reports

- [ ] Rental Payment History (advance, balance, refund)
- [ ] Razorpay 30% checkout integration
- [ ] Reports + day/week/month filters
- [ ] Admin cross-store reports

### Phase 5 — Polish

- [ ] WebSocket: booking approved/rejected notifications
- [ ] SMS/email reminders before rental start
- [ ] Balance payment proof on return
- [ ] Optional per-unit serial tracking (Phase 5+)

---

## 15. Open Decisions

| # | Question | Default v1 |
|---|----------|------------|
| 1 | Advance % fixed at 30% or store-configurable? | **Store setting, default 30%** |
| 2 | Balance due at pickup or return? | **Pickup** (configurable) |
| 3 | Auto-approve if Razorpay 30% succeeds? | **No — store always reviews proofs** |
| 4 | One booking blocks inventory qty? | **Type A: decrement available slots by 1 per overlapping booking; Type B: count=1 unless qty added later** |
| 5 | Separate `rental_bookings` table vs `orders`? | **`orders` + rental columns** (like one-day) |
| 6 | Hour vs day both set? | **Quote uses store `billingMode`** |

---

## 16. Difference from One-Day Delivery

| | One-Day | Rental |
|---|---------|--------|
| Purpose | Same-day product delivery | Time-based hire |
| Product source | E-commerce product only | **Existing product OR rental-only item** |
| Payment | Full COD / online at order | **30% advance + balance later** |
| Proof | Payment photo at delivery | **ID + payment proof at booking** |
| Confirmation | Immediate / OTP delivery | **Store approves after proof review** |
| Menu | One-Day Delivery | **Rental Store** |

---

## Next Step

Say **“Start Phase 1 rental store”** to begin migrations and core APIs.

*Last updated: July 2026*
