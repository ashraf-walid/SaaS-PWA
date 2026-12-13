# Offline-First ERP PWA

**Live demo:** https://saa-s-pwa.vercel.app/en

An Arabic-first ERP Progressive Web App for small businesses that need sales, purchases, inventory, customers, suppliers, treasury, and profit reporting to keep working without a stable internet connection. Business data is stored locally in IndexedDB, with optional cloud synchronization, backup, licensing, and device binding when online.

## Highlights

- Sales, purchases, returns, inventory, stock movements, customers, and suppliers
- Treasury, expenses, customer/supplier payments, and profit reports
- Weighted-average product costing and automatic sell-price calculation
- Four built-in roles with fine-grained permissions: admin, accountant, cashier, and warehouse
- Audit log for intentional user actions
- Local JSON backup plus optional Google Drive backup and cloud restore
- SaaS licensing, JWT device binding, account recovery, and server-side revocation
- Arabic RTL interface with English demo route and installable PWA behavior

## Recruiter demo

Open the live demo and click **Turn on demo mode**. The demo creates a free demo account and opens the dashboard; then choose the Admin user on the user-selection screen, where the demo password is shown.

## Tech stack

- **Framework:** Next.js 15, React 19
- **UI:** Tailwind CSS 4, next-intl, Arabic RTL
- **Local database:** IndexedDB via `idb` (22 stores)
- **Server:** MongoDB with Mongoose, JWT licensing
- **Backup:** JSON export/import and Google Drive API
- **Deployment:** Vercel

**Version:** 1.6.x | **Database version:** 22 | **Default language:** Arabic (RTL)

---

## Architecture Overview

The application follows a strict **Offline-First** design. All business logic, data storage, and user interactions happen locally in the browser. The server is only contacted for licensing, activation, and optional sync.

```
Browser (Offline-First)
├── IndexedDB         ← Primary database (22 stores, 50MB+)
├── localStorage      ← Session flags only (no sensitive data)
├── Service Worker    ← Asset caching for offline loading
└── Web Crypto API    ← SHA-256 checksums + password hashing

Server (Online-Only)
├── License issuance & validation (JWT)
├── Device registration & binding
├── Cloud backup storage (MongoDB)
└── Account recovery
```

---

## Dual-Session Architecture

The app operates with **two independent session layers** that serve different purposes:

### Layer 1 — SaaS License (`AuthContext`)
Validates the business subscription and device binding.
- Stored in IndexedDB (`app-config`) + `app_session` flag in localStorage
- License verified via checksum (SHA-256) + JWT device binding + expiry check
- Syncs with the server every 50 minutes when online
- Detects backward clock manipulation (anti-cheat)

### Layer 2 — App User (`UserContext`)
Manages who is currently using the app (manager or employee).
- Stored in `user_session` localStorage key (JSON, 8-hour TTL)
- Login screen shown as an overlay when the license is valid but no user is active
- 3 failed login attempts → 60-second lockout
- First run: admin user is auto-bootstrapped from the SaaS config

---

## Multi-User System (RBAC)

Four built-in roles with fine-grained permissions:

| Role | Description |
|---|---|
| `admin` | Full access — user management, settings, all modules |
| `accountant` | Sales, purchases, expenses, reports |
| `cashier` | Sales only — front-desk operations |
| `warehouse` | Purchases + inventory — no financial access |

Passwords are hashed with **SHA-256 via the Web Crypto API** — never stored in plain text. The UI enforces permissions via `ProtectedAction` and `ProtectedRoute` components.

---

## Local Database (IndexedDB v22)

| Category | Stores |
|---|---|
| Core | `items`, `categories`, `stocks`, `stock_movements`, `locations` |
| Transactions | `sales`, `sale_returns`, `purchases`, `purchase_returns` |
| Parties | `customers`, `suppliers`, `customer_payments`, `supplier_payments` |
| Financial | `treasury`, `expenses`, `expense_categories` |
| System | `app-config`, `system_settings`, `price_history`, `event_logs` |
| Users *(v22)* | `users`, `audit_log` |

---

## Key Features

### Pricing System
- Sell price auto-calculated: `costPrice × (1 + profitMargin / 100)`
- Weighted average cost updated on every purchase
- Full price history audit trail per item

### Profit Reports
- Gross profit from sales minus returns
- Net profit after expenses
- Filterable by date range

### Backup & Recovery
- **Local backup** — export all data to a JSON file on disk
- **Google Drive backup** — OAuth2 via Google Identity Services (GIS)
- **Cloud restore** — recover using email + phone + restore password
- **Clock skew detection** — warns if device time differs from world time by >2 minutes

### Audit Log
A dedicated `audit_log` store (separate from `event_logs`) records every intentional user action: logins, logouts, creates, edits, deletes, password resets, and more. Entries are retained for 90 days and viewable in Settings (admin only).

---

## Storage Rules

| What | Where | Why |
|---|---|---|
| All business data | IndexedDB | Large capacity, async, structured |
| App config + license | IndexedDB (`app-config`) | Secured with SHA-256 checksum |
| SaaS session flag | `localStorage.app_session` | Fast synchronous routing check |
| User session | `localStorage.user_session` | 8-hour TTL, role info |
| Last data change | `localStorage.last_db_change` | Cache invalidation signal |

> **No sensitive data is ever stored in localStorage.**

---

## Time Handling

Device time is **not trusted** for business logic.

- Display and UI sorting only
- License expiry checked against server-issued JWT timestamps
- Clock manipulation detected by comparing `lastVerifiedTime` with `Date.now()`
- Backup screen checks world time via `worldtimeapi.org` / `timeapi.io`

---

## Security Layers

1. **Checksum** — SHA-256 hash of `app-config` detects any tampering
2. **JWT device binding** — license token bound to a specific device ID
3. **Server sync** — final authority; can revoke licenses at any time
4. **RBAC** — role permissions enforced both in UI and in service logic
5. **Password hashing** — Web Crypto API (SHA-256), one-way only
6. **Clock manipulation detection** — backward time movement triggers a violation

> Client-side checks provide user experience and prevent casual tampering.  
> Server-side validation is the ultimate source of truth.

---

## Service Worker

- Caches application assets (HTML, CSS, JS) for offline loading
- Does **NOT** handle business logic, permissions, or security decisions
- `UpdateNotification` component alerts users when a new version is available
- `CachingProgress` component shows offline asset loading state

---

## Technology Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15.3.8 (React 19) |
| Styling | Tailwind CSS 4.1.18 |
| i18n | next-intl 4.7.0 |
| Theme | next-themes 0.4.6 |
| Local DB | IndexedDB via `idb` 8.0.3 |
| Icons | lucide-react 0.562.0 |
| Dates | date-fns 4.1.0 |
| Excel | xlsx 0.18.5 |
| Server DB | MongoDB 6.20.0 + Mongoose 8.19.2 |
| Auth | JWT |
| Cloud Backup | Google Drive API v3 (GIS OAuth2) |

---

## Development

```bash
npm run dev      # Start development server
npm run build    # Build for production
npm run start    # Start production server
npm run lint     # Run ESLint
npm run routes   # List all app routes
```

**Required environment variable for Google Drive backup:**
```
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your_google_oauth_client_id
```

---

## Core Principles

- ✅ Offline-first — full functionality without internet
- ✅ Never trust device time
- ✅ Never store sensitive data in localStorage
- ✅ Server is the final authority on licensing
- ✅ Passwords hashed client-side, never stored in plain text
- ✅ Role-based access enforced at every layer
- ✅ All admin actions recorded in the audit log
- ✅ Data consistency over convenience