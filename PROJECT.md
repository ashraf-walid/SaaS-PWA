# Offline-First ERP Web Application

## Overview

A modern, scalable ERP system designed to operate primarily offline while maintaining secure synchronization with a central licensing and data server. Built as a Progressive Web App (PWA), the application provides desktop-like reliability within a browser environment with full internationalization support (Arabic/English).

**Version:** 1.6.0  
**Database Version:** 22  
**Primary Language:** Arabic (RTL support)

---

## Architecture Principles

### Offline-First Design

- **Primary Operation Mode**: Offline
- **Local Database**: IndexedDB (50MB+ capacity, version 22)
- **Session Management**: Lightweight localStorage flags
- **Network**: Optional, used only for sync and validation
- **PWA Features**: Service Worker caching, installable, offline assets

### Client-Server Relationship

**Client Responsibilities:**
- All business logic execution
- Data storage and retrieval (IndexedDB)
- UI rendering and user interactions
- Offline license validation (limited trust)
- Automatic calculations (pricing, inventory, balances)
- Local user authentication and role enforcement

**Server Responsibilities:**
- Subscription management
- License token issuance (JWT)
- Device registration and binding
- Data synchronization (when online)
- Final security validation
- Cloud backup storage (MongoDB)

---

## Security Model

### Trust Boundaries

**Client-Side Security (Limited Trust):**
- Checksum verification (tamper detection via SHA-256)
- JWT expiration checks
- Device binding validation
- Business rule enforcement
- Input validation and sanitization
- Role-Based Access Control (RBAC) enforcement
- Clock skew detection (anti-cheat)

**Server-Side Security (Final Authority):**
- License activation approval
- Token generation and signing
- Permission re-validation
- Conflict resolution
- Audit trail verification

### Key Principle

> Client-side checks provide user experience and prevent casual tampering. Server-side validation is the ultimate source of truth.

---

## Dual-Session Architecture

The application operates with **two independent session layers**:

### Layer 1 — SaaS License Session (`AuthContext`)

Manages the business subscription and device binding.

- **Storage**: IndexedDB (`app-config` store) + `app_session` flag in localStorage
- **Sync Frequency**: Every 50 minutes when online; immediate on reconnect
- **Verification**: Checksum (SHA-256) + JWT device binding + expiry logic
- **Clock Manipulation Detection**: Detects backward system clock movement

### Layer 2 — App User Session (`UserContext`)

Manages who is currently using the app (manager or employee).

- **Storage**: `user_session` in localStorage (JSON, TTL-based)
- **Session TTL**: 8 hours from login
- **Login Screen**: Shown as an overlay when the SaaS license is valid but no user session is active
- **Login Lockout**: 3 failed attempts → 60-second lockout
- **Bootstrap**: On first run, an `admin` user is automatically created from the SaaS config (owner name, default password `admin123`)

---

## Initialization Flow

### First-Time Setup (Online Required)

1. **User Registration**
   - Business information collection
   - Owner contact details
   - Subscription plan selection

2. **Server Processing**
   - Generate unique Device ID
   - Create pending license record
   - Return Device ID to client

3. **Local Storage**
   - Save configuration to IndexedDB
   - Set session flag in localStorage
   - Display "Pending Approval" status

4. **Manual Approval**
   - Admin reviews request
   - Approves or rejects license
   - System generates JWT token

5. **Activation**
   - Client polls for status
   - Receives license token
   - Receives restore password
   - Saves secured configuration
   - Bootstraps the first admin user in IndexedDB
   - Redirects to dashboard

### Device ID

**Purpose:**
- Unique identifier for each installation
- Binds license to specific device/browser
- Prevents license sharing
- Enables device-specific sync

**Generation:**
- Server-generated UUID
- Stored in IndexedDB
- Embedded in JWT token
- Validated on every sync

---

## License Token (JWT)

### Structure

```
Header.Payload.Signature
```

**Payload Contains:**
- `deviceId`: Bound device identifier
- `businessId`: Business entity reference
- `exp`: Token expiration timestamp
- `expiresAt`: Human-readable expiration
- `plan`: Subscription plan type (`monthly` | `yearly` | `trial`)

### Lifecycle

1. **Issuance**: Server generates after approval
2. **Storage**: Saved in IndexedDB with checksum
3. **Validation**: Client verifies on app load
4. **Expiration**: Checked against server time (not device time)
5. **Renewal**: Manual via Subscription Modal

