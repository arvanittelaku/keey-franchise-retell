/**
 * Input Validation Middleware
 * Validates and sanitizes incoming request data
 */

/**
 * Validate phone number format (E.164 or common formats)
 */
export function validatePhoneNumber(phone) {
  if (!phone) return false;
  
  // Remove common formatting characters
  const cleaned = phone.replace(/[\s\-\(\)\.]/g, '');
  
  // Check E.164 format (starts with +, followed by 1-15 digits)
  if (/^\+[1-9]\d{1,14}$/.test(cleaned)) {
    return cleaned;
  }
  
  // Check if it's a valid phone number without + (add + if missing)
  if (/^[1-9]\d{6,14}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  
  return false;
}

/**
 * Validate email format
 */
export function validateEmail(email) {
  if (!email) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) ? email : false;
}

/**
 * Validate date format (ISO 8601 or YYYY-MM-DD)
 */
export function validateDate(dateString) {
  if (!dateString) return false;
  
  const date = new Date(dateString);
  if (isNaN(date.getTime())) {
    return false;
  }
  
  return date.toISOString().split('T')[0]; // Return YYYY-MM-DD format
}

/**
 * Validate time format (HH:MM or HH:MM:SS)
 */
export function validateTime(timeString) {
  if (!timeString) return false;
  
  const timeRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9](:([0-5][0-9]))?$/;
  if (!timeRegex.test(timeString)) {
    return false;
  }
  
  return timeString.substring(0, 5); // Return HH:MM format
}

/**
 * Validate timezone (IANA timezone format)
 */
export function validateTimezone(timezone) {
  if (!timezone) return 'Europe/London'; // Default
  
  try {
    // Try to create a date in the timezone to validate
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return timezone;
  } catch (e) {
    console.warn(`Invalid timezone: ${timezone}, defaulting to Europe/London`);
    return 'Europe/London';
  }
}

/**
 * Sanitize string input (remove potentially dangerous characters)
 */
export function sanitizeString(input, maxLength = 500) {
  if (typeof input !== 'string') return '';
  
  // Remove null bytes and trim
  let sanitized = input.replace(/\0/g, '').trim();
  
  // Limit length
  if (sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }
  
  return sanitized;
}

/**
 * Validate GHL webhook payload structure
 */
export function validateGHLWebhookPayload(body) {
  const errors = [];
  
  // Check for phone number
  const phone = body.customer?.number || 
                body.assistantOverrides?.variableValues?.phone ||
                body.phone;
  
  if (!phone) {
    errors.push('Phone number is required');
  } else {
    const validatedPhone = validatePhoneNumber(phone);
    if (!validatedPhone) {
      errors.push('Invalid phone number format');
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitized: {
      phone: phone ? validatePhoneNumber(phone) : null,
      contactId: body.contact_id || body.assistantOverrides?.variableValues?.contact_id || null,
      callType: body.assistantOverrides?.variableValues?.call_type || body.call_type || null
    }
  };
}

/**
 * Validate Retell webhook payload
 */
export function validateRetellWebhookPayload(body) {
  // Retell webhooks can have different structures
  // Check if it's a function call
  if (body.function_name || body.name || body.functionName) {
    return {
      isValid: true,
      type: 'function_call',
      functionName: body.function_name || body.name || body.functionName
    };
  }
  
  // Check if it's an event
  if (body.event) {
    return {
      isValid: true,
      type: 'event',
      event: body.event
    };
  }
  
  // If it has call_id, it's likely a status update
  if (body.call_id || body.data?.call_id) {
    return {
      isValid: true,
      type: 'status_update'
    };
  }
  
  return {
    isValid: false,
    errors: ['Unknown webhook payload structure']
  };
}

