/**
 * Authentication Middleware
 * Protects webhook endpoints from unauthorized access
 */

/**
 * Authenticate GHL webhook requests
 * Uses WEBHOOK_SECRET from environment variables
 */
export function authenticateGHLWebhook(req, res, next) {
  const webhookSecret = process.env.WEBHOOK_SECRET;
  
  // If no secret is configured, allow the request but log a warning
  if (!webhookSecret) {
    console.warn('⚠️  WEBHOOK_SECRET not configured - GHL webhook endpoint is unauthenticated');
    return next();
  }
  
  // Check for Authorization header
  const authHeader = req.headers.authorization;
  
  if (!authHeader) {
    return res.status(401).json({ 
      error: 'Unauthorized',
      message: 'Missing authorization header'
    });
  }
  
  // Check if it's a Bearer token
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ 
      error: 'Unauthorized',
      message: 'Invalid authorization format. Expected: Bearer <token>'
    });
  }
  
  const token = authHeader.substring(7); // Remove 'Bearer ' prefix
  
  // Verify token
  if (token !== webhookSecret) {
    console.warn(`⚠️  Unauthorized webhook attempt from IP: ${req.ip}`);
    return res.status(401).json({ 
      error: 'Unauthorized',
      message: 'Invalid token'
    });
  }
  
  // Token is valid
  next();
}

/**
 * Optional: Authenticate Retell webhook requests
 * Retell may provide webhook signatures in the future
 */
export function authenticateRetellWebhook(req, res, next) {
  // For now, Retell doesn't require authentication
  // But we can add IP whitelisting or signature verification here if needed
  // Retell's IP ranges would need to be whitelisted
  
  // For production, you might want to verify the request is from Retell
  // by checking the source IP or using webhook signatures if available
  
  next();
}

