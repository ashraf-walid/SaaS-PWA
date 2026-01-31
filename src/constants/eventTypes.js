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

  // ======================
  // Purchase Events
  // ======================
  PURCHASE_CREATED: 'PURCHASE_CREATED',
  PURCHASE_CREATE_FAILED: 'PURCHASE_CREATE_FAILED',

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