### Offline Validation

- Parse JWT payload (no signature verification client-side)
- Check device binding
- Check expiration date
- Verify data integrity via checksum
- Detect backward clock manipulation

**Limitation**: Client cannot verify JWT signature. Full validation requires server connection.

---

## Multi-User System (RBAC)

### Overview

Version 1.6.0 introduces a full Role-Based Access Control (RBAC) system for managing multiple local app users (employees). This is entirely separate from the SaaS license layer.

### Roles

| Role | Label (AR) | Description |
|------|-----------|-------------|
| `admin` | مدير | Full access including user management |
| `accountant` | محاسب | Sales, purchases, reports — no settings/users |
| `cashier` | كاشير | Sales only — front-desk operations |
| `warehouse` | امين مخزن | Purchases + inventory — no financial access |

### Permission Matrix

| Resource | admin | accountant | cashier | warehouse |
|----------|-------|-----------|---------|-----------|
| dashboard | full | view | view | view |
| sales | full | view/create/print/return | view/create/print | — |
| purchases | full | view/create/print/return | — | view/create/print |
| items | full + cost | view | view | view/create/edit |
| categories | full | view | view | view/create/edit |
| customers | full | view/create/edit/print | view/create | — |
| suppliers | full | view/create/edit | — | view/create |
| locations | full | view | — | view |
| treasury | full | view | — | — |
| expenses | full | full | — | — |
| reports | full | — | — | — |
| settings | full | — | — | — |
| users | full | — | — | — |

### User Management

- Users stored in IndexedDB `users` store
- Passwords hashed with **SHA-256 via Web Crypto API** — never stored in plain text
- Admin can create, edit, activate/deactivate, and reset passwords for any user
- Cannot deactivate the last active admin
- `ProtectedAction` component wraps UI elements to hide/disable by role
- `ProtectedRoute` component guards entire pages by role

### User Session

- Session stored in `user_session` localStorage key
- Expires after 8 hours
- `UserContext` provides `can(resource, action)` shortcut
- Login events and logouts are recorded in the audit log

---

## Audit Log

### Overview

A dedicated administrative audit trail (`audit_log` IDB store) records **who did what and when**. This is separate from `event_logs`, which tracks technical system errors.

### Actions Logged

`login` | `logout` | `create` | `edit` | `delete` | `print` | `return` | `import` | `reset_password` | `activate` | `deactivate`

### Resources Tracked

`auth` | `sales` | `purchases` | `items` | `customers` | `suppliers` | `locations` | `treasury` | `expenses` | `reports` | `users` | `settings`

### Entry Structure

```
id, action, resource, userId, userName, userRole, meta, timestamp
```

### Query & Retention

- Filterable by user, resource, action, and date range
- Default display limit: 200 entries (newest first)
- Auto-purge entries older than 90 days
- Visible in Settings → Audit Log (admin only)

---

## Data Storage Strategy

### IndexedDB (Primary)

**Object Stores (22 tables — DB Version 22):**

- **Core Data:**
  - `items` — Products and services
  - `categories` — Product categorization
  - `stocks` — Inventory levels per location
  - `stock_movements` — Inventory transfer history
  - `locations` — Warehouses/branches

- **Transactions:**
  - `sales` — Sales invoices
  - `sale_returns` — Sales return records
  - `purchases` — Purchase invoices
  - `purchase_returns` — Purchase return records

- **Parties:**
  - `customers` — Customer profiles
  - `suppliers` — Supplier profiles
  - `customer_payments` — Customer payment records
  - `supplier_payments` — Supplier payment records

- **Financial:**
  - `treasury` — Cash flow transactions
  - `expenses` — Business expenses
  - `expense_categories` — Expense categorization

- **System:**
  - `app-config` — Application configuration (secured with checksum)
  - `system_settings` — Persistent application settings (pricing, defaults)
  - `price_history` — Complete price change audit trail
  - `event_logs` — System/technical event logging
  - `users` — Local app users with hashed passwords and roles *(added v22)*
  - `audit_log` — Administrative user action trail *(added v22)*

**Key Indexes:**
- `stocks` → `locationId`
- `stock_movements` → `itemId`, `createdAt`, `fromLocationId`, `toLocationId`
- `sales` / `purchases` → `locationId`
- `customer_payments` → `customerId`, `paymentDate`
- `supplier_payments` → `supplierId`, `paymentDate`
- `event_logs` → `type`, `timestamp`, `severity`
- `price_history` → `itemId`, `date`
- `users` → `username` (unique), `role`, `isActive`
- `audit_log` → `userId`, `timestamp`, `resource`, `action`

