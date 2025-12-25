# Dashboard Layout Pattern

## Overview
This document explains the consistent layout pattern used across all authenticated pages in the SaaS PWA application.

## Architecture

### DashboardLayout Component
Located at: `src/app/components/DashboardLayout.jsx`

This is a **reusable layout wrapper** that provides:
1. **Security verification** - Checks session and IndexedDB data
2. **TopStatusBar** - Shows license status, connection status, and business name
3. **SideMenu** - Navigation menu (locked when license is not ACTIVE)
4. **Main content area** - Where page-specific content is rendered
5. **SystemFooter** - Shows sync status and version

### Structure
```
┌─────────────────────────────────────────────┐
│           TopStatusBar                       │
│  🟢 نشط | 📶 متصل | 🏪 Business Name       │
├──────────┬──────────────────────────────────┤
│          │                                   │
│ SideMenu │     Main Content Area             │
│          │     (children prop)               │
│  الرئيسية │                                   │
│  المبيعات │                                   │
│  المشتريات│                                   │
│  الأصناف │                                   │
│          │                                   │
├──────────┴──────────────────────────────────┤
│           SystemFooter                       │
│  آخر مزامنة: ... | ● متصل | v1.0.0          │
└─────────────────────────────────────────────┘
```

## Usage

### ✅ Correct Usage
Wrap your page component with `DashboardLayout`:

```jsx
import DashboardLayout from '@/app/components/DashboardLayout';
import YourComponent from '@/app/features/YourComponent';

export default function YourPage() {
  return (
    <DashboardLayout>
      <YourComponent />
    </DashboardLayout>
  );
}
```

### ❌ Incorrect Usage
Don't manually add SideMenu or create your own layout:

```jsx
// ❌ DON'T DO THIS
import { SideMenu } from '@/app/dashboard/page';

export default function YourPage() {
  return (
    <>
      <SideMenu />
      <YourComponent />
    </>
  );
}
```

## Component Guidelines

### Page Components
Page components (like `AddItem.jsx`) should:
- **NOT** include full-page backgrounds
- **NOT** include their own `min-h-screen` styling
- **FOCUS** on content-specific styling only
- Use `max-w-*` classes for content width constraints

### Example: AddItem Component
```jsx
export default function AddItem() {
  return (
    <div className="max-w-4xl mx-auto" dir="rtl">
      {/* Your content here */}
    </div>
  );
}
```

## Benefits

1. **Consistency** - All authenticated pages have the same layout structure
2. **Security** - Centralized authentication verification
3. **Maintainability** - Layout changes only need to be made in one place
4. **DRY Principle** - Don't Repeat Yourself
5. **License Control** - Menu items automatically lock based on license status

## Pages Using This Pattern

- ✅ `/items/add` - Add Item Page
- 🔄 `/sales/add` - Add Sales Invoice (to be updated)
- 🔄 `/purchases/add` - Add Purchase Invoice (to be updated)
- 🔄 `/customers/add` - Add Customer (to be updated)

## Special Case: Dashboard Page

The main dashboard page (`/dashboard/page.jsx`) doesn't use `DashboardLayout` because it has its own custom content (MainView component). However, it uses the same layout components internally to maintain consistency.

## Future Enhancements

Consider adding:
- Breadcrumb navigation
- Page title prop for dynamic header
- Loading states for content transitions
- Error boundaries
