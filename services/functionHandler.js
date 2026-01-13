import { checkCalendarAvailability } from './ghl/calendar.js';
import { bookDiscoveryCall } from './ghl/calendar.js';
import { createOrUpdateContact } from './ghl/contacts.js';
import { getContact } from './ghl/contacts.js';
import { rescheduleAppointment } from './ghl/calendar.js';
import { updateConfirmationStatus, getAppointmentIdForContact } from './ghl/confirmation.js';
import { createNotificationRequest } from './ghl/notifications.js';

export async function handleFunctionCall(functionCallData) {
  const { function_name, parameters } = functionCallData;

  console.log(`🔧 Function called: ${function_name}`);
  console.log('📋 Parameters:', parameters);

  try {
    let result;

    // Handle function names with or without suffixes
    const normalizedName = function_name.toLowerCase().replace(/_keey_franchising/g, '');
    
    switch (normalizedName) {
      case 'check_calendar_availability':
        // Validate required parameters
        if (!parameters.startDate || !parameters.endDate) {
          throw new Error('Missing required parameters: startDate and endDate are required');
        }
        
        // CRITICAL: Extract userTimezone from multiple possible parameter names
        // The LLM might pass: userTimezone, timezone, or user_timezone
        // Priority: userTimezone > user_timezone > timezone
        let extractedUserTimezone = parameters.userTimezone || parameters.user_timezone;
        
        // If userTimezone not found, check if 'timezone' was passed (agent might be using wrong parameter name)
        // Accept 'timezone' as userTimezone if provided (agent might be confused about parameter names)
        if (!extractedUserTimezone && parameters.timezone) {
          extractedUserTimezone = parameters.timezone;
          console.log(`⚠️  Agent passed 'timezone' instead of 'userTimezone'. Using it as userTimezone: ${extractedUserTimezone}`);
        }
        
        // CRITICAL: If still no userTimezone, throw error to force agent to pass it
        // This ensures timezone conversion works correctly for all users
        if (!extractedUserTimezone) {
          throw new Error(
            'MISSING REQUIRED PARAMETER: userTimezone is required. ' +
            'You MUST pass userTimezone parameter (e.g., "America/New_York", "Europe/London", "America/Los_Angeles"). ' +
            'The user told you their timezone in STEP 0 - use that value! ' +
            'Example: {"startDate": "monday", "endDate": "monday", "userTimezone": "Europe/London"}'
          );
        }
        
        result = await checkCalendarAvailability({
          startDate: parameters.startDate,
          endDate: parameters.endDate,
          calendarTimezone: parameters.calendarTimezone || 'Europe/London',
          userTimezone: extractedUserTimezone
        });
        break;

      case 'book_discovery_call':
        // Map parameter names: handle both formats (date/time OR appointmentDate/appointmentTime)
        // Also handle: appointment_date, appointment_time, scheduledDate, scheduledTime, etc.
        const mappedBookingParams = {
          ...parameters,
          // Map date parameters (try multiple variations)
          appointmentDate: parameters.appointmentDate || 
                          parameters.appointment_date || 
                          parameters.date || 
                          parameters.scheduledDate ||
                          parameters.scheduled_date,
          // Map time parameters (try multiple variations)
          appointmentTime: parameters.appointmentTime || 
                          parameters.appointment_time || 
                          parameters.time || 
                          parameters.scheduledTime ||
                          parameters.scheduled_time
        };
        
        console.log('📋 Original parameters:', JSON.stringify(parameters, null, 2));
        console.log('📋 Mapped parameters:', JSON.stringify(mappedBookingParams, null, 2));
        
        // Validate required parameters
        // Phone can come from contactPhone OR from_number/to_number (call context)
        const hasPhone = mappedBookingParams.contactPhone || mappedBookingParams.from_number || mappedBookingParams.to_number;
        
        // Build helpful error message
        let missingParams = [];
        if (!mappedBookingParams.contactName) missingParams.push('contactName');
        if (!mappedBookingParams.contactEmail) missingParams.push('contactEmail');
        if (!hasPhone) {
          // Check if we're in playground (no call context)
          if (!mappedBookingParams.from_number && !mappedBookingParams.to_number) {
            missingParams.push('phone number (contactPhone - required in playground/chat when call context is not available)');
          } else {
            missingParams.push('phone number (contactPhone, from_number, or to_number)');
          }
        }
        
        if (missingParams.length > 0) {
          throw new Error(`Missing required parameters: ${missingParams.join(', ')}. ${!hasPhone && !mappedBookingParams.from_number && !mappedBookingParams.to_number ? 'In playground/chat, you must ask the user for their phone number and pass it as contactPhone.' : ''}`);
        }
        
        // Check if date/time are provided (after mapping)
        if (!mappedBookingParams.appointmentDate || !mappedBookingParams.appointmentTime) {
          const providedParams = [];
          if (parameters.appointmentDate || parameters.date || parameters.appointment_date) providedParams.push('date');
          if (parameters.appointmentTime || parameters.time || parameters.appointment_time) providedParams.push('time');
          
          throw new Error(
            `Missing required parameters: appointmentDate and appointmentTime are required. ` +
            `You provided: ${providedParams.length > 0 ? providedParams.join(', ') : 'none'}. ` +
            `Accepted formats: appointmentDate/appointmentTime, date/time, appointment_date/appointment_time`
          );
        }
        
        // Use mapped parameters for the booking call
        // Pass qualification data if provided (collected during conversation)
        const bookingParamsWithQualification = {
          ...mappedBookingParams,
          // Map qualification parameters (handle various naming conventions)
          interestedCity: parameters.interestedCity || 
                        parameters.interested_city || 
                        parameters.city ||
                        parameters.territory,
          timeline: parameters.timeline || 
                   parameters.timeline_for_starting ||
                   parameters.getting_started_timeline,
          investmentCapacity: parameters.investmentCapacity || 
                             parameters.investment_capacity || 
                             parameters.investment ||
                             parameters.capacity,
          qualificationStatus: parameters.qualificationStatus || 
                              parameters.qualification_status || 
                              parameters.status
        };
        
        result = await bookDiscoveryCall(bookingParamsWithQualification);
        break;

      case 'create_ghl_contact':
        // Map parameter names: handle both formats (contactName/contactEmail/contactPhone OR name/email/phone)
        const mappedParams = {
          name: parameters.name || parameters.contactName,
          email: parameters.email || parameters.contactEmail,
          phone: parameters.phone || parameters.contactPhone,
          interestedCity: parameters.interestedCity || parameters.city,
          timeline: parameters.timeline,
          investmentCapacity: parameters.investmentCapacity,
          qualificationStatus: parameters.qualificationStatus,
          callSource: parameters.callSource
        };
        
        // Validate required parameters (after mapping)
        if (!mappedParams.name && !mappedParams.email && !mappedParams.phone) {
          throw new Error('Missing required parameters: at least one of name, email, or phone is required');
        }
        result = await createOrUpdateContact(mappedParams);
        break;

      case 'get_ghl_contact':
      case 'get_contact_ghl': // Alias for backwards compatibility (LLM sometimes confuses the name)
        // Validate required parameters
        if (!parameters.phone && !parameters.email && !parameters.contactId) {
          throw new Error('Missing required parameters: at least one of phone, email, or contactId is required');
        }
        result = await getContact(parameters);
        break;

      case 'reschedule_appointment':
        // Validate required parameters
        if (!parameters.appointmentId || !parameters.action) {
          throw new Error('Missing required parameters: appointmentId and action are required');
        }
        if (parameters.action === 'reschedule' && (!parameters.newDate || !parameters.newTime)) {
          throw new Error('Missing required parameters: newDate and newTime are required for rescheduling');
        }
        result = await rescheduleAppointment(parameters);
        break;

      case 'update_confirmation_status':
        // Validate required parameters
        if (!parameters.status) {
          throw new Error('Missing required parameter: status is required');
        }
        if (!['confirmed', 'cancelled', 'rescheduled'].includes(parameters.status)) {
          throw new Error('Invalid status value. Must be one of: confirmed, cancelled, rescheduled');
        }
        result = await updateConfirmationStatus(parameters);
        break;

      case 'get_appointment_id':
        // Validate required parameters
        if (!parameters.phone && !parameters.email && !parameters.contactId && !parameters.appointmentId) {
          throw new Error('Missing required parameters: at least one of phone, email, contactId, or appointmentId is required');
        }
        result = await getAppointmentIdForContact(parameters);
        break;

      case 'create_notification_request':
        // Validate required parameters
        if (!parameters.contactId && !parameters.phone && !parameters.email) {
          throw new Error('Missing required parameters: at least one of contactId, phone, or email is required');
        }
        result = await createNotificationRequest(parameters);
        break;

      case 'calendar_health_check':
        // Validate required parameters
        result = await calendarHealthCheck(parameters.userTimezone || 'Europe/London');
        break;

      default:
        throw new Error(`Unknown function: ${function_name}`);
    }

    console.log('✅ Function result:', result);
    return {
      result: result
    };
  } catch (error) {
    console.error(`❌ Function error (${function_name}):`, error);
    
    // Convert technical errors to user-friendly messages
    let userFriendlyMessage = error.message;
    
    // Common error patterns to make user-friendly
    if (error.message.includes('GHL API')) {
      if (error.message.includes('400') || error.message.includes('duplicated')) {
        userFriendlyMessage = "I'm having trouble updating that information. Please try again in a moment.";
      } else if (error.message.includes('403') || error.message.includes('access')) {
        userFriendlyMessage = "I don't have permission to access that. Let me try a different approach.";
      } else if (error.message.includes('404')) {
        userFriendlyMessage = "I couldn't find that information. Let me check again.";
      } else {
        userFriendlyMessage = "I'm experiencing a technical issue. Please try again in a moment.";
      }
    } else if (error.message.includes('time in the past') || error.message.includes('less than 30 minutes')) {
      userFriendlyMessage = "That time slot is no longer available. Let me check for current available slots.";
    } else if (error.message.includes('Missing required parameter')) {
      userFriendlyMessage = "I need a bit more information to complete that. Let me try a different approach.";
    } else if (error.message.includes('Invalid') || error.message.includes('format')) {
      userFriendlyMessage = "I'm having trouble with that format. Let me try again.";
    }
    
    return {
      error: error.message,
      result: userFriendlyMessage
    };
  }
}