**Benefits:**
- Large capacity (50MB+)
- Asynchronous operations
- Structured data storage
- Transaction support
- Indexed queries for performance

### localStorage (Secondary)

**Stores:**
- `app_session` — SaaS session flag (`'active'` | `'pending'` | `null`)
- `last_db_change` — Timestamp of last data modification
- `user_session` — Active app user session (JSON, expires in 8 hours)

**Purpose:**
- Fast synchronous session checks
- Routing decisions
- Cache invalidation signaling
- No sensitive data stored

---

## Internationalization (i18n)

### Supported Languages

- **Arabic (ar)** — Default, RTL support
- **English (en)** — LTR support

### Implementation

- **Framework**: next-intl
- **Routing**: Locale-based paths (`/ar/*`, `/en/*`)
- **Message Files**: `messages/ar.json`, `messages/en.json`
- **Direction**: Automatic RTL/LTR switching
- **Date Formatting**: Locale-aware using date-fns

---

## Pricing System (Automatic)

### Architecture

**Single Source of Truth**: `sellPrice` is the only reference for sales

**Key Features:**
- Automatic sell price calculation: `costPrice × (1 + profitMargin/100)`
- Weighted average cost on purchases
- Complete price history audit trail
- Per-item profit margin customization (default configurable via system settings)
- Default profit margin stored in `system_settings` IDB store

### Price History Tracking

**Table**: `price_history`

**Records:**
- Initial cost when item is created (`INITIAL`)
- Purchase prices from invoices (`PURCHASE`)
- Manual adjustments (`ADJUSTMENT`)

**Data Stored:**
- Cost price
- Source and source ID
- Location
- Quantity purchased
- Date and notes

### Automatic Updates

1. **New Item**: Records initial cost, calculates sell price
2. **Purchase Invoice**: Updates weighted average, recalculates sell price
3. **Profit Margin Change**: Recalculates sell price using latest cost

---

## Reports Module

### Profit Report

**Route**: `/[locale]/dashboard/reports/profit`

**Service**: `profit.service.js`

**Calculation Logic:**

```
Gross Profit   = Total Sales Profit − Returns Profit Reversed
Net Profit     = Gross Profit − Total Expenses
```

**Output Data:**
- `totalSalesAmount` — Revenue from sales in period
- `totalReturnsAmount` — Value of returned goods
- `totalSalesProfit` — Gross profit from sales (item-level)
- `totalReturnsProfitReversed` — Profit cancelled by returns
- `grossProfit` — Gross profit after returns
- `totalExpenses` — All expenses in period
- `netProfit` — Final bottom-line profit
- `counts` — Record counts for sales, returns, expenses

**Access**: Admin and Accountant roles (configurable)

---

## Backup & Recovery

### Local (File) Backup

