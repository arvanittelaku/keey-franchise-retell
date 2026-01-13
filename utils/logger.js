/**
 * Structured Logging Utility
 * Provides consistent logging format across the application
 */

const LOG_LEVELS = {
  ERROR: 0,
  WARN: 1,
  INFO: 2,
  DEBUG: 3
};

const currentLogLevel = LOG_LEVELS[process.env.LOG_LEVEL?.toUpperCase()] ?? LOG_LEVELS.INFO;

/**
 * Format log entry
 */
function formatLog(level, message, data = {}) {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    level,
    message,
    ...data
  };
  
  // In production, return JSON; in development, return formatted string
  if (process.env.NODE_ENV === 'production') {
    return JSON.stringify(logEntry);
  } else {
    // Pretty format for development
    const emoji = {
      ERROR: '❌',
      WARN: '⚠️',
      INFO: 'ℹ️',
      DEBUG: '🔍'
    }[level] || '📝';
    
    return `${emoji} [${timestamp}] ${level}: ${message}${Object.keys(data).length > 0 ? ' ' + JSON.stringify(data, null, 2) : ''}`;
  }
}

/**
 * Log error
 */
export function logError(message, error = null, data = {}) {
  if (LOG_LEVELS.ERROR <= currentLogLevel) {
    const errorData = {
      ...data,
      error: error ? {
        message: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      } : undefined
    };
    console.error(formatLog('ERROR', message, errorData));
  }
}

/**
 * Log warning
 */
export function logWarn(message, data = {}) {
  if (LOG_LEVELS.WARN <= currentLogLevel) {
    console.warn(formatLog('WARN', message, data));
  }
}

/**
 * Log info
 */
export function logInfo(message, data = {}) {
  if (LOG_LEVELS.INFO <= currentLogLevel) {
    console.log(formatLog('INFO', message, data));
  }
}

/**
 * Log debug
 */
export function logDebug(message, data = {}) {
  if (LOG_LEVELS.DEBUG <= currentLogLevel) {
    console.log(formatLog('DEBUG', message, data));
  }
}

/**
 * Sanitize sensitive data from logs
 */
export function sanitizeForLogging(data) {
  if (!data || typeof data !== 'object') {
    return data;
  }
  
  const sensitiveKeys = ['api_key', 'apiKey', 'token', 'authorization', 'password', 'secret'];
  const sanitized = { ...data };
  
  for (const key in sanitized) {
    const lowerKey = key.toLowerCase();
    if (sensitiveKeys.some(sk => lowerKey.includes(sk))) {
      sanitized[key] = '***REDACTED***';
    } else if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
      sanitized[key] = sanitizeForLogging(sanitized[key]);
    }
  }
  
  return sanitized;
}

