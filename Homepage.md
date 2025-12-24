# Home Page Design

## Functional Purpose

Upon opening the application, the home page should immediately answer the user's questions:

- ✅ Is the system ready to use?
- ✅ Is the license valid?
- ✅ Am I online or offline?
- ✅ Where do I go now?
- ✅ Is anything down?

---

## General Interface Structure

The page is divided into **4 distinct layers**:

```
┌─────────────────────────────┐
│ ① Top Status Bar            │
├───────────────┬─────────────┤
│ ② Side Menu   │             │
│               │ ③ Main View │
│               │             │
│               │             │
├───────────────┴─────────────┤
│ ④ System Footer / Alerts    │
└─────────────────────────────┘
```

---

## ① Top Status Bar

**Contains:**

### � rLicense Status
- 🟢 Active
- 🟡 Under Review
- 🔴 Expired / Rejected

### 🌐 Connection Status
- Online
- Offline
- Syncing…

### 🏪 Business Name
- From Configuration Data

### ⚙️ Settings Button
- Partially locked depending on status

---

## ② Side Menu

```
📊 Home
────────────
🧾 Sales
🛒 Purchases
� PItems
────────────
👤 Customers
🏭 Suppliers
────────────
💰 Cash
🧾 Expenses
────────────
⚙️ Settings
```

### Important Rules:

- ❌ Do not display anything that is not working
- 🔒 **Locked Items:**
  - Appear in a dim color
  - With an icon 🔒
- The list does not change by page
- It is static (App Shell)

---

## ③ Main View

### A) Quick Actions (Large, Clear Buttons)
- ✔ Highest daily usage
- ✔ Fastest access

### B) System Overview

**Impossible to tamper with:**
- Number of Items
- Number of Invoices Today
- Cash Status (Approximate)

### C) Alerts/Notifications
- Subscription expires in X days
- No syncing for X days
- Sync errors

---

## ④ System Footer / Alerts

Small area at the bottom of the app:

- Last Sync
- Technical Errors
- System Messages

**Design Principles:**
- 📌 No annoying pop-up notifications
- 📌 No unnecessary toasts

---

## Scalability

**The design is scalable.**

You can later add:
- ✅ Widgets
- ✅ Reports
- ✅ Roles
- ✅ Branches

**Without breaking:**
- The interface
- The routing
- Security