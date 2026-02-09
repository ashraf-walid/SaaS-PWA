# Offline-First ERP Web Application

## Overview

A modern, scalable ERP system designed to operate primarily offline while maintaining secure synchronization with a central licensing and data server. Built as a Progressive Web App (PWA), the application provides desktop-like reliability within a browser environment with full internationalization support (Arabic/English).

**Version:** 1.2.6  
**Database Version:** 20  
**Primary Language:** Arabic (RTL support)

---

## Architecture Principles

### Offline-First Design

- **Primary Operation Mode**: Offline
- **Local Database**: IndexedDB (50MB+ capacity, version 20)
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

**Server Responsibilities:**
- Subscription management
- License token issuance (JWT)
- Device registration and binding
- Data synchronization (when online)
- Final security validation

---

## Security Model

### Trust Boundaries

**Client-Side Security (Limited Trust):**
- Checksum verification (tamper detection)
- JWT expiration checks
- Device binding validation
- Business rule enforcement
- Input validation and sanitization

**Server-Side Security (Final Authority):**
- License activation approval
- Token generation and signing
- Permission re-validation
- Conflict resolution
- Audit trail verification

### Key Principle

> Client-side checks provide user experience and prevent casual tampering. Server-side validation is the ultimate source of truth.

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
- `plan`: Subscription plan type

### Lifecycle

1. **Issuance**: Server generates after approval
2. **Storage**: Saved in IndexedDB with checksum
3. **Validation**: Client verifies on app load
4. **Expiration**: Checked against server time (not device time)
5. **Renewal**: Automatic or manual based on subscription

### Offline Validation

- Parse JWT payload (no signature verification client-side)
- Check device binding
- Check expiration date
- Verify data integrity via checksum

**Limitation**: Client cannot verify JWT signature. Full validation requires server connection.

---

## Data Storage Strategy

### IndexedDB (Primary)

**Object Stores (20+ tables):**
- **Core Data:**
  - `items` - Products and services
  - `categories` - Product categorization
  - `stocks` - Inventory levels per location
  - `stock_movements` - Inventory transfer history
  - `locations` - Warehouses/branches
  
- **Transactions:**
  - `sales` - Sales invoices
  - `sale_returns` - Sales return records
  - `purchases` - Purchase invoices
  - `purchase_returns` - Purchase return records
  
- **Parties:**
  - `customers` - Customer profiles
  - `suppliers` - Supplier profiles
  - `customer_payments` - Customer payment records
  - `supplier_payments` - Supplier payment records
  
- **Financial:**
  - `treasury` - Cash flow transactions
  - `expenses` - Business expenses
  - `expense_categories` - Expense categorization
  
- **System:**
  - `app-config` - Application configuration
  - `price_history` - Complete price change audit trail
  - `event_logs` - System event logging
  - `sync_queue` - Pending sync operations

**Benefits:**
- Large capacity (50MB+)
- Asynchronous operations
- Structured data storage
- Transaction support
- Indexed queries for performance

### localStorage (Secondary)

**Stores:**
- Session flag only (`app_session`: `'active'` | `'pending'` | `null`)
- Last data change timestamp (`last_db_change`)

**Purpose:**
- Fast synchronous session check
- Routing decisions
- Cache invalidation
- No sensitive data

---

## Internationalization (i18n)

### Supported Languages

- **Arabic (ar)** - Default, RTL support
- **English (en)** - LTR support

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
- Per-item profit margin customization (default 15%)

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

### Services

- `priceHistory.service.js` - Price tracking and analytics
- `item.service.js` - Item management with auto-pricing
- `purchase.service.js` - Purchase processing with price updates

---

## Synchronization Mechanism

### Sync Queue

- Every offline change is logged to `sync_queue`
- Each record has a `revision` number (incremental)
- Conflict resolution uses revision, not timestamps
- Price changes tracked separately in `price_history` for audit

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

## Core Features (Phase 1)

### Sales Management
- Create sales invoices with multiple items
- Track customer transactions
- Calculate totals, taxes, and discounts
- Payment status tracking (PAID, PARTIAL, OPEN)
- Change calculation
- Customer balance management
- Sales returns processing

### Purchase Management
- Record supplier purchases
- Manage purchase orders
- Track payables and payment status
- Automatic inventory updates
- Weighted average cost calculation
- Purchase returns processing
- Supplier balance management

### Product Management
- Add/edit products with SKU
- Category management
- Automatic pricing with profit margin calculation
- Price history tracking and audit trail
- Stock levels and alerts
- Multi-location inventory
- Barcode/SKU support
- Import/export functionality (Excel)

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

### Expense Tracking
- Record business expenses
- Custom categorization
- Date and amount tracking
- Treasury integration
- Expense reports

### Customer & Supplier Profiles
- Contact information management
- Transaction history
- Balance tracking (receivables/payables)
- Payment history
- Credit limit management

### Event Logging & Audit Trail
- System event logging
- User action tracking
- Error logging with severity levels
- Automatic log cleanup (30-day retention)
- Filtered log retrieval

---

## Backup & Recovery

### Manual Backup

