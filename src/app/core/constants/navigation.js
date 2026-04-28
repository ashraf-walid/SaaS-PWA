/**
 * Central Navigation Configuration
 * Used to maintain consistency across SideMenu, TopStatusBar, and Dashboard Quick Actions.
 */

export const NAVIGATION_CONFIG = [
    {
        id: 'home',
        label: 'home',
        icon: 'Home',
        href: '/dashboard',
        resource: 'dashboard',
    },
    { divider: true },
    {
        id: 'sales',
        label: 'sales',
        icon: 'Receipt',
        href: '/dashboard/sales',
        resource: 'sales',
        quickActions: [
            { id: 'sales_new_invoice', label: 'sales_quick.new_invoice', dashLabel: 'sales_invoice', href: '/dashboard/sales/new', icon: 'Plus', color: 'green', dashboard: true, dashIcon: '📈' },
            { id: 'sales_history', label: 'sales_quick.history', href: '/dashboard/sales', icon: 'List', color: 'blue', skipLock: true },
            { id: 'sales_collection', label: 'sales_quick.collection', dashLabel: 'register_collection', href: '/dashboard/sales/collection', icon: 'Banknote', color: 'purple', dashboard: true, dashIcon: '💵', dashVariant: 'green' },
            { id: 'sales_return_action', label: 'sales_quick.return', dashLabel: 'sales_return', href: '/dashboard/sales/return', icon: 'RotateCcw', color: 'red', dashboard: true, dashIcon: '↩️', dashVariant: 'red' },
        ]
    },
    {
        id: 'sales_return',
        label: 'sales_return',
        icon: 'CornerUpLeft',
        href: '/dashboard/sales/return',
        resource: 'sales',
        sideMenuOnly: true,
    },
    {
        id: 'purchases',
        label: 'purchases',
        icon: 'ShoppingCart',
        href: '/dashboard/purchases',
        resource: 'purchases',
        quickActions: [
            { id: 'purchases_new_invoice', label: 'purchases_quick.new_invoice', dashLabel: 'purchase_invoice', href: '/dashboard/purchases/new', icon: 'Plus', color: 'orange', dashboard: true, dashIcon: '🛒' },
            { id: 'purchases_history', label: 'purchases_quick.history', href: '/dashboard/purchases', icon: 'List', color: 'cyan', skipLock: true },
            { id: 'purchases_payment', label: 'purchases_quick.payment', dashLabel: 'register_payment', href: '/dashboard/purchases/payment', icon: 'Wallet', color: 'indigo', dashboard: true, dashIcon: '💸', dashVariant: 'red' },
            { id: 'purchases_return_action', label: 'purchases_quick.return', dashLabel: 'purchase_return', href: '/dashboard/purchases/return', icon: 'RotateCcw', color: 'rose', dashboard: true, dashIcon: '🔙', dashVariant: 'amber' },
        ]
    },
    {
        id: 'purchases_return',
        label: 'purchases_return',
        icon: 'CornerUpRight',
        href: '/dashboard/purchases/return',
        resource: 'purchases',
        sideMenuOnly: true,
    },
    {
        id: 'items',
        label: 'items',
        icon: 'Package',
        href: '/items',
        resource: 'items',
        quickActions: [
            { id: 'items_new_item', label: 'items_quick.new_item', dashLabel: 'add_item', href: '/items/add', icon: 'Plus', color: 'teal', dashboard: true, dashIcon: '📦' },
            { id: 'items_all_items', label: 'items_quick.all_items', href: '/items', icon: 'List', color: 'violet', skipLock: true },
            { id: 'items_import', label: 'items_quick.import', href: '/items/import', icon: 'Upload', color: 'amber' },
        ]
    },
    {
        id: 'stock_transfer',
        label: 'stock_transfer',
        icon: 'Truck',
        href: '/inventory/transfer',
        resource: 'locations',
        dashboard: true,
        dashIcon: '🚛',
        dashLabel: 'stock_transfer'
    },
    {
        id: 'reconciliation',
        label: 'reconciliation',
        icon: 'ClipboardList',
        href: '/inventory/reconciliation',
        resource: 'locations',
    },
    { divider: true },
    {
        id: 'locations',
        label: 'locations',
        icon: 'MapPin',
        href: '/locations',
        resource: 'locations',
    },
    {
        id: 'customers',
        label: 'customers',
        icon: 'Users',
        href: '/customers',
        resource: 'customers',
        quickActions: [
            { id: 'customers_new_customer', label: 'customers_quick.new_customer', dashLabel: 'new_customer', href: '/customers/add', icon: 'Plus', color: 'pink', dashboard: true, dashIcon: '👤' },
            { id: 'customers_all_customers', label: 'customers_quick.all_customers', href: '/customers', icon: 'Users', color: 'sky', skipLock: true },
        ]
    },
    {
        id: 'suppliers',
        label: 'suppliers',
        icon: 'Factory',
        href: '/suppliers',
        resource: 'suppliers',
        quickActions: [
            { id: 'suppliers_new_supplier', label: 'suppliers_quick.new_supplier', dashLabel: 'new_supplier', href: '/suppliers/add', icon: 'Plus', color: 'emerald', dashboard: true, dashIcon: '🏗️' },
            { id: 'suppliers_all_suppliers', label: 'suppliers_quick.all_suppliers', href: '/suppliers', icon: 'Factory', color: 'fuchsia', skipLock: true },
        ]
    },
    { divider: true },
    {
        id: 'treasury',
        label: 'treasury',
        icon: 'Wallet',
        href: '/treasury',
        resource: 'treasury',
    },
    {
        id: 'expenses',
        label: 'expenses',
        icon: 'Receipt',
        href: '/expenses',
        resource: 'expenses',
    },
    {
        id: 'reports',
        label: 'profit_report',
        icon: 'BarChart3',
        href: '/dashboard/reports/profit',
        resource: 'reports',
    },
    { divider: true },
    {
        id: 'settings',
        label: 'settings',
        icon: 'Settings',
        href: '/settings',
        resource: 'settings',
    },
];
