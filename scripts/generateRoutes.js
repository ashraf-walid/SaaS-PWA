/**
 * Auto-generate routes list from file system
 * 
 * This script scans the src/app/[locale] directory and generates
 * a complete list of all routes for precaching.
 * 
 * Usage:
 *   node scripts/generateRoutes.js
 */

const fs = require('fs');
const path = require('path');

const LOCALE_DIR = path.join(__dirname, '../src/app/[locale]');
const OUTPUT_FILE = path.join(__dirname, '../src/app/utils/preloadRoutes.js');

const routes = new Set();

function scanDirectory(dir, basePath = '') {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    
    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const routePath = path.join(basePath, entry.name);
        
        if (entry.isDirectory()) {
            // Recursively scan subdirectories
            scanDirectory(fullPath, routePath);
        } else if (entry.name === 'page.jsx' || entry.name === 'page.js') {
            // Found a page, add its route
            let route = basePath.replace(/\\/g, '/'); // Convert Windows paths
            
            // Skip if it's the root page (already handled)
            if (route === '') {
                route = '/[locale]';
            } else {
                route = '/[locale]' + (route.startsWith('/') ? route : '/' + route);
            }
            
            routes.add(route);
        }
    }
}

// Scan the directory
console.log('🔍 Scanning routes...');
scanDirectory(LOCALE_DIR);

// Sort routes for better organization
const sortedRoutes = Array.from(routes).sort((a, b) => {
    // Sort by depth first, then alphabetically
    const depthA = (a.match(/\//g) || []).length;
    const depthB = (b.match(/\//g) || []).length;
    
    if (depthA !== depthB) {
        return depthA - depthB;
    }
    
    return a.localeCompare(b);
});

// Group routes by category
const grouped = {
    main: [],
    customers: [],
    purchases: [],
    sales: [],
    suppliers: [],
    items: [],
    locations: [],
    other: []
};

for (const route of sortedRoutes) {
    if (route.includes('/customers')) {
        grouped.customers.push(route);
    } else if (route.includes('/purchases')) {
        grouped.purchases.push(route);
    } else if (route.includes('/sales')) {
        grouped.sales.push(route);
    } else if (route.includes('/suppliers')) {
        grouped.suppliers.push(route);
    } else if (route.includes('/items')) {
        grouped.items.push(route);
    } else if (route.includes('/locations')) {
        grouped.locations.push(route);
    } else if (route.includes('/dashboard') || route.includes('/waiting-approval')) {
        grouped.main.push(route);
    } else {
        grouped.other.push(route);
    }
}

// Generate the output file
let output = `/**
 * Auto-generated routes list for precaching
 * Generated on: ${new Date().toISOString()}
 * Total routes: ${sortedRoutes.length}
 * 
 * DO NOT EDIT MANUALLY - Run 'node scripts/generateRoutes.js' to regenerate
 */

export const ROUTES = [
`;

// Add grouped routes with comments
if (grouped.main.length > 0) {
    output += `    // Main Dashboard (${grouped.main.length})\n`;
    grouped.main.forEach(route => {
        output += `    "${route}",\n`;
    });
    output += '\n';
}

if (grouped.customers.length > 0) {
    output += `    // Customers (${grouped.customers.length})\n`;
    grouped.customers.forEach(route => {
        output += `    "${route}",\n`;
    });
    output += '\n';
}

if (grouped.purchases.length > 0) {
    output += `    // Purchases (${grouped.purchases.length})\n`;
    grouped.purchases.forEach(route => {
        output += `    "${route}",\n`;
    });
    output += '\n';
}

if (grouped.sales.length > 0) {
    output += `    // Sales (${grouped.sales.length})\n`;
    grouped.sales.forEach(route => {
        output += `    "${route}",\n`;
    });
    output += '\n';
}

if (grouped.suppliers.length > 0) {
    output += `    // Suppliers (${grouped.suppliers.length})\n`;
    grouped.suppliers.forEach(route => {
        output += `    "${route}",\n`;
    });
    output += '\n';
}

if (grouped.items.length > 0) {
    output += `    // Items (${grouped.items.length})\n`;
    grouped.items.forEach(route => {
        output += `    "${route}",\n`;
    });
    output += '\n';
}

if (grouped.locations.length > 0) {
    output += `    // Locations (${grouped.locations.length})\n`;
    grouped.locations.forEach(route => {
        output += `    "${route}",\n`;
    });
    output += '\n';
}

if (grouped.other.length > 0) {
    output += `    // Other (${grouped.other.length})\n`;
    grouped.other.forEach(route => {
        output += `    "${route}",\n`;
    });
}

output += `];\n`;

// Write to file
fs.writeFileSync(OUTPUT_FILE, output, 'utf8');

console.log('✅ Routes generated successfully!');
console.log(`📊 Total routes: ${sortedRoutes.length}`);
console.log(`📁 Output: ${OUTPUT_FILE}`);
console.log('\n📋 Summary:');
console.log(`   - Main: ${grouped.main.length}`);
console.log(`   - Customers: ${grouped.customers.length}`);
console.log(`   - Purchases: ${grouped.purchases.length}`);
console.log(`   - Sales: ${grouped.sales.length}`);
console.log(`   - Suppliers: ${grouped.suppliers.length}`);
console.log(`   - Items: ${grouped.items.length}`);
console.log(`   - Locations: ${grouped.locations.length}`);
console.log(`   - Other: ${grouped.other.length}`);
