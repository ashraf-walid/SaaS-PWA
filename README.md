# Offline-First Web App Architecture

This project follows an **Offline-First architecture**, designed to work fully without internet, directly in the browser, with optional cloud synchronization.

**Goal:** Provide a local application experience similar to desktop software, while keeping data safe, consistent, and secure.

---

## 1. Application Type

**Web Application (PWA-like behavior)**

- Runs in the browser only
- Works offline by default
- No source code is exposed to the user
- Users interact only through the UI

---

## 2. Local Storage Strategy

**IndexedDB** is used as the primary local database.

**Stores:**
- Products
- Customers
- Suppliers
- Transactions
- Users & roles
- App settings

---

## 3. Backup Strategy

- Data can be exported manually to a backup file (JSON)
- Backup is saved outside the browser (user disk)
- Restore is user-initiated only
- App detects missing data and offers restore options
- No file access happens without user consent

---

## 4. Offline Data Flow

When the user saves data while offline:

1. Data is written immediately to **IndexedDB**
2. A record is added to a **sync_queue**
3. The UI updates instantly
4. No server interaction is required
5. All app features continue working offline

---

## 5. Sync Mechanism (When Online)

- Sync does **NOT** rely on timestamps
- Sync uses an explicit **sync_queue**
- Each record has a **revision** (incremental version number)
- Conflict resolution is based on **revision**, not time
- Server time is the only trusted time reference

---

## 6. Time Handling Rules

**Device time is not trusted.**

**Time is used only for:**
- Display
- UI sorting

**Business logic uses:**
- `revision`
- Server-issued timestamps (when available)

This avoids issues caused by incorrect system clocks.

---

## 7. Subscription Validation

- Subscription status is verified by the server
- Server provides:
  - Expiration date
  - Last validation time
- Offline mode allows limited usage
- If device time is manipulated:
  - App restricts sensitive actions
  - Sync or revalidation is required

---

## 8. Permissions & Roles

Roles and permissions are enforced:

- In the UI
- In local logic
- On the server (when syncing)

**Important:**
- Client-side checks are not trusted alone
- Server always re-validates permissions

---

## 9. Service Worker Role

- Caches application assets
- Enables offline loading
- Intercepts network requests
- Does **NOT** handle permissions or business logic
- Security logic is never based on Service Worker code

---

## 10. Key Principles

- ✅ Offline-first, not offline-only
- ✅ Never trust device time
- ✅ Never trust client-only permissions
- ✅ Always require user consent for file access
- ✅ Data consistency > convenience
- ✅ Revision-based logic > timestamp-based logic

---

## Summary

This architecture ensures:

- ✅ Reliable offline usage
- ✅ Safe recovery from data loss
- ✅ Controlled synchronization
- ✅ Protection against time manipulation
- ✅ A desktop-like experience inside the browser
