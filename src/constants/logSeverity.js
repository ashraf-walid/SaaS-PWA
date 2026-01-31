// constants/logSeverity.js

/**
 * Log Severity Levels
 * -------------------
 * INFO: Normal system operations (e.g. Sale created, Login success)
 * WARNING: Validated errors or non-blocking issues (e.g. Low stock, Invalid input)
 * ERROR: Operation failed but system is stable (e.g. Transaction error, Network fail)
 * CRITICAL: Data integrity at risk or major system failure (e.g. DB corruption)
 */
export const LOG_SEVERITY = {
  INFO: 'INFO',
  WARNING: 'WARNING',
  ERROR: 'ERROR',
  CRITICAL: 'CRITICAL',
};
