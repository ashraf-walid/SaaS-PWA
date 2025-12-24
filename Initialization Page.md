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
* Currency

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
App checks subscription status
↓
Server returns ACTIVE
↓
Issue License Token
↓
Return token + serverTime
↓
Save token locally
↓
Mark app as fully initialized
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


### Important Note

Submitting the initialization form does NOT automatically activate the application.

The user submits a **subscription request**, which must be approved by the server administrator
(manual payment confirmation) before a License Token is issued.

If the subscription is pending, the user is redirected to a
"Waiting for Subscription Approval" screen.


## Example of event flow

1️⃣ The user opens the application
2️⃣ They fill in the configuration data
3️⃣ The following is created:

* Device ID (locally)
* Subscription Request (PENDING)
* Initialization Data (locally)

4️⃣ The user is redirected to the "Waiting for Approval" screen