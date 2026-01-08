/**
 * Security & Verification Utilities
 * Implements multi-layered client-side protection for offline licenses.
 * 
 * Architecture Update:
 * - IndexedDB is now the single source of truth
 * - localStorage only stores session flags (no sensitive data)
 * - Cross-storage verification removed (no longer needed)
 * - Security layers: Checksum + License Logic
 */

// Simple checksum generator using Web Crypto API
// Sorts keys to ensure consistent hashing regardless of property order
async function generateChecksum(data) {
    // Recursively sort object keys for deterministic JSON serialization
    const sortedData = sortObjectKeys(data);
    const msgBuffer = new TextEncoder().encode(JSON.stringify(sortedData));
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Helper function to recursively sort object keys
function sortObjectKeys(obj) {
    if (obj === null || typeof obj !== 'object' || obj instanceof Date) {
        return obj;
    }

    if (Array.isArray(obj)) {
        return obj.map(sortObjectKeys);
    }

    return Object.keys(obj)
        .sort()
        .reduce((sorted, key) => {
            sorted[key] = sortObjectKeys(obj[key]);
            return sorted;
        }, {});
}

// Parse JWT payload without validation (validation happens via checksum & logic)
function parseJwt(token) {
    try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function (c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        return JSON.parse(jsonPayload);
    } catch (e) {
        return null;
    }
}

/**
 * Layer 1: Verify Storage Integrity
 * Checks if LocalStorage and IndexedDB (if available) match.
 */
export async function verifyStorageIntegrity(localData, dbData) {
    if (!localData || !dbData) return false;

    // Critical fields must match
    if (localData.deviceId !== dbData.deviceId) return false;
    if (localData.licenseToken !== dbData.licenseToken) return false;

    return true;
}

/**
 * Layer 2: Tamper Protection (Checksum)
 * Verifies that the data has not been modified using a stored checksum.
 */
export async function verifyChecksum(config) {
    if (!config || !config._s) return false; // _s is our signature/checksum key

    // Extract signature and clean config
    const { _s, ...cleanConfig } = config;

    // Re-calculate hash
    const calculatedHash = await generateChecksum(cleanConfig);
    console.log("calculatedHash: ", calculatedHash);
    console.log("_s: ", _s);
    return calculatedHash === _s;
}

/**
 * Layer 3: Logic Verification
 * Checks license expiration and device binding.
 */
export function verifyLicenseLogic(config) {
    if (!config.licenseToken || !config.deviceId) return false;

    const payload = parseJwt(config.licenseToken);
    if (!payload) return false;

    // 1. Check Device Binding
    if (payload.deviceId !== config.deviceId) {
        console.error('Security Violation: Token bound to different device.');
        return false;
    }

    // 2. Check Expiration
    const now = Date.now() / 1000;
    if (payload.exp && payload.exp < now) {
        console.error('Security Violation: License expired.');
        return false;
    }

    if (payload.expiresAt) {
        const expDate = new Date(payload.expiresAt).getTime();
        if (expDate < Date.now()) {
            console.error('Security Violation: License expired (date check).');
            return false;
        }
    }

    return true;
}

export async function createSecureConfig(data) {
    // Ensure ID is part of the data being hashed to prevent mismatch when stored
    const dataWithId = { ...data, id: 'config' };
    const checksum = await generateChecksum(dataWithId);
    console.log("Checksum generated: " + checksum);
    return { ...dataWithId, _s: checksum };
}

/**
 * Main Verification Entry Point (IndexedDB-only version)
 */
export async function verifySystemIntegrity(config) {
    try {
        // 1. Checksum Verification (Tamper Proofing)
        if (!await verifyChecksum(config)) {
            console.error('Integrity Check Failed: Checksum Mismatch (Data Tampered)');
            return false;
        }

        // 2. Logic/Business Rules verification
        if (!verifyLicenseLogic(config)) {
            console.error('Integrity Check Failed: Logic Violation');
            return false;
        }

        return true;
    } catch (error) {
        console.error('Verification Error:', error);
        return false;
    }
}
