# Offline-First ERP Web Application

## Overview

A modern, scalable ERP system designed to operate primarily offline while maintaining secure synchronization with a central licensing and data server. Built as a Progressive Web App (PWA), the application provides desktop-like reliability within a browser environment.

---

## Architecture Principles

### Offline-First Design

- **Primary Operation Mode**: Offline
- **Local Database**: IndexedDB (50MB+ capacity)
- **Session Management**: Lightweight localStorage flags
- **Network**: Optional, used only for sync and validation

### Client-Server Relationship

**Client Responsibilities:**
- All business logic execution
- Data storage and retrieval
- UI rendering and user interactions
- Offline license validation (limited trust)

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

**Server-Side Security (Final Authority):**
- License activation approval
- Token generation and signing
- Permission re-validation
- Conflict resolution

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

**Stores:**
- Products and inventory
- Customers and suppliers
- Sales and purchase transactions
- Cash movements
- Expenses
- User configuration
- License data

**Benefits:**
- Large capacity (50MB+)
- Asynchronous operations
- Structured data storage
- Transaction support

### localStorage (Secondary)

**Stores:**
- Session flag only (`app_session`: `'active'` | `'pending'` | `null`)

**Purpose:**
- Fast synchronous session check
- Routing decisions
- No sensitive data

---

## Synchronization Mechanism

### Sync Queue

- Every offline change is logged to `sync_queue`
- Each record has a `revision` number (incremental)
- Conflict resolution uses revision, not timestamps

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

## Phase 1 Features

### Core Modules

**Sales Management**
- Create sales invoices
- Track customer transactions
- Calculate totals and taxes

**Purchase Management**
- Record supplier purchases
- Manage purchase orders
- Track payables

**Product Management**
- Add/edit products
- SKU and category management
- Pricing (cost and sell)
- Stock levels and alerts

**Inventory Control**
- Track quantity changes
- Minimum stock alerts
- Unit management (pcs, kg, box)

**Cash Management**
- Cash in/out tracking
- Treasury balance
- Transaction history

**Expense Tracking**
- Record business expenses
- Categorization
- Date and amount tracking

**Customer & Supplier Profiles**
- Contact information
- Transaction history
- Balance tracking

---

## Backup & Recovery

### Manual Backup

- User-initiated export to JSON file
- Saved outside browser (user's disk)
- Contains all IndexedDB data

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
- Business calculations
- UI interactions
- Local data queries
- Report generation

### What Requires Online

- Initial registration
- License activation
- Data synchronization
- Subscription renewal
- Account recovery
- Permission updates

---

## Progressive Web App (PWA)

### Capabilities

- **Installable**: Add to home screen
- **Offline Assets**: Service Worker caching
- **App-like Experience**: Full-screen mode
- **Fast Loading**: Cached resources

### Service Worker Role

- Caches application files (HTML, CSS, JS)
- Enables offline loading
- Intercepts network requests
- **Does NOT** handle business logic or security

---

## Scalability Considerations

### Future Enhancements

**Multi-User Support:**
- Role-based permissions
- User authentication
- Activity logging

**Advanced Features:**
- Reporting and analytics
- Multi-branch support
- Advanced inventory (batches, serials)
- Integration APIs

**Performance:**
- Indexed queries
- Pagination
- Background sync
- Incremental loading

### Architecture Benefits

- **Modular Design**: Easy to add new modules
- **Offline-First**: Scales to poor connectivity
- **IndexedDB**: Handles large datasets
- **Revision-Based Sync**: Reliable conflict resolution

---

## Security Best Practices

### Client-Side

- Never trust device time
- Always verify checksums
- Validate input data
- Sanitize user input
- Use HTTPS only

### Server-Side

- Validate all incoming data
- Re-check permissions
- Use secure JWT signing
- Rate limit API calls
- Log security events

### User Education

- Emphasize restore password importance
- Explain offline limitations
- Clarify license binding
- Promote regular backups

---

## Technology Stack

**Frontend:**
- Next.js (React framework)
- Tailwind CSS (styling)
- IndexedDB via `idb` library

**Backend:**
- Node.js
- MongoDB (license and sync data)
- JWT for authentication

**Deployment:**
- Client: Static hosting or CDN
- Server: Cloud platform (AWS, Azure, etc.)

---

## Development Workflow

### Local Development

1. Run development server
2. Test offline functionality
3. Simulate license states
4. Test sync scenarios

### Testing Strategy

- Unit tests for business logic
- Integration tests for sync
- E2E tests for user flows
- Offline scenario testing

### Deployment

- Build optimized production bundle
- Deploy static assets
- Configure service worker
- Update server endpoints

---

## Conclusion

This ERP system balances offline reliability with online security, providing users with a desktop-like experience in the browser. The architecture supports future growth while maintaining simplicity and performance.

**Core Philosophy**: Work offline by default, sync when possible, trust the server ultimately.
