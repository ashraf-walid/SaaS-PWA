import { openDB } from 'idb';

const DB_NAME = 'app-db';
const STORE_NAME = 'app-config';

export const initDB = async () => {
    return openDB(DB_NAME, 1, {
        upgrade(db) {
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            }
        },
    });
};

export const saveConfig = async (config) => {
    const db = await initDB();
    await db.put(STORE_NAME, { id: 'config', ...config });
};

export const getConfig = async () => {
    const db = await initDB();
    return db.get(STORE_NAME, 'config');
};
