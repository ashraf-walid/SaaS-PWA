## Initialization Page

### Page Objectives

- Introduce the user to the application
- Link the application to a person/business
- Create a local device ID
- Verify subscription
- Issue License Token

### Section 1️⃣: Business Activity Data (Required)

- Fields:

* Business Name
* Currency (Fixed: EGP - Egyptian Pound)

### Section 2️⃣: Owner's Information (Required)

- This is the license holder.

- Fields:

* Full Name 
* Email 
* Phone Number 

### Section 3️⃣: Choosing a Subscription Plan (Required)

- Fields:

* Monthly
* Yearly
* Trial

Selecting a plan only creates a subscription request.
Access to the application is blocked until the request is approved.


### Section 4️⃣: Confirmation (Required)

What technically happens when you press the confirmation button after filling in all the data?

Submit Initialization Form
↓
Generate Device ID (locally)
↓
Send subscription request to server
↓
Server validates request format
↓
Create Account + Subscription Request (PENDING)
↓
Return request status (PENDING_APPROVAL)
↓
Save initialization data locally
↓
Redirect to "Waiting for Approval" screen

* After the manager's approval:

User opens app again
↓
App checks subscription status (polls every 20 seconds)
↓
Server returns ACTIVE
↓
Issue License Token + Restore Password
↓
Return token + serverTime + restorePassword
↓
Display Restore Password to user (IMPORTANT: Must be saved)
↓
Add security layer (checksum) to config
↓
Save token + restorePassword locally (localStorage + IndexedDB)
↓
Mark app as fully initialized
↓
User clicks "Continue to Dashboard"
↓
Redirect to main app


### Subscription States

- PENDING_APPROVAL  
  The user has submitted the request but cannot use the app yet.

- ACTIVE  
  Subscription approved and License Token issued.

- REJECTED  
  Request declined. No token is issued.

- EXPIRED  
  Subscription expired. App access is restricted.


### Important Notes

**1. Manual Approval Required**

Submitting the initialization form does NOT automatically activate the application.

The user submits a **subscription request**, which must be approved by the server administrator
(manual payment confirmation) before a License Token is issued.

If the subscription is pending, the user is redirected to a
"Waiting for Subscription Approval" screen.

**2. Restore Password**

Upon approval, the system generates a unique **Restore Password** (8-character code).

This password is displayed ONCE to the user and must be saved securely.

It allows the user to restore their active subscription on a new device or after data loss.

**3. Smart Restore Feature**

Users can restore an existing active subscription by providing:
- Email address
- Phone number  
- Restore Password

If all credentials match an ACTIVE subscription, the system:
- Retrieves the existing license token
- Restores the device binding
- Immediately redirects to the dashboard (no approval needed)


## Example of Event Flow

### New Registration Flow

1️⃣ The user opens the application
2️⃣ They fill in the configuration data
3️⃣ The following is created:

* Device ID (server-generated UUID)
* Subscription Request (PENDING)
* Initialization Data (saved locally)

4️⃣ The user is redirected to the "Waiting for Approval" screen
5️⃣ The app polls the server every 20 seconds to check status
6️⃣ When approved:
   * License Token is issued
   * Restore Password is generated
   * Password is displayed to user (must save it!)
   * Data is secured with checksum
   * User clicks "Continue to Dashboard"

### Restore Subscription Flow

1️⃣ User clicks "Already have an account? Restore subscription"
2️⃣ User enters:
   * Email address
   * Phone number
   * Restore Password (8-character code)

3️⃣ System validates credentials
4️⃣ If match found with ACTIVE subscription:
   * Existing license token is retrieved
   * Device binding is restored
   * User is immediately redirected to dashboard

5️⃣ If no match or subscription not active:
   * Error message is displayed
   * User can retry or register new account

## Technical Implementation Details

### Security Layer

All configuration data is secured with a checksum before storage:
- Prevents tampering with local data
- Validates data integrity on app load
- Uses `createSecureConfig()` utility

### Status Polling

The waiting approval page polls `/api/check-status` every 20 seconds:
- Checks if subscription status changed to ACTIVE
- Retrieves license token when approved
- Automatically updates UI based on status

### Data Storage

Configuration is stored in two locations:
- **localStorage**: Quick access for app initialization
- **IndexedDB**: Persistent offline storage with backup capability