- User-initiated export to JSON file (saved to user's disk)
- Contains all IndexedDB data
- Dynamic store discovery (future-proof)
- Atomic restore with validation
- Detects older or mismatched backups before restoring
- Last backup date tracked in localStorage

### Google Drive Backup

- OAuth2 via Google Identity Services (GIS)
- Upload backup JSON directly to user's Google Drive
- List and download previous backups from Drive
- File naming: `saas-pwa-backup-{timestamp}.json`
- Requires `NEXT_PUBLIC_GOOGLE_CLIENT_ID` environment variable

### Cloud Restore (Server)

- User provides: Email + Phone + Restore Password
- Server validates credentials
- Server returns active license token
- Client restores configuration
- Immediate access to dashboard

**Restore Password:**
- Generated on license approval
- Displayed once to user
- Stored server-side for recovery
- Required for account restoration

### Clock Skew Detection

- Before backup, the system checks if the device clock differs from world time by more than 2 minutes
- Uses `worldtimeapi.org` and `timeapi.io` as fallbacks (4s timeout each)
- Warns the user if significant skew is detected

---

## Synchronization Mechanism

### Sequence Tracking

- Every data change increments a `sequence` counter in `app-config`
- Timestamp tracked in `last_db_change` localStorage key
- Sequence number used for conflict resolution

### Sync Process (When Online)

1. Client sends queued changes to server
2. Server validates permissions and business rules
3. Server applies changes with server timestamp
4. Server returns updated records
5. Client updates local IndexedDB
6. Client clears processed queue items

### Time Handling

**Device Time**: Not trusted
- Used only for UI display and sorting

**Server Time**: Trusted
- Used for business logic
- Used for conflict resolution
- Used for license expiration

---

## Core Features

### Sales Management
- Create sales invoices with multiple items
- Track customer transactions
- Calculate totals, taxes, and discounts
- Payment status tracking (PAID, PARTIAL, OPEN)
- Change calculation
- Customer balance management
- Sales returns processing
- Role-based access (admin, accountant, cashier)

### Purchase Management
- Record supplier purchases
- Manage purchase orders
- Track payables and payment status
- Automatic inventory updates
- Weighted average cost calculation
- Purchase returns processing
- Supplier balance management
- Role-based access (admin, accountant, warehouse)

### Product Management
- Add/edit products with SKU
- Category management
- Automatic pricing with profit margin calculation
- Price history tracking and audit trail
- Stock levels and alerts
- Multi-location inventory
- Barcode/SKU support
- Import/export functionality (Excel)
- Cost price visibility controlled by role (`view_cost`, `edit_cost` actions)

### Inventory Control
- Track quantity changes across locations
- Weighted average cost calculation
- Automatic price updates on purchases
- Stock movement tracking
- Minimum stock alerts
- Unit management (pcs, kg, box, etc.)
- Location-based inventory
- Transfer between locations

### Cash Management (Treasury)
- Cash in/out tracking
- Treasury balance calculation
- Transaction history
- Payment recording (sales/purchases)
- Expense tracking integration
- **Role-aware**: Admins see global balance; other roles see their own daily movements only

### Expense Tracking
- Record business expenses
- Custom categorization
- Date and amount tracking
- Treasury integration
- Expense reports
- Integrated into profit calculation

### Customer & Supplier Profiles
- Contact information management
- Transaction history
- Balance tracking (receivables/payables)
- Payment history
- Credit limit management

### User & Access Management *(New in v1.6.0)*
- Create and manage local app users (admin, accountant, cashier, warehouse)
- SHA-256 password hashing via Web Crypto API
- Password reset by admin without old password
- Activate/deactivate users
- Visual permissions matrix in Settings
- Role-aware UI (hide/disable elements based on role)

### Event Logging & Audit Trail
- **event_logs**: System/technical event logging with severity levels
- **audit_log**: Administrative user-action trail (who did what and when)
- Automatic log cleanup (event_logs: 30 days; audit_log: 90 days)
- Filtered log retrieval by user, resource, action, date range

---

## Progressive Web App (PWA)

### Capabilities

- **Installable**: Add to home screen
- **Offline Assets**: Service Worker caching
- **App-like Experience**: Full-screen mode
- **Fast Loading**: Cached resources
- **Update Notifications**: Automatic update detection via `UpdateNotification` component
- **Caching Progress UI**: `CachingProgress` component shows offline asset loading state

### Service Worker Role

- Caches application files (HTML, CSS, JS)
- Enables offline loading
- Intercepts network requests
- **Does NOT** handle business logic or security

### Manifest

- App icons (192x192, 512x512)
- Theme colors
- Display mode
- Orientation preferences

---

## Offline Limitations

### What Works Offline

- All CRUD operations
- Business calculations (pricing, totals, balances)
- UI interactions and routing
- Local data queries
- Report generation (profit reports)
- Inventory management
- Transaction processing
- User login / session management
- Role-based access enforcement

### What Requires Online

- Initial registration
- License activation
- Data synchronization
- Subscription renewal
- Account recovery
- Permission updates
- Google Drive backup/restore
- Clock skew verification

---

## Scalability Considerations

### Current Architecture

- **Modular Services**: Separated business logic per domain
- **Schema Validation**: Consistent data structure via schema files
- **Indexed Queries**: Performance optimization via IDB indexes
- **Event & Audit Logging**: System + user action trails
- **Atomic Transactions**: Data consistency
- **RBAC**: Extendable role/permission model

### Future Enhancements

**Advanced Reporting:**
- Sales analytics dashboard
- Inventory turnover reports
- Customer/supplier aging reports

**Advanced Features:**
- Multi-branch support with sync
- Advanced inventory (batches, serials, expiry)
- Integration APIs (REST/GraphQL)
- Barcode scanning (camera)
- Receipt printing

**Performance:**
- Pagination for large datasets
- Background sync
- Incremental loading
- Query optimization
- Cache strategies

---

## Security Best Practices

### Client-Side

- Never trust device time; detect clock manipulation
- Always verify checksums (SHA-256 via Web Crypto API)
- Validate and sanitize input data
- Use HTTPS only
- Secure configuration storage (checksum-wrapped)
- Role-based UI rendering (hide/disable restricted elements)
- Session TTL enforcement (8-hour user sessions)
- Login lockout after 3 failed attempts (60s)

### Server-Side

- Validate all incoming data
- Re-check permissions on every request
- Use secure JWT signing
- Rate limit API calls
- Log security events
- Implement CORS properly

### User Education

- Emphasize restore password importance
- Emphasize default admin password change on first login
- Explain offline limitations
- Clarify license binding
- Promote regular backups (local + Google Drive)

---

## Technology Stack

**Frontend:**
- Next.js 15.3.8 (React 19 framework)
- Tailwind CSS 4.1.18 (styling)
- next-intl 4.7.0 (internationalization)
- next-themes 0.4.6 (dark/light mode)
- IndexedDB via `idb` 8.0.3
- lucide-react 0.562.0 (icons)
- date-fns 4.1.0 (date formatting)
- xlsx 0.18.5 (Excel import/export)
- Google Identity Services (GIS) — Google Drive OAuth2

**Backend:**
- Node.js
- MongoDB 6.20.0 (license, sync, and cloud backup data)
- Mongoose 8.19.2 (ODM)
- JWT for authentication

**Database:**
- IndexedDB (client-side, version 22)
- MongoDB (server-side)

**Deployment:**
- Client: Static hosting or CDN (Vercel, Netlify)
- Server: Cloud platform (AWS, Azure, etc.)

**Environment Variables:**
- `NEXT_PUBLIC_GOOGLE_CLIENT_ID` — Google OAuth2 client ID for Drive backup

---

## Development Workflow

### Local Development

```bash
npm run dev          # Start development server
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint
npm run routes       # List all routes
```

### Project Structure

```
src/
├── app/
│   ├── api/                         # API routes
│   │   ├── check-status/            # License status polling
│   │   ├── init/                    # Device registration
│   │   └── restore-cloud/           # Cloud restore endpoint
│   ├── components/                  # Shared app components
│   │   ├── dashboard/               # Dashboard sub-components
│   │   │   ├── QuickActionCard.jsx
│   │   │   ├── SideMenu.jsx
│   │   │   ├── StatCard.jsx
│   │   │   ├── SystemFooter.jsx
│   │   │   └── TopStatusBar.jsx
│   │   ├── CachingProgress.jsx      # PWA caching UI
│   │   ├── CustomerSearchSelect.jsx # Searchable customer picker
│   │   ├── DashboardLayout.jsx      # Main layout wrapper
│   │   ├── ItemSearchSelect.jsx     # Searchable item picker
│   │   ├── QuickAddItemModal.jsx    # Inline item creation
│   │   ├── RestoreConfirmationModal.jsx
│   │   ├── SubscriptionModal.jsx    # License status/renewal
│   │   ├── SupplierSearchSelect.jsx # Searchable supplier picker
│   │   └── UserLoginScreen.jsx      # App user login overlay
│   ├── contexts/                    # React contexts
│   │   ├── AuthContext.jsx          # SaaS license session
│   │   └── UserContext.jsx          # App user session + RBAC
│   ├── core/
│   │   ├── constants/
│   │   │   ├── database.js          # IDB store name constants
│   │   │   └── units.js             # Unit definitions
│   │   ├── schemas/                 # Data schemas
│   │   ├── services/                # Business logic services
│   │   └── validators/              # Input validation
│   ├── features/                    # Feature-specific UI modules
│   │   ├── customers/
│   │   ├── items/
│   │   ├── purchases/
│   │   ├── sales/
│   │   ├── settings/
│   │   │   ├── AuditLogSettings.jsx
│   │   │   ├── BackupSettings.jsx
│   │   │   ├── LoggingSettings.jsx
│   │   │   ├── PermissionsMatrix.jsx
│   │   │   ├── PricingSettings.jsx
│   │   │   ├── SystemInfo.jsx
│   │   │   └── UsersManagement.jsx
│   │   └── suppliers/
│   ├── hooks/
│   │   └── useAuth.js               # Legacy hook (AuthContext now preferred)
│   └── utils/
│       ├── db.js                    # IndexedDB init + helpers
│       ├── eagerLoadPages.js        # PWA route preloading
│       ├── offlineId.js             # Offline-safe ID generation
│       ├── permissions.js           # RBAC permission matrix
│       ├── precache.js              # Service worker precache list
│       ├── preloadRoutes.js         # Route preload manifest
│       ├── security.js              # Checksum + JWT + sync logic
│       ├── timeSync.js              # Clock skew detection
│       ├── users.js                 # Local user CRUD + auth
│       └── validation.js            # Input validation helpers
├── [locale]/                        # Localized routes
│   ├── dashboard/
│   │   ├── customers/[id]/
│   │   ├── purchases/ (list, new, [id], return, payment)
│   │   ├── reports/profit/
│   │   ├── sales/ (list, new, [id], return, collection)
│   │   └── suppliers/[id]/
│   ├── customers/ (list, add, [id])
│   ├── expenses/
│   ├── inventory/ (transfer)
│   ├── items/ (list, add, [id], import)
│   ├── locations/ (list, [id])
│   ├── settings/
│   ├── suppliers/ (list, add, [id])
│   ├── treasury/
│   └── waiting-approval/
├── components/                      # Global components
│   ├── ClientWrapper.js
│   ├── Icons.jsx
│   ├── LanguageToggle.jsx
│   ├── ProtectedAction.jsx          # Role-guard for UI elements
│   ├── ProtectedRoute.jsx           # Role-guard for pages
│   ├── ThemeProvider.js
│   ├── ThemeToggle.js
│   └── UpdateNotification.jsx
├── constants/
├── i18n/
├── lib/
└── models/                          # MongoDB models
    ├── CloudBackup.js               # Cloud backup storage schema
    ├── License.js                   # License record schema
    └── Subscription.js              # Subscription schema

docs/                                # Developer documentation
messages/                            # Translation files (ar.json, en.json)
public/                              # Static assets
scripts/                             # Build/utility scripts
```

---

## Key Services

### Core Services

- `item.service.js` — Product management with auto-pricing
- `sale.service.js` — Sales transaction processing
- `purchase.service.js` — Purchase transaction processing
- `stock.service.js` — Inventory management
- `customer.service.js` — Customer management
- `supplier.service.js` — Supplier management
- `treasury.service.js` — Cash flow management (role-aware balance)
- `expense.service.js` — Expense tracking
- `category.service.js` — Category management
- `priceHistory.service.js` — Price tracking and analytics
- `log.service.js` — Technical event logging
- `auditLog.service.js` — Administrative user-action audit trail *(new)*
- `backup.service.js` — Local data backup and restore
- `googleDrive.service.js` — Google Drive cloud backup *(new)*
- `location.service.js` — Multi-location management
- `profit.service.js` — Profit report calculation *(new)*
- `settings.service.js` — System settings management *(new)*

### Payment Services

- `customerPayment.service.js` — Customer payment processing
- `supplierPayment.service.js` — Supplier payment processing

### Return Services

- `saleReturn.service.js` — Sales return processing
- `purchaseReturn.service.js` — Purchase return processing

---

## Conclusion

This ERP system balances offline reliability with online security, providing users with a desktop-like experience in the browser. Version 1.6.0 significantly expands the system with a complete multi-user RBAC model, administrative audit trail, Google Drive backup integration, and profit reporting.

**Core Philosophy**: Work offline by default, sync when possible, trust the server ultimately.

**Key Strengths:**
- ✅ True offline-first operation
- ✅ Dual-session architecture (SaaS license + app user)
- ✅ Role-Based Access Control (4 roles, fine-grained permissions)
- ✅ SHA-256 password hashing via Web Crypto API
- ✅ Administrative audit trail (who did what and when)
- ✅ Automatic pricing with audit trail
- ✅ Multi-location inventory
- ✅ Complete transaction management
- ✅ Profit reports module
- ✅ Google Drive cloud backup
- ✅ Internationalization (AR/EN)
- ✅ Event logging and audit trail
- ✅ Secure license management with clock manipulation detection
- ✅ PWA capabilities
- ✅ Modular and scalable architecture

---

**Last Updated**: June 2025  
**Database Version**: 22  
**App Version**: 1.6.0