- User-initiated export to JSON file
- Saved outside browser (user's disk)
- Contains all IndexedDB data
- Dynamic store discovery (future-proof)
- Atomic restore with validation

### Restore Process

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

---

## Offline Limitations

### What Works Offline

- All CRUD operations
- Business calculations (pricing, totals, balances)
- UI interactions
- Local data queries
- Report generation
- Inventory management
- Transaction processing

### What Requires Online

- Initial registration
- License activation
- Data synchronization
- Subscription renewal
- Account recovery
- Permission updates
- Cloud backup

---

## Progressive Web App (PWA)

### Capabilities

- **Installable**: Add to home screen
- **Offline Assets**: Service Worker caching
- **App-like Experience**: Full-screen mode
- **Fast Loading**: Cached resources
- **Update Notifications**: Automatic update detection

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

## Scalability Considerations

### Current Architecture

- **Modular Services**: Separated business logic
- **Schema Validation**: Consistent data structure
- **Indexed Queries**: Performance optimization
- **Event Logging**: Audit trail and debugging
- **Atomic Transactions**: Data consistency

### Future Enhancements

**Multi-User Support:**
- Role-based permissions
- User authentication
- Activity logging per user
- Concurrent access handling

**Advanced Features:**
- Reporting and analytics dashboard
- Multi-branch support
- Advanced inventory (batches, serials, expiry)
- Integration APIs (REST/GraphQL)
- Barcode scanning
- Receipt printing

**Performance:**
- Pagination for large datasets
- Background sync
- Incremental loading
- Query optimization
- Cache strategies

### Architecture Benefits

- **Modular Design**: Easy to add new modules
- **Offline-First**: Scales to poor connectivity
- **IndexedDB**: Handles large datasets
- **Revision-Based Sync**: Reliable conflict resolution
- **Event Sourcing**: Complete audit trail

---

## Security Best Practices

### Client-Side

- Never trust device time
- Always verify checksums
- Validate input data
- Sanitize user input
- Use HTTPS only
- Secure configuration storage

### Server-Side

- Validate all incoming data
- Re-check permissions
- Use secure JWT signing
- Rate limit API calls
- Log security events
- Implement CORS properly

### User Education

- Emphasize restore password importance
- Explain offline limitations
- Clarify license binding
- Promote regular backups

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

**Backend:**
- Node.js
- MongoDB 6.20.0 (license and sync data)
- Mongoose 8.19.2 (ODM)
- JWT for authentication

**Database:**
- IndexedDB (client-side, version 20)
- MongoDB (server-side)

**Deployment:**
- Client: Static hosting or CDN (Vercel, Netlify)
- Server: Cloud platform (AWS, Azure, etc.)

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
│   ├── api/                    # API routes
│   ├── components/             # Shared components
│   ├── core/
│   │   ├── schemas/           # Data schemas
│   │   ├── services/          # Business logic
│   │   └── validators/        # Input validation
│   ├── features/              # Feature modules
│   ├── hooks/                 # Custom React hooks
│   ├── utils/                 # Utilities
│   └── [locale]/              # Localized routes
├── components/                # Global components
├── constants/                 # App constants
├── i18n/                      # Internationalization
├── lib/                       # Libraries
└── models/                    # Data models

docs/                          # Documentation
messages/                      # Translation files
public/                        # Static assets
scripts/                       # Build scripts
```

### Testing Strategy

- Unit tests for business logic
- Integration tests for sync
- E2E tests for user flows
- Offline scenario testing
- Price calculation validation
- Inventory accuracy tests

### Deployment

- Build optimized production bundle
- Deploy static assets to CDN
- Configure service worker
- Update server endpoints
- Test offline functionality

---

## Key Services

### Core Services

- `item.service.js` - Product management with auto-pricing
- `sale.service.js` - Sales transaction processing
- `purchase.service.js` - Purchase transaction processing
- `stock.service.js` - Inventory management
- `customer.service.js` - Customer management
- `supplier.service.js` - Supplier management
- `treasury.service.js` - Cash flow management
- `expense.service.js` - Expense tracking
- `priceHistory.service.js` - Price tracking and analytics
- `log.service.js` - Event logging
- `backup.service.js` - Data backup and restore
- `location.service.js` - Multi-location management

### Payment Services

- `customerPayment.service.js` - Customer payment processing
- `supplierPayment.service.js` - Supplier payment processing

### Return Services

- `saleReturn.service.js` - Sales return processing
- `purchaseReturn.service.js` - Purchase return processing

---

## Conclusion

This ERP system balances offline reliability with online security, providing users with a desktop-like experience in the browser. The architecture supports future growth while maintaining simplicity and performance.

**Core Philosophy**: Work offline by default, sync when possible, trust the server ultimately.

**Key Strengths:**
- ✅ True offline-first operation
- ✅ Automatic pricing with audit trail
- ✅ Multi-location inventory
- ✅ Complete transaction management
- ✅ Internationalization (AR/EN)
- ✅ Event logging and audit trail
- ✅ Secure license management
- ✅ PWA capabilities
- ✅ Modular and scalable architecture

---

**Last Updated**: February 2026  
**Database Version**: 20  
**App Version**: 1.2.6
