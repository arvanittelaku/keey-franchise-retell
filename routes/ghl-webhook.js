import axios from 'axios';
import { getContact } from '../services/ghl/contacts.js';
import { ghlApiRequest } from '../services/ghl/client.js';
import { authenticateGHLWebhook } from '../middleware/auth.js';
import { validateGHLWebhookPayload, validatePhoneNumber } from '../middleware/validation.js';
import { logInfo, logError, sanitizeForLogging } from '../utils/logger.js';
import { retryWithBackoff } from '../utils/api-retry.js';

// Helper functions to get env vars (reads them dynamically, not at module load time)
function getRetellConfig() {
  const apiKey = process.env.RETELL_API_KEY;
  const outboundAgentId = process.env.RETELL_AGENT_ID_OUTBOUND;
  const confirmationAgentId = process.env.RETELL_AGENT_ID_CONFIRMATION;
  const phoneNumber = process.env.RETELL_PHONE_NUMBER;
  
  if (!apiKey) throw new Error('RETELL_API_KEY is not configured');
  if (!outboundAgentId) throw new Error('RETELL_AGENT_ID_OUTBOUND is not configured');
  if (!confirmationAgentId) throw new Error('RETELL_AGENT_ID_CONFIRMATION is not configured');
  
  return { apiKey, outboundAgentId, confirmationAgentId, phoneNumber };
}

function getCalendarId() {
  const calendarId = process.env.GHL_CALENDAR_ID;
  if (!calendarId) {
    throw new Error('GHL_CALENDAR_ID is not configured. Please set it in your .env file.');
  }
  return calendarId;
}

/**
 * Unified endpoint for GHL workflows to trigger retry calls
 * Handles both outbound and confirmation retries automatically
 * 
 * Expected payload from GHL workflow:
 * {
 *   "contact_id": "{{contact.id}}",
 *   "customer": {
 *     "number": "{{contact.phone}}",
 *     "firstName": "{{contact.firstName}}",
 *     "lastName": "{{contact.lastName}}"
 *   },
 *   "assistantOverrides": {
 *     "variableValues": {
 *       "contact_id": "{{contact.id}}",
 *       "first_name": "{{contact.firstName}}",
 *       "phone": "{{contact.phone}}",
 *       "call_type": "confirmation" // Optional - if not provided, auto-detects
 *     }
 *   }
 * }
 */
