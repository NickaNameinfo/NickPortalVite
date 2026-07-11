# One-Day Delivery — Full Development Plan

> **NickPortal** | Store-managed local delivery (Shiprocket **not** used for one-day orders)

This document is the master plan for implementing per-store one-day delivery across Backend, Dashboard, Frontend (customer web), and Mobile App (Flutter). Use it as the reference for phased implementation.

---

## Table of Contents

1. [Goals & Principles](#1-goals--principles)
2. [Scope Summary](#2-scope-summary)
3. [User Roles](#3-user-roles)
4. [Store Delivery Settings](#4-store-delivery-settings)
5. [Products — One-Day Configuration](#5-products--one-day-configuration)
6. [Dashboard — One-Day Menu](#6-dashboard--one-day-menu)
7. [Employees](#7-employees)
8. [Orders — One-Day Flow](#8-orders--one-day-flow)
9. [Live Tracking](#9-live-tracking)
10. [Delivery Proof](#10-delivery-proof)
11. [Employee Login & Dashboard](#11-employee-login--dashboard)
12. [Customer Experience (Web + App)](#12-customer-experience-web--app)
13. [Reports](#13-reports)
14. [Data Model](#14-data-model)
15. [API Endpoints](#15-api-endpoints)
16. [Tech Stack Notes](#16-tech-stack-notes)
17. [Phased Implementation](#17-phased-implementation)
18. [Open Decisions](#18-open-decisions)

---

## 1. Goals & Principles

| Principle | Detail |
|-----------|--------|
| **Per-store** | Each store configures, staffs, and fulfills its own one-day delivery |
| **No Shiprocket** | One-day orders never call Shiprocket (serviceability, AWB, tracking) |
| **Reuse where possible** | Extend existing `products`, `orders`, `users` — avoid duplicate systems |
| **Dispute prevention** | Photo + OTP (+ optional signature) before marking delivered |
| **Operational clarity** | Dedicated Dashboard menu for store owners; separate Employee app/view |

---

## 2. Scope Summary

### In scope

- Store delivery settings (radius, hours, holidays, charges, cutoff)
- Product one-day toggle + optional price override
- Km-based delivery charge (store slabs + distance engine)
- Dashboard: One-day menu (products, employees, orders, reports, live map)
- Employee CRUD, login, mobile-friendly dashboard
- Order assignment, status pipeline, live location, route, ETA
- Delivery proof (photo, OTP, optional signature)
- Customer one-day catalog + checkout on Web and App
- Reports by day / month / year with charts

### Out of scope (v1)

- Shiprocket integration for one-day
- Full native employee app (v1 = responsive web; native optional in Phase 7)
- Automated route optimization across multiple orders

---

## 3. User Roles

| Role | Code | Access |
|------|------|--------|
| Admin | `0` | All stores — one-day reports, settings override |
| Vendor | `2` | Vendor-scoped if applicable |
| Store owner | `3` | Full one-day menu for own store |
| **Delivery employee** | `4` (new) | Employee dashboard only — assigned orders, navigation, proof |

Add `OneDayDelivery` to `BackendServer/src/constants/menuKeys.js` and Dashboard Settings menu permissions.

---

## 4. Store Delivery Settings

**Location:** Dashboard → Store Settings (extend `AddStore.tsx` / new tab **One-Day Delivery Settings**)

Each store configures:

| Setting | Type | Description |
|---------|------|-------------|
| `oneDayDeliveryEnabled` | boolean | Master switch — hides menu & customer catalog when off |
| `maxDeliveryRadiusKm` | number | Max distance from store; beyond = not serviceable |
| `workingHours` | JSON | e.g. `{ "mon": { "open": "09:00", "close": "21:00" }, ... }` |
| `holidayDates` | JSON array | Dates store does not offer one-day (e.g. `["2026-01-26"]`) |
| `cutoffTime` | string | e.g. `"14:00"` — orders after cutoff → next-day promise |
| `deliveryChargeSlabs` | JSON | Km slabs, e.g. `[{ "fromKm": 0, "toKm": 3, "charge": 30 }, ...]` |
| `storeLatitude` | decimal | For distance / map (parse from `location` or manual) |
| `storeLongitude` | decimal | For distance / map |
| `sameDayPromiseText` | string | e.g. `"Today by 8 PM"` |
| `nextDayPromiseText` | string | e.g. `"Tomorrow by 2 PM"` |
| `requireDeliveryOtp` | boolean | OTP required before mark delivered (default: true) |
| `requireDeliveryPhoto` | boolean | Photo required (default: true) |
| `requireDeliverySignature` | boolean | Signature optional by default |

**Validation rules:**

- Order blocked if outside `maxDeliveryRadiusKm`
- Order blocked if outside working hours or on holiday
- Delivery charge = first matching slab from `deliveryChargeSlabs` based on computed distance

---

## 5. Products — One-Day Configuration

**Location:** Extend existing `AddProducts.tsx` (Dashboard) — do **not** build a separate add-product flow.

### Product fields (extend `products` table)

| Field | Type | Description |
|-------|------|-------------|
| `isOneDayEnabled` | boolean | Product appears in one-day catalog |
| `oneDayPrice` | integer, nullable | Override price; null = use normal `price` |
| `oneDayMaxQty` | integer, nullable | Optional cap for same-day availability |

### Add / Edit product UI

- Toggle: **Available for one-day delivery**
- Optional: **One-day price** (if different from regular price)
- Delivery charge comes from **store slabs** (not per-product km config in v1)

### One-day products list (Dashboard)

- Filter: `isOneDayEnabled = true` AND `createdId = storeId`
- Actions: Edit, Enable/Disable one-day, Trash (existing flows)

---

## 6. Dashboard — One-Day Menu

**New top-level menu** (store role `3`, gated by `oneDayDeliveryEnabled` + menu permission):

```
One-Day Delivery
├── Overview              # KPI cards: today's orders, pending assign, revenue, active riders
├── Products              # Filtered one-day product list
├── Employees             # CRUD + on-duty toggle
├── Orders                  # Assign, track, live map
├── Live Tracking           # Map: employee locations + routes (can merge with Orders)
├── Reports                 # Day / month / year charts
└── Settings                # Link to Store Delivery Settings (or embedded tab)
```

Register in:

- `BackendServer/src/constants/menuKeys.js` → `OneDayDelivery`
- `Dashboard/src/_nav.tsx`
- `Dashboard/src/views/Settings/index.tsx` → `MENU_ITEMS`

---

## 7. Employees

### Table: `store_employees`

| Column | Type | Notes |
|--------|------|-------|
| `id` | PK | |
| `storeId` | FK | |
| `name` | string | |
| `phone` | string | Login + call customer |
| `email` | string, optional | |
| `password` | string | Hashed — for employee login |
| `role` | enum | `rider`, `dispatcher` |
| `status` | enum | `active`, `inactive`, `trashed` |
| `isOnDuty` | boolean | Only on-duty appear in assign dropdown |
| `maxActiveOrders` | int | Default 3 |
| `vehicleType` | string, optional | bike, car, etc. |
| `lastLatitude` | decimal, nullable | Live tracking |
| `lastLongitude` | decimal, nullable | |
| `lastLocationAt` | datetime, nullable | |

### Dashboard — Employees

- **Add** / **Edit** / **List** / **Trash**
- Toggle **On duty** / **Off duty**
- Link employee to `user` record with `role = 4` if using shared auth

---

## 8. Orders — One-Day Flow

Extend existing `orders` table (do not create a parallel order system).

### Order fields (one-day specific)

| Field | Type | Description |
|-------|------|-------------|
| `deliveryType` | enum | `standard` \| `one_day` |
| `assignedEmployeeId` | FK, nullable | `store_employees.id` |
| `oneDayStatus` | enum | See status pipeline below |
| `deliveryCharge` | integer | From km slab |
| `distanceKm` | decimal | Computed at checkout |
| `promisedDeliveryAt` | datetime | Based on cutoff + store settings |
| `deliveredAt` | datetime, nullable | Set on successful proof |
| `deliveryPartner` | null | Always null for one-day (skip Shiprocket) |

### Status pipeline

```
placed → assigned → picked_up → out_for_delivery → delivered
                                                 ↘ failed
                                                 ↘ cancelled
                                                 ↘ rescheduled
```

### Event log: `one_day_order_events`

| Column | Description |
|--------|-------------|
| `orderId`, `status`, `employeeId`, `latitude`, `longitude`, `note`, `createdAt` | Audit trail for tracking timeline |

### Dashboard — Orders list

- Filter: `deliveryType = one_day` AND `storeId = current store`
- Columns: Order #, customer, address, distance, charge, employee, status, promised time, ETA
- Actions: **Assign employee**, **View track**, **View proof**, **Cancel**

---

## 9. Live Tracking

### Store view (Dashboard)

Store owner can see:

| Feature | Description |
|---------|-------------|
| **Employee current location** | Map marker per on-duty employee with `lastLatitude` / `lastLongitude` |
| **Order route** | Polyline: store → customer address (Google Maps Directions API or OSRM) |
| **Expected delivery time** | Computed from distance + status + historical avg (display ETA on map) |

### Implementation

1. **Employee location updates**
   - Employee dashboard sends GPS every 30–60s while order is `picked_up` or `out_for_delivery`
   - Endpoint: `POST /one-day/employee/location` `{ latitude, longitude }`
   - Store via `store_employees.lastLatitude/longitude` + optional `one_day_location_pings` history table

2. **Order route**
   - On assign or "out for delivery": fetch route store → customer
   - Cache polyline on order or compute client-side in map component

3. **ETA**
   - Formula v1: `now + (distanceKm / avgSpeedKmh) * 60` minutes (configurable avg speed, e.g. 25 km/h)
   - v2: Google Distance Matrix API

4. **Real-time updates**
   - WebSocket (reuse `Dashboard/WEBSOCKET_DEVELOPMENT_GUIDE.md` pattern) or polling every 15s on live map page

### UI

- **Dashboard → One-Day → Orders → Live map** (or tab on order detail)
- Map library: Google Maps JavaScript API or Leaflet + OpenStreetMap

---

## 10. Delivery Proof

Before employee (or store) can mark order **delivered**, enforce proof per store settings.

### Requirements (configurable per store)

| Proof | Required (default) | Storage |
|-------|-------------------|---------|
| **Upload photo** | Yes | `delivery_proof_photo` URL (S3 / existing upload API) |
| **Customer OTP verification** | Yes | 6-digit OTP sent to customer phone; verify before complete |
| **Customer signature** | Optional | Base64 image or uploaded file |

### Flow

1. Employee taps **Mark Delivered**
2. App prompts: take/upload photo
3. App prompts: enter OTP (customer receives SMS — integrate SMS provider or in-app OTP for v1)
4. Optional: signature pad
5. `POST /one-day/orders/:id/complete` with `{ photoUrl, otp, signatureUrl? }`
6. Backend validates OTP, saves `one_day_delivery_proofs` row, sets `oneDayStatus = delivered`, `deliveredAt = now`

### Table: `one_day_delivery_proofs`

| Column | Type |
|--------|------|
| `orderId`, `employeeId`, `photoUrl`, `signatureUrl`, `otpVerifiedAt`, `createdAt` | |

### Dispute prevention

- Store can view proof on order detail
- Proof immutable after submit (no edit; admin override only)

---

## 11. Employee Login & Dashboard

### Authentication

- New role: `4` (delivery employee)
- Login: phone + password (or OTP login v2)
- JWT scoped to `storeId` + `employeeId`
- Employees only access employee routes (no store admin menus)

### Employee Dashboard (responsive web v1; Flutter screen v2)

| Screen | Features |
|--------|----------|
| **Today's orders** | All orders assigned today for this employee |
| **Assigned orders** | Active list with status badges |
| **Google Maps navigation** | Deep link / embed: navigate to customer address |
| **Call customer** | `tel:` link from order phone |
| **Mark delivered** | Opens delivery proof flow (§10) |
| **Upload proof** | Camera / gallery → upload API |
| **Update status** | Buttons: Picked up → Out for delivery → (Delivered via proof flow) |
| **Share location** | Background GPS while on active delivery |

### Routes (suggested)

- Web: `/employee/login`, `/employee/orders`, `/employee/orders/:id`
- API prefix: `/api/one-day/employee/*`

---

## 12. Customer Experience (Web + App)

### Catalog

- Per-store **One-day** section: products where `isOneDayEnabled = true`
- Frontend: store page tab or `/store/:id/one-day`
- App: equivalent screen in Flutter

### Checkout

1. Customer selects one-day product(s)
2. Enters / selects delivery address
3. System computes `distanceKm` from store lat/lng
4. If `distanceKm > maxDeliveryRadiusKm` → block with message
5. Show delivery charge from slabs + promised time (cutoff logic)
6. Payment: COD and/or Razorpay (reuse existing payment options where applicable)
7. Create order with `deliveryType = one_day`, `deliveryPartner = null`

### Customer tracking

- Order detail page: status timeline (from `one_day_order_events`)
- Optional: live map when status is `out_for_delivery` (employee location anonymized or shown per policy)

---

## 13. Reports

**Dashboard → One-Day → Reports**

### Filters

- Date range: day / week / month / year / custom
- Store (admin only; store owner sees own data)

### Metrics & charts

| Metric | Chart type |
|--------|------------|
| Orders count | Line / bar by period |
| Revenue (product + delivery charge) | Line / bar |
| Delivery charges collected | Bar |
| Avg delivery time (placed → delivered) | KPI + trend |
| Orders by status | Pie / donut |
| Top one-day products | Bar |
| Employee performance (orders delivered) | Bar / table |
| Failed / cancelled rate | KPI |
| Distance distribution | Histogram |

Reuse chart library already in Dashboard if present; else Chart.js or Recharts.

---

## 14. Data Model

### New tables

```
store_delivery_settings     # or JSON columns on store — see §4
store_employees
one_day_order_events
one_day_delivery_proofs
one_day_location_pings      # optional — employee GPS history
one_day_otp                 # orderId, otp, expiresAt, verified
```

### Extended tables

```
store          → oneDayDeliveryEnabled, delivery settings JSON or FK
products       → isOneDayEnabled, oneDayPrice, oneDayMaxQty
orders         → deliveryType, assignedEmployeeId, oneDayStatus, deliveryCharge, distanceKm, promisedDeliveryAt, deliveredAt
users          → role 4 for employees (optional if employees table has own auth)
```

### ER (simplified)

```mermaid
erDiagram
    store ||--o{ store_employees : has
    store ||--o{ products : sells
    store ||--o{ orders : receives
    products ||--o{ orders : contains
    store_employees ||--o{ orders : assigned
    orders ||--o{ one_day_order_events : logs
    orders ||--o| one_day_delivery_proofs : proof
```

---

## 15. API Endpoints

### Store settings

| Method | Path | Description |
|--------|------|-------------|
| GET | `/one-day/settings/:storeId` | Get delivery settings |
| PUT | `/one-day/settings/:storeId` | Update settings |

### Products

| Method | Path | Description |
|--------|------|-------------|
| GET | `/one-day/products/:storeId` | List one-day products |
| GET | `/one-day/products/public/:storeId` | Customer catalog (enabled only) |

### Employees

| Method | Path | Description |
|--------|------|-------------|
| POST | `/one-day/employees` | Create |
| PUT | `/one-day/employees/:id` | Update |
| GET | `/one-day/employees/:storeId` | List |
| DELETE | `/one-day/employees/:id` | Trash |
| PATCH | `/one-day/employees/:id/duty` | On/off duty |

### Orders

| Method | Path | Description |
|--------|------|-------------|
| POST | `/one-day/orders/quote` | Distance + charge + serviceability check |
| POST | `/order/create` | Extend existing — `deliveryType: one_day` |
| GET | `/one-day/orders/:storeId` | Store order list |
| PATCH | `/one-day/orders/:id/assign` | Assign employee |
| PATCH | `/one-day/orders/:id/status` | Update status |
| POST | `/one-day/orders/:id/complete` | Delivered + proof |
| GET | `/one-day/orders/:id/track` | Timeline + live data |
| POST | `/one-day/orders/:id/send-otp` | Send delivery OTP to customer |

### Employee (mobile)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/one-day/employee/login` | Auth |
| GET | `/one-day/employee/orders` | My orders today / assigned |
| POST | `/one-day/employee/location` | GPS ping |
| GET | `/one-day/employee/orders/:id` | Order detail |

### Reports

| Method | Path | Description |
|--------|------|-------------|
| GET | `/one-day/reports/:storeId` | Query: `period`, `from`, `to` |

### Live tracking

| Method | Path | Description |
|--------|------|-------------|
| GET | `/one-day/tracking/:storeId/live` | All on-duty employees + active orders |
| GET | `/one-day/tracking/order/:orderId` | Route + ETA + employee location |

---

## 16. Tech Stack Notes

| Area | Recommendation |
|------|----------------|
| Maps | Google Maps Platform (Maps JS, Directions, Geocoding) — add keys to `.env` |
| Distance fallback | Haversine if geocode fails; pincode lookup table optional |
| File upload | Reuse existing Dashboard `uploadfile` API for proof photos |
| OTP | SMS provider (MSG91, Twilio) or email OTP for v1 dev |
| Real-time | WebSocket per `WEBSOCKET_DEVELOPMENT_GUIDE.md` or 15s polling |
| Employee UI | Responsive React pages in Dashboard repo or separate `/employee` entry |
| Skip Shiprocket | In `order.controller.js`, skip Shiprocket block when `deliveryType === 'one_day'` |

### Environment variables (add)

```
GOOGLE_MAPS_API_KEY=
ONE_DAY_OTP_EXPIRY_MINUTES=10
ONE_DAY_LOCATION_PING_INTERVAL_SEC=30
```

---

## 17. Phased Implementation

### Phase 1 — Foundation (Backend + DB)

- [x] Migrations: store settings, product fields, order fields, `store_employees`
- [x] Migrations: `one_day_order_events`, `one_day_delivery_proofs`, `one_day_otp`
- [x] Store delivery settings API
- [x] Extend product create/update for one-day fields
- [x] Extend order create: `deliveryType`, skip Shiprocket for one-day
- [x] Distance + charge quote API
- [x] Add `OneDayDelivery` to `menuKeys.js`

**Exit criteria:** APIs testable via Postman; order created as one-day without Shiprocket.

---

### Phase 2 — Store settings & product UI (Dashboard)

- [x] Store Delivery Settings UI (radius, hours, holidays, slabs, cutoff)
- [x] Extend `AddProducts.tsx` — one-day toggle + price override
- [x] One-day products list page
- [x] Menu permission for `OneDayDelivery`

**Exit criteria:** Store can enable one-day, configure slabs, flag products.

---

### Phase 3 — Employees (Dashboard)

- [x] Employee CRUD (add, edit, list, trash)
- [x] On-duty toggle
- [x] Employee login API + role `4`

**Exit criteria:** Store can manage riders; employee can log in.

---

### Phase 4 — Orders & assignment (Dashboard)

- [x] One-day orders list
- [x] Assign employee dropdown (on-duty only)
- [x] Status updates + event log timeline
- [x] Overview dashboard (KPI cards)

**Exit criteria:** Store can assign and progress orders manually.

---

### Phase 5 — Customer checkout (Frontend + App)

- [x] One-day product catalog per store
- [x] Checkout: distance, charge, radius/hours/holiday validation
- [x] Order confirmation + customer status timeline

**Exit criteria:** Customer can place one-day order end-to-end on web (app parity optional same phase).

---

### Phase 6 — Delivery proof

- [x] OTP generate / send / verify
- [x] Photo upload on complete
- [x] Optional signature capture
- [x] Enforce proof before `delivered` status
- [x] Proof view on Dashboard order detail

**Exit criteria:** Cannot mark delivered without valid proof when settings require it.

---

### Phase 7 — Employee dashboard

- [x] Employee login page
- [x] Today's / assigned orders
- [x] Status buttons (picked up, out for delivery)
- [x] Call customer (`tel:`)
- [x] Google Maps navigation link
- [x] Mark delivered → proof flow
- [x] GPS location ping endpoint

**Exit criteria:** Rider completes delivery from phone browser.

---

### Phase 8 — Live tracking (Store)

- [x] Live map page: employee markers
- [x] Order route polyline (store → customer) — Google Maps links
- [x] ETA display
- [x] WebSocket or polling for location updates (15s polling)

**Exit criteria:** Store sees rider on map during active delivery.

---

### Phase 9 — Reports

- [x] Reports API (aggregations by day/month/year)
- [x] Charts: orders, revenue, delivery charges, employee performance (Recharts)
- [x] Export CSV + Excel

**Exit criteria:** Store owner can analyze one-day performance by period.

---

### Phase 10 — Polish & App parity

- [x] Flutter: one-day catalog, checkout (basic)
- [ ] Flutter: employee screens (use Dashboard `/employee/login` PWA for now)
- [ ] SMS OTP production provider (dev OTP returned in non-production)
- [x] Push notifications (WebSocket + browser toast; assigned, out for delivery)
- [x] Admin cross-store reports

---

## 18. Open Decisions

| # | Question | Default for v1 |
|---|----------|----------------|
| 1 | Separate `oneDayQty` vs shared `qty`? | Shared `qty` |
| 2 | Employee auth: separate table vs `users` role 4? | `store_employees` + optional `user` link |
| 3 | OTP channel: SMS vs in-app only? | SMS for production; dev bypass flag |
| 4 | Maps provider: Google vs OSM? | Google if key available; OSM fallback |
| 5 | One-day subscription gating? | Off unless product owner requests |
| 6 | COD allowed for one-day? | Yes, recommend default |
| 7 | Customer sees live rider location? | Yes when `out_for_delivery` |

---

## File / Module Checklist (implementation)

| Layer | Files / areas to touch |
|-------|-------------------------|
| Backend | `models/store.js`, `models/product.js`, `models/order.js`, new models, migrations, `api/resources/one-day/*`, `order.controller.js` |
| Dashboard | `_nav.tsx`, `AddStore.tsx`, `AddProducts.tsx`, new views under `views/OneDayDelivery/`, `Settings/index.tsx`, `menuKeys.js` |
| Frontend | Store page, checkout (`BuyCard.tsx` or new one-day checkout), order tracking |
| App | `checkout_screen.dart`, new one-day screens, employee screens |
| Docs | This file — update checkboxes as phases complete |

---

## Next Step

**Start with Phase 1** — database migrations and core APIs (`store_delivery_settings`, order `deliveryType`, quote API, Shiprocket skip for one-day).

When ready to implement, say: *"Start Phase 1 one-day delivery"* and work through the Phase 1 checklist above.

---

*Last updated: June 2026*
