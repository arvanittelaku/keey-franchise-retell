/**
 * Rate Limiting Middleware
 * Prevents abuse and protects against DDoS attacks
 */

// Simple in-memory rate limiter (for production, use Redis-based solution)
const requestCounts = new Map();

/**
 * Simple rate limiter
 * @param {number} windowMs - Time window in milliseconds
 * @param {number} maxRequests - Maximum requests per window
 */
export function createRateLimiter(windowMs = 15 * 60 * 1000, maxRequests = 100) {
  return (req, res, next) => {
    const key = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    
    // Clean up old entries (older than window)
    for (const [ip, data] of requestCounts.entries()) {
      if (now - data.resetTime > windowMs) {
        requestCounts.delete(ip);
      }
    }
    
    // Get or create entry for this IP
    let entry = requestCounts.get(key);
    
    if (!entry || now - entry.resetTime > windowMs) {
      // New window
      entry = {
        count: 1,
        resetTime: now
      };
      requestCounts.set(key, entry);
      return next();
    }
    
    // Increment count
    entry.count++;
    
    // Check if limit exceeded
    if (entry.count > maxRequests) {
      const retryAfter = Math.ceil((entry.resetTime + windowMs - now) / 1000);
      return res.status(429).json({
        error: 'Too Many Requests',
        message: `Rate limit exceeded. Please try again after ${retryAfter} seconds.`,
        retryAfter
      });
    }
    
    next();
  };
}

// Pre-configured rate limiters
export const webhookRateLimit = createRateLimiter(15 * 60 * 1000, 100); // 100 requests per 15 minutes
export const apiRateLimit = createRateLimiter(60 * 1000, 30); // 30 requests per minute