export async function handleGHLWebhook(req, res) {
  try {
    console.log('📥 GHL Webhook Received');
    console.log('📋 Request Body:', JSON.stringify(req.body, null, 2));
    console.log('🔍 Starting webhook processing...');

    // Extract data from GHL payload
    const contactId = req.body.contact_id || req.body.assistantOverrides?.variableValues?.contact_id;
    let phone = req.body.customer?.number || req.body.assistantOverrides?.variableValues?.phone;
    const callType = req.body.assistantOverrides?.variableValues?.call_type || 
                     req.body.call_type;

    if (!phone) {
      return res.status(400).json({ error: 'Phone number is required' });
    }
    
    // Normalize phone number to E.164 format
    // Remove all non-digit characters except +
    let normalizedPhone = phone.replace(/[^\d+]/g, '');
    
    // Handle UK numbers: if starts with 0, replace with +44
    if (normalizedPhone.startsWith('0')) {
      normalizedPhone = '+44' + normalizedPhone.substring(1);
      console.log(`📞 Normalized UK phone: ${phone} → ${normalizedPhone}`);
    }
    // If doesn't start with +, try to add country code
    else if (!normalizedPhone.startsWith('+')) {
      // If it's 10 digits, assume UK (+44)
      if (normalizedPhone.length === 10) {
        normalizedPhone = '+44' + normalizedPhone;
        console.log(`📞 Added UK country code: ${phone} → ${normalizedPhone}`);
      } else {
        // Try to add + if it looks like a valid number
        normalizedPhone = '+' + normalizedPhone;
      }
    }
    
    // Validate phone number format (E.164 check)
    const phoneRegex = /^\+[1-9]\d{1,14}$/;
    if (!phoneRegex.test(normalizedPhone)) {
      console.error(`❌ Invalid phone number format: ${phone} (normalized: ${normalizedPhone})`);
      return res.status(400).json({ 
        error: 'Invalid phone number format',
        message: `Phone number must be in E.164 format (e.g., +441234567890). Received: ${phone}`,
        suggestion: 'Ensure phone number includes country code and is in E.164 format'
      });
    }
    
    // Use normalized phone for the rest of the function
    phone = normalizedPhone;

    // Build contact object from webhook payload
    // Note: We skip GHL API lookup for now due to 403 errors with contacts.read scope
    // The webhook payload contains all necessary contact information
    const contact = {
      id: contactId,
      phone: phone,
      firstName: req.body.customer?.firstName || req.body.assistantOverrides?.variableValues?.first_name || '',
      lastName: req.body.customer?.lastName || req.body.assistantOverrides?.variableValues?.last_name || '',
      email: req.body.customer?.email || req.body.assistantOverrides?.variableValues?.email || '',
      customFields: req.body.contact?.customFields || [] // Use custom fields from payload if available
    };
    
    console.log(`ℹ️ Using contact data from webhook payload: ${contact.firstName} ${contact.lastName} (${contact.phone})`);

    // Determine if this is a confirmation or outbound call
    let isConfirmation = false;

    // Method 1: Check call_type from payload (most reliable)
    if (callType === 'confirmation') {
      isConfirmation = true;
    }
    // Method 2: Auto-detect by checking for upcoming appointment (only if call_type not specified)
    // Skip this for now due to 403 errors - rely on call_type from payload
    // else {
    //   try {
    //     const hasAppointment = await checkForUpcomingAppointment(contact.id || contactId);
    //     isConfirmation = hasAppointment;
    //   } catch (error) {
    //     // If appointment check fails, default to outbound call
    //     console.warn('⚠️ Could not check for appointments, defaulting to outbound call:', error.message);
    //     isConfirmation = false;
    //   }
    // }

    // Get Retell config dynamically
    const { apiKey: RETELL_API_KEY, outboundAgentId, confirmationAgentId, phoneNumber: RETELL_PHONE_NUMBER } = getRetellConfig();
    
    // Select the appropriate agent
    const agentId = isConfirmation ? confirmationAgentId : outboundAgentId;
    const agentType = isConfirmation ? 'confirmation' : 'outbound';

    console.log(`📞 Triggering ${agentType} retry call for contact ${contact.id || contactId}`);

    // Get retry number from contact's custom fields
    const retryNumber = contact.customFields?.find(f => 
      f.id === process.env.GHL_FIELD_CALL_ATTEMPTS
    )?.value || '1';

    // Prepare call data
    const callData = {
      from_number: RETELL_PHONE_NUMBER,
      to_number: phone,
      agent_id: agentId,
      retell_llm_dynamic_variables: {
        name: `${contact.firstName || ''} ${contact.lastName || ''}`.trim(), // Contact's name
        email: contact.email || '', // Contact's email address
        phone: phone, // Phone number from the call
        contact_id: contact.id || contactId || '', // GHL contact ID (indicates contact already exists)
        retry_number: retryNumber
      }
    };

    // Add appointment information for confirmation calls
    if (isConfirmation) {
      try {
        const appointment = await getUpcomingAppointment(contact.id || contactId);
        if (appointment) {
          callData.retell_llm_dynamic_variables.appointment_id = appointment.id || '';
          
          // Extract and format appointment time/date for the agent
          if (appointment.startTime) {
            const { DateTime } = await import('luxon');
            let appointmentDateTime;
            
            // Handle both ISO string and timestamp formats
            if (typeof appointment.startTime === 'string') {
              appointmentDateTime = DateTime.fromISO(appointment.startTime, { zone: 'Europe/London' });
            } else {
              appointmentDateTime = DateTime.fromMillis(appointment.startTime, { zone: 'Europe/London' });
            }
            
            if (appointmentDateTime.isValid) {
              // Format time as HH:MM (24-hour)
              const appointmentTime = appointmentDateTime.toFormat('HH:mm');
              // Format date as YYYY-MM-DD
              const appointmentDate = appointmentDateTime.toFormat('yyyy-MM-dd');
              // Format date as readable string (e.g., "8 January 2026")
              const appointmentFormattedDate = appointmentDateTime.toFormat('d MMMM yyyy');
              // Format time with AM/PM for natural speech (e.g., "5:00 PM")
              const appointmentTimeFormatted = appointmentDateTime.toFormat('h:mm a');
              
              callData.retell_llm_dynamic_variables.appointment_time = appointmentTime;
              callData.retell_llm_dynamic_variables.appointment_date = appointmentDate;
              callData.retell_llm_dynamic_variables.appointment_formatted_date = appointmentFormattedDate;
              callData.retell_llm_dynamic_variables.appointment_time_formatted = appointmentTimeFormatted;
              
              console.log(`📅 Appointment details for confirmation: ${appointmentFormattedDate} at ${appointmentTimeFormatted} (${appointmentTime})`);
            }
          }
        }
      } catch (error) {
        // If we can't get appointment, continue without it
        console.warn('⚠️ Could not fetch appointment details, continuing without appointment info:', error.message);
      }
    }

    // Make call via Retell API
    try {
      const response = await axios.post(
        'https://api.retellai.com/v2/create-phone-call',
        callData,
        {
          headers: {
            'Authorization': `Bearer ${RETELL_API_KEY}`,
            'Content-Type': 'application/json'
          }
        }
      );

      console.log(`✅ ${agentType} call initiated:`, response.data.call_id);

      res.json({
        success: true,
        call_id: response.data.call_id,
        call_type: agentType,
        retry_number: retryNumber
      });
    } catch (retellError) {
      // Handle Retell API errors specifically
      if (retellError.response && retellError.response.data) {
        const retellMessage = retellError.response.data.message || retellError.response.data.error || 'Unknown Retell API error';
        console.error(`❌ Retell API Error (${retellError.response.status}):`, retellMessage);
        
        // If it's a phone number validation error, provide helpful feedback
        if (retellMessage.includes('not a valid number') || retellMessage.includes('invalid number')) {
          console.error(`   📞 Phone number issue: ${phone}`);
          console.error(`   💡 Make sure phone numbers are in E.164 format (e.g., +441234567890)`);
          res.status(400).json({ 
            error: 'Invalid phone number',
            message: retellMessage,
            phone: phone,
            suggestion: 'Phone numbers must be in E.164 format (e.g., +441234567890)'
          });
        } else {
          res.status(retellError.response.status || 500).json({ 
            error: 'Retell API error',
            message: retellMessage
          });
        }
      } else {
        console.error('❌ Error calling Retell API:', retellError.message);
        res.status(500).json({ error: retellError.message });
      }
    }
  } catch (error) {
    console.error('❌ Error handling GHL webhook:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Check if contact has an upcoming appointment (within next 24 hours)
 */
async function checkForUpcomingAppointment(contactId) {
  try {
    if (!contactId) return false;

    // Correct endpoint: GET /contacts/{contactId}/appointments
    const response = await ghlApiRequest(
      'GET',
      `/contacts/${contactId}/appointments`
    );

    // Handle different response formats
    const appointments = response.appointments || response.data || response || [];
    const appointmentsArray = Array.isArray(appointments) ? appointments : [];

    if (appointmentsArray.length > 0) {
      const now = Date.now();
      // Check if there's an appointment in the next 24 hours
      const upcoming = appointmentsArray.find(apt => {
        const aptTime = typeof apt.startTime === 'string' 
          ? new Date(apt.startTime).getTime() 
          : apt.startTime;
        const timeDiff = aptTime - now;
        return timeDiff > 0 && timeDiff <= 24 * 60 * 60 * 1000; // Next 24 hours
      });

      return !!upcoming;
    }

    return false;
  } catch (error) {
    // Silently fail - if we can't check appointments, assume no appointment (default to outbound)
    // This prevents 403 errors from blocking the webhook
    const errorMsg = error.message || String(error);
    if (errorMsg.includes('403') || errorMsg.includes('access')) {
      console.warn('⚠️ Could not check appointments (may need appointments.read scope) - defaulting to outbound call');
    } else {
      console.warn('⚠️ Error checking appointment:', errorMsg);
    }
    return false;
  }
}

/**
 * Get the next upcoming appointment for a contact
 */
async function getUpcomingAppointment(contactId) {
  try {
    if (!contactId) return null;

    // Correct endpoint: GET /contacts/{contactId}/appointments
    const response = await ghlApiRequest(
      'GET',
      `/contacts/${contactId}/appointments`
    );

    if (response.appointments && response.appointments.length > 0) {
      const now = Date.now();
      // Find the next upcoming appointment
      const upcoming = response.appointments
        .filter(apt => apt.startTime > now)
        .sort((a, b) => a.startTime - b.startTime)[0];

      return upcoming || null;
    }

    return null;
  } catch (error) {
    // Silently fail - return null if we can't fetch appointments
    const errorMsg = error.message || String(error);
    if (errorMsg.includes('403') || errorMsg.includes('access')) {
      console.warn('⚠️ Could not fetch appointments (may need appointments.read scope)');
    } else {
      console.warn('⚠️ Error fetching appointment:', errorMsg);
    }
    return null;
  }
}

