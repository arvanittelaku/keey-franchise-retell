/**
 * Environment Variable Validation
 * Validates all required environment variables on startup
 */

const requiredEnvVars = {
  // GHL Configuration
  GHL_API_KEY: 'GoHighLevel API Key (Private Integration Token)',
  GHL_LOCATION_ID: 'GoHighLevel Location ID',
  GHL_CALENDAR_ID: 'GoHighLevel Calendar ID',
  GHL_USER_ID: 'GoHighLevel User ID',
  
  // Retell Configuration
  RETELL_API_KEY: 'Retell AI API Key',
  RETELL_AGENT_ID_INBOUND: 'Retell Inbound Agent ID',
  RETELL_AGENT_ID_OUTBOUND: 'Retell Outbound Agent ID',
  RETELL_AGENT_ID_CONFIRMATION: 'Retell Confirmation Agent ID',
  RETELL_PHONE_NUMBER: 'Retell Phone Number (E.164 format)',
  
  // Server Configuration
  WEBHOOK_BASE_URL: 'Webhook Base URL (public URL, not localhost)',
  
  // Custom Field IDs (for retry system)
  GHL_FIELD_CALL_ATTEMPTS: 'GHL Custom Field ID: Call Attempts',
  GHL_FIELD_CALL_STATUS: 'GHL Custom Field ID: Call Status',
  GHL_FIELD_CALL_RESULT: 'GHL Custom Field ID: Call Result',
  GHL_FIELD_ENDED_REASON: 'GHL Custom Field ID: Ended Reason',
  GHL_FIELD_NEXT_CALL_SCHEDULED: 'GHL Custom Field ID: Next Call Scheduled',
  GHL_FIELD_LAST_CALL_TIME: 'GHL Custom Field ID: Last Call Time',
  GHL_FIELD_SMS_SENT: 'GHL Custom Field ID: SMS Sent',
  GHL_FIELD_SMS_SENT_AT: 'GHL Custom Field ID: SMS Sent At'
};

const optionalEnvVars = {
  PORT: 'Server port (defaults to 3000)',
  NODE_ENV: 'Environment (development/production)',
  LOG_LEVEL: 'Logging level (defaults to info)',
  WEBHOOK_SECRET: 'Secret for authenticating GHL webhooks (optional but recommended)'
};

export function validateEnvironment() {
  const missing = [];
  const warnings = [];
  
  // Check required variables
  for (const [key, description] of Object.entries(requiredEnvVars)) {
    if (!process.env[key]) {
      missing.push({ key, description });
    }
  }
  
  // Check optional but recommended variables
  if (!process.env.WEBHOOK_SECRET) {
    warnings.push('WEBHOOK_SECRET is not set - GHL webhook endpoint will be unauthenticated');
  }
  
  // Validate format of specific variables
  if (process.env.RETELL_PHONE_NUMBER && !process.env.RETELL_PHONE_NUMBER.startsWith('+')) {
    warnings.push('RETELL_PHONE_NUMBER should be in E.164 format (e.g., +1234567890)');
  }
  
  if (process.env.WEBHOOK_BASE_URL) {
    if (process.env.WEBHOOK_BASE_URL.includes('localhost') || process.env.WEBHOOK_BASE_URL.includes('127.0.0.1')) {
      warnings.push('WEBHOOK_BASE_URL should be a public URL (not localhost) for production');
    }
  }
  
  // Report results
  if (missing.length > 0) {
    console.error('\n❌ Missing required environment variables:');
    missing.forEach(({ key, description }) => {
      console.error(`   - ${key}: ${description}`);
    });
    console.error('\nPlease set these variables in your .env file.\n');
    process.exit(1);
  }
  
  if (warnings.length > 0) {
    console.warn('\n⚠️  Warnings:');
    warnings.forEach(warning => console.warn(`   - ${warning}`));
    console.warn('');
  }
  
  console.log('✅ All required environment variables are set');
  return true;
}

