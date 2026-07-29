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
    const sortedData = sortObjectKeys(data);
    const jsonString = JSON.stringify(sortedData);
    // Only log the keys being hashed to reduce console clutter
    console.log("🔍 Hash Input Keys:", Object.keys(sortedData).join(', '));
    const msgBuffer = new TextEncoder().encode(jsonString);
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
// A function that unpacks the data portion (payload) of the JWT token in the browser in a Unicode-safe manner, and returns it as a ready-to-use object, without external libraries.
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
    if (!config || !config._s) {
        console.warn("⚠️ No checksum found in config");
        return false;
    }

    const { _s, ...cleanConfig } = config;
    const calculatedHash = await generateChecksum(cleanConfig);

    if (calculatedHash !== _s) {
        console.group("❌ Integrity Failure Details");
        console.log("Expected (_s):", _s);
        console.log("Calculated:", calculatedHash);
        console.log("Clean Config:", cleanConfig);
        console.groupEnd();
        return false;
    }

    console.log("✅ Checksum Verified");
    return true;
}

/**
 * Layer 3: Logic Verification
 * Checks license expiration and device binding.
 */
export function verifyLicenseLogic(config) {
    // 0. Bypassing for initial/rejected states (No token expected yet)
    if (config.status === 'PENDING_APPROVAL' || config.status === 'REJECTED') return true;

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
        console.warn('License Status: License expired.');
        return 'EXPIRED';
    }

    if (payload.expiresAt) {
        const expDate = new Date(payload.expiresAt);
        // Allow the license to work throughout the expiry day (UTC)
        expDate.setUTCHours(23, 59, 59, 999);
        if (expDate.getTime() < Date.now()) {
            console.warn('License Status: License expired (date check).');
            return 'EXPIRED';
        }
    }

    // 3. Clock Manipulation Check (Anti-Cheat)
    // Detects if user moved system clock back to bypass expiration.
    if (config.lastVerifiedTime && (Date.now() + 3600000) < config.lastVerifiedTime) {
        console.error('Security Violation: System clock moved backward (Manipulation Detected).');
        return 'TAMPERED';
    }

    return true;
}

export async function createSecureConfig(data) {
    // 1. Strip existing checksum if present and ensure id is consistent
    const { _s: removedHash, ...cleanData } = data;
    const dataToHash = { ...cleanData, id: 'config' };

    // 2. Generate new checksum
    const checksum = await generateChecksum(dataToHash);
    console.log("🔒 New Checksum generated: " + checksum.substring(0, 8) + "...");

    // 3. Return the clean data with the new checksum
    return { ...dataToHash, _s: checksum };
}

/**
 * Main Verification Entry Point (IndexedDB-only version)
 */
export async function verifySystemIntegrity(config) {
    try {
        // 1. Checksum Verification (Tamper Proofing)
        const checksumValid = await verifyChecksum(config);

        // 2. Logic/Business Rules verification (JWT, DeviceId, Expiry)
        const logicResult = verifyLicenseLogic(config);

        if (!checksumValid) {
            console.warn('Integrity Check: Checksum mismatch detected.');

            // If the license logic (JWT) is still perfectly valid, we allow a "REPAIRABLE" state
            // This happens when structural updates (like adding sequence) happen without updating checksum
            if (logicResult === true) {
                console.info('Integrity Check: License logic is valid. Mark as REPAIRABLE.');
                return { isValid: false, reason: 'REPAIRABLE' };
            }

            console.error('Integrity Check Failed: Data Tampered');
            return { isValid: false, reason: 'TAMPERED' };
        }

        if (logicResult !== true) {
            console.warn('Integrity Check: Logic Note -', logicResult);
            return { isValid: false, reason: logicResult }; // e.g., 'EXPIRED'
        }

        return { isValid: true };
    } catch (error) {
        console.error('Verification Error:', error);
        return { isValid: false, reason: 'ERROR' };
    }
}

/**
 * Server Sync: Verifies local data with the server when online.
 * This ensures the license hasn't been revoked and updates the "lastVerifiedTime".
 */
export async function syncLicenseWithServer(currentConfig) {
    if (!navigator.onLine) return { status: 'OFFLINE' };

    try {
        console.log("🔄 Syncing license with server...");
        const response = await fetch('/api/check-status', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ deviceId: currentConfig.deviceId })
        });

        const serverData = await response.json();

        if (serverData.status === 'pending') {
            return { status: 'PENDING' };
        }

        if (serverData.status === 'approved') {
            if (serverData.licenseToken === currentConfig.licenseToken) {
                // Token unchanged — just refresh timestamp and checksum
                const updatedConfig = await createSecureConfig({
                    ...currentConfig,
                    lastVerifiedTime: Date.now(),
                    serverValidated: true
                });

                console.log("✅ Server Sync Successful (token unchanged)");
                return { status: 'SYNCED', config: updatedConfig };
            } else if (currentConfig.status === 'PENDING_APPROVAL') {
                // Let the waiting-approval page handle actually saving the licenseToken
                return { status: 'PENDING' };
            } else if (serverData.licenseToken) {
                // Server issued a fresh/updated token (e.g. trial→sync token rotation).
                // Accept the server token as the new authoritative token.
                const updatedConfig = await createSecureConfig({
                    ...currentConfig,
                    licenseToken: serverData.licenseToken,
                    lastVerifiedTime: Date.now(),
                    serverValidated: true
                });

                console.log("✅ Server Sync Successful (token updated by server)");
                return { status: 'SYNCED', config: updatedConfig };
            } else {
                // Server approved but sent no token — treat as unresolvable
                return { status: 'INVALID', reason: 'REVOKED' };
            }
        } else if (serverData.status === 'expired' || serverData.status === 'rejected') {
            return { status: 'INVALID', reason: serverData.status.toUpperCase() };
        } else {
            // pending — don't invalidate, just skip this sync cycle
            return { status: 'PENDING' };
        }
    } catch (error) {
        console.error("❌ Sync Error:", error);
        return { status: 'ERROR' };
    }
}
