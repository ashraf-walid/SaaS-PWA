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
* Country (or Region)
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

### Section 4️⃣: Confirmation (Required)

What technically happens when you press the confirmation button after filling in all the data?

Submit Initialization Form
↓
Generate Device ID (locally)
↓
Send request to server
↓
Server validates data
↓
Create Account + Subscription
↓
Issue License Token
↓
Return token + serverTime
↓
Save locally
↓
Mark app as initialized
↓
Redirect to main app

