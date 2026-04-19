// constants/eventTypes.js

/**
 * Event Types Registry
 * --------------------
 * All event types used in the system must be defined here.
 * This prevents duplication, typos, and inconsistent naming.
 */

export const EVENT_TYPES = {

  // ======================
  // Sales Events
  // ======================
  SALE_CREATED: 'SALE_CREATED',
  SALE_CREATE_FAILED: 'SALE_CREATE_FAILED',
  SALE_UPDATED: 'SALE_UPDATED',
  SALE_DELETED: 'SALE_DELETED',
  SALE_RETURN_CREATED: 'SALE_RETURN_CREATED',

  // ======================
  // Purchase Events
  // ======================
  PURCHASE_CREATED: 'PURCHASE_CREATED',
  PURCHASE_CREATE_FAILED: 'PURCHASE_CREATE_FAILED',
  PURCHASE_RETURN_CREATED: 'PURCHASE_RETURN_CREATED',

  // ======================
  // Customer & Supplier Events
  // ======================
  CUSTOMER_CREATED: 'CUSTOMER_CREATED',
  CUSTOMER_UPDATED: 'CUSTOMER_UPDATED',
  CUSTOMER_PAYMENT_CREATED: 'CUSTOMER_PAYMENT_CREATED',

  SUPPLIER_CREATED: 'SUPPLIER_CREATED',
  SUPPLIER_UPDATED: 'SUPPLIER_UPDATED',
  SUPPLIER_PAYMENT_CREATED: 'SUPPLIER_PAYMENT_CREATED',

  // ======================
  // Item & Category Events
  // ======================
  ITEM_CREATED: 'ITEM_CREATED',
  ITEM_UPDATED: 'ITEM_UPDATED',
  ITEM_DELETED: 'ITEM_DELETED',
  ITEM_IMPORT_SUCCESS: 'ITEM_IMPORT_SUCCESS',

  CATEGORY_CREATED: 'CATEGORY_CREATED',
  CATEGORY_UPDATED: 'CATEGORY_UPDATED',

  // ======================
  // Location Events
  // ======================
  LOCATION_CREATED: 'LOCATION_CREATED',
  LOCATION_UPDATED: 'LOCATION_UPDATED',
  LOCATION_DELETED: 'LOCATION_DELETED',

  // ======================
  // Stock Events
  // ======================
  STOCK_DECREASED: 'STOCK_DECREASED',
  STOCK_INCREASED: 'STOCK_INCREASED',
  STOCK_UPDATE_FAILED: 'STOCK_UPDATE_FAILED',
  STOCK_MISMATCH_DETECTED: 'STOCK_MISMATCH_DETECTED',

  // ======================
  // Cash / Treasury Events
  // ======================
  CASH_IN: 'CASH_IN',
  CASH_OUT: 'CASH_OUT',
  CASH_OPERATION_FAILED: 'CASH_OPERATION_FAILED',

  // ======================
  // System / State Events
  // ======================
  APP_WENT_OFFLINE: 'APP_WENT_OFFLINE',
  APP_WENT_ONLINE: 'APP_WENT_ONLINE',

  SYNC_STARTED: 'SYNC_STARTED',
  SYNC_COMPLETED: 'SYNC_COMPLETED',
  SYNC_FAILED: 'SYNC_FAILED',

  // ======================
  // License / Security Events
  // ======================
  LICENSE_EXPIRED: 'LICENSE_EXPIRED',
  LICENSE_INVALID: 'LICENSE_INVALID',
  ACTION_BLOCKED_LICENSE: 'ACTION_BLOCKED_LICENSE',
};
