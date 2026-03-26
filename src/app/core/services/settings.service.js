import { initDB, trackDataChange } from "../../utils/db";

const STORE_NAME = "system_settings";

/**
 * Get a specific setting by key
 */
export async function getSetting(id, defaultValue = null) {
  try {
    const db = await initDB();
    const setting = await db.get(STORE_NAME, id);
    return setting ? setting.value : defaultValue;
  } catch (error) {
    console.error(`Error getting setting ${id}:`, error);
    return defaultValue;
  }
}

/**
 * Save a setting
 */
export async function saveSetting(id, value) {
  try {
    const db = await initDB();
    await db.put(STORE_NAME, {
      id,
      value,
      updatedAt: Date.now()
    });
    
    // Track that settings have changed locally
    trackDataChange();
    
    return { success: true };
  } catch (error) {
    console.error(`Error saving setting ${id}:`, error);
    return { success: false, error };
  }
}

/**
 * Get all pricing settings
 */
export async function getPricingSettings() {
  return {
    defaultProfitMargin: await getSetting('defaultProfitMargin', 15),
    // ... add more as needed (taxes, etc.)
  };
}
