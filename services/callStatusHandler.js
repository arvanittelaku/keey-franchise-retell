import { DateTime } from 'luxon';
import { getContact } from './ghl/contacts.js';
import { addTagToContact } from './ghl/contacts.js';
import { ghlApiRequest } from './ghl/client.js';
import { 
  sendOutboundFollowUpSMS, 
  sendConfirmationFollowUpSMS,
  sendConfirmationSMS
} from './sms.js';

const OUTBOUND_AGENT_ID = process.env.RETELL_AGENT_ID_OUTBOUND;
const CONFIRMATION_AGENT_ID = process.env.RETELL_AGENT_ID_CONFIRMATION;
const CALENDAR_ID = process.env.GHL_CALENDAR_ID;

// Custom field IDs (to be set in .env)
const GHL_FIELD_CALL_ATTEMPTS = process.env.GHL_FIELD_CALL_ATTEMPTS;
const GHL_FIELD_CALL_STATUS = process.env.GHL_FIELD_CALL_STATUS;
const GHL_FIELD_CALL_RESULT = process.env.GHL_FIELD_CALL_RESULT;
const GHL_FIELD_ENDED_REASON = process.env.GHL_FIELD_ENDED_REASON;
const GHL_FIELD_NEXT_CALL_SCHEDULED = process.env.GHL_FIELD_NEXT_CALL_SCHEDULED;
const GHL_FIELD_LAST_CALL_TIME = process.env.GHL_FIELD_LAST_CALL_TIME;
const GHL_FIELD_SMS_SENT = process.env.GHL_FIELD_SMS_SENT;
const GHL_FIELD_SMS_SENT_AT = process.env.GHL_FIELD_SMS_SENT_AT;
const GHL_FIELD_TIMEZONE = process.env.GHL_FIELD_TIMEZONE;
const GHL_FIELD_CONFIRMATION_STATUS = process.env.GHL_FIELD_CONFIRMATION_STATUS;

// Business hours configuration
const BUSINESS_HOURS = {
  start: 9,  // 9 AM
  end: 19,   // 7 PM
  days: [1, 2, 3, 4, 5] // Mon-Fri (Luxon: 1=Monday, 7=Sunday)
};

export async function handleCallStatus(callData) {
  // Handle case where callData might be undefined or null
  if (!callData) {
    console.warn('⚠️  handleCallStatus called with undefined/null callData');
    return { handled: false, reason: 'No call data provided' };
  }
  
  // Extract call data - handle different formats
  const call_id = callData.call_id || callData.call?.call_id;
  const agent_id = callData.agent_id || callData.call?.agent_id;
  const status = callData.status || callData.call?.status;
  const end_reason = callData.end_reason || callData.call?.end_reason;
  const from_number = callData.from_number || callData.call?.from_number;
  const to_number = callData.to_number || callData.call?.to_number;
  const direction = callData.direction || callData.call?.direction;
  const duration = callData.duration || callData.call?.duration;
  
  console.log('📞 Call Status:', { call_id, agent_id, status, end_reason, duration, direction });
  
  // Validate required fields
  if (!call_id) {
    console.warn('⚠️  handleCallStatus: No call_id found in callData:', JSON.stringify(callData));
    return { handled: false, reason: 'No call_id provided' };
  }
  
  // Determine which phone number to use for contact lookup
  // For inbound calls: use from_number (caller's number)
  // For outbound/confirmation calls: use to_number (recipient's number)
  const RETELL_PHONE_NUMBER = process.env.RETELL_PHONE_NUMBER;
  const isInbound = direction === 'inbound' || 
                    (from_number && to_number && RETELL_PHONE_NUMBER && to_number === RETELL_PHONE_NUMBER);
  const phoneToLookup = isInbound ? from_number : to_number;
  
  if (!phoneToLookup) {
    console.warn('⚠️  handleCallStatus: No phone number found for lookup:', { 
      direction, 
      from_number, 
      to_number,
      isInbound 
    });
    return { handled: false, reason: 'No phone number provided for contact lookup' };
  }
  
  console.log(`📞 Looking up contact by phone: ${phoneToLookup} (${isInbound ? 'inbound' : 'outbound/confirmation'})`);
  
  // Find contact by phone number
  const contact = await getContact({ phone: phoneToLookup });
  if (!contact) {
    console.log('⚠️ Contact not found for phone:', to_number);
    return { handled: false };
  }
  
  const contactId = contact.id;
  
  // Determine which agent made the call
  const isOutbound = agent_id === OUTBOUND_AGENT_ID;
  const isConfirmation = agent_id === CONFIRMATION_AGENT_ID;
  
  if (!isOutbound && !isConfirmation) {
    console.log('⚠️ Unknown agent ID:', agent_id);
    return { handled: false };
  }
  
  // Handle call end events
  if (status === 'ended' || status === 'call_ended') {
    // Check if call was successful
    // Retell success reasons: call_completed, ended_by_agent, ended_by_customer
    const successReasons = [
      'call_completed', 
      'ended_by_agent', 
      'ended_by_customer',
      'assistant-ended-call',
      'customer-ended-call'
    ];
    const isSuccess = (successReasons.includes(end_reason) && duration > 30) || 
                      (end_reason !== 'no_answer' && 
                       end_reason !== 'voicemail' && 
                       end_reason !== 'failed' && 
                       end_reason !== 'call_failed' &&
                       duration > 30);
    
    if (isSuccess) {
      // Call was successful - mark as success
      const statusFields = {
        call_status: 'success',
        call_result: 'answered',
        ended_reason: end_reason || 'completed'
      };
      
      // If this is a confirmation call, also mark as confirmed
      // Note: SMS is sent automatically by GHL workflow when confirmation_status updates
      if (isConfirmation) {
        statusFields.confirmation_status = 'confirmed';
        // SMS will be sent by GHL workflow via "Contact Changed" trigger
        console.log('✅ Confirmation status updated - SMS will be sent by GHL workflow');
      }
      
      await updateCallStatus(contactId, statusFields);
      return { handled: true, contactId, success: true };
    }
    
    // Call failed - handle retry logic
    if (isOutbound) {
      await handleFailedOutboundCall(contactId, contact, end_reason);
    } else if (isConfirmation) {
      await handleFailedConfirmationCall(contactId, contact, end_reason);
    }
  }
  
  return { handled: true, contactId };
}

async function handleFailedOutboundCall(contactId, contact, endedReason) {
  // Get current attempt count
  const currentAttempts = parseInt(
    contact.customFields?.find(f => f.id === GHL_FIELD_CALL_ATTEMPTS)?.value || '0'
  );
  const newAttempts = currentAttempts + 1;
  
  console.log(`🔄 Outbound call failed. Attempt: ${newAttempts}/3`);
  
  // Stop after 3 attempts
  if (newAttempts > 3) {
    console.log(`❌ Max attempts reached (3) - stopping retries`);
    await updateCallStatus(contactId, {
      call_status: 'needs_manual_followup',
      call_attempts: '3'
    });
    await addTagToContact(contactId, 'needs manual follow-up');
    return;
  }
  
  // Get customer timezone (check custom field first, then contact property, then default)
  const timezoneFromCustomField = contact.customFields?.find(f => f.id === GHL_FIELD_TIMEZONE)?.value;
  const customerTimezone = timezoneFromCustomField ||
                           contact.timezone ||
                           contact.timeZone ||
                           'Europe/London';
  
  // Calculate smart retry time (timezone-aware)
  const nextCallTime = calculateSmartRetryTime(newAttempts, endedReason, customerTimezone);
  
  // Map ended reason to simple call result
  const callResult = mapEndedReasonToResult(endedReason);
  
  // Update GHL contact with retry info
  await updateCallStatus(contactId, {
    call_attempts: newAttempts.toString(),
    call_result: callResult,
    ended_reason: endedReason || 'unknown',
    last_call_time: new Date().toISOString(),
    next_call_scheduled: nextCallTime,
    call_status: 'retry_scheduled'
  });
  
  // Trigger follow-up actions
  await triggerFollowUpActions(contactId, contact, newAttempts, endedReason, 'outbound');
  
  console.log(`✅ Scheduled retry #${newAttempts} for ${nextCallTime} (${customerTimezone})`);
}

async function handleFailedConfirmationCall(contactId, contact, endedReason) {
  // Get current attempt count
  const currentAttempts = parseInt(
    contact.customFields?.find(f => f.id === GHL_FIELD_CALL_ATTEMPTS)?.value || '0'
  );
  const newAttempts = currentAttempts + 1;
  
  console.log(`🔄 Confirmation call failed. Attempt: ${newAttempts}/3`);
  
  // Stop after 3 attempts - send SMS
  if (newAttempts > 3) {
    console.log(`❌ Max attempts reached (3) - sending SMS`);
    
    // Get appointment to send SMS with details
    // Note: This requires conversations.write API scope, or can be handled by GHL workflow
    const appointment = await getUpcomingAppointment(contactId);
    
    if (appointment) {
      try {
        await sendConfirmationFollowUpSMS(contact, appointment);
      } catch (smsError) {
        // SMS may fail if API scope not available - can be handled by GHL workflow instead
        console.warn('⚠️ SMS API call failed - consider using GHL workflow for confirmation follow-up SMS:', smsError.message);
      }
    }
    
    await updateCallStatus(contactId, {
      call_status: 'sms_sent',
      call_attempts: '3',
      sms_sent: 'yes',
      sms_sent_at: new Date().toISOString()
    });
    await addTagToContact(contactId, 'Confirmation - SMS Sent');
    return;
  }
  
  // Get customer timezone
  const timezoneFromCustomField = contact.customFields?.find(f => f.id === GHL_FIELD_TIMEZONE)?.value;
  const customerTimezone = timezoneFromCustomField ||
                           contact.timezone ||
                           contact.timeZone ||
                           'Europe/London';
  
  // Get appointment time for confirmation retries
  const appointment = await getUpcomingAppointment(contactId);
  
  if (!appointment) {
    console.log('⚠️ No upcoming appointment found for confirmation retry');
    return;
  }
  
  // Calculate retry time within the 1-hour window before appointment
  const nextCallTime = calculateConfirmationRetryTime(newAttempts, customerTimezone, appointment);
  
  // Map ended reason to simple call result
  const callResult = mapEndedReasonToResult(endedReason);
  
  // Update GHL contact with retry info
  await updateCallStatus(contactId, {
    call_attempts: newAttempts.toString(),
    call_result: callResult,
    ended_reason: endedReason || 'unknown',
    last_call_time: new Date().toISOString(),
    next_call_scheduled: nextCallTime,
    call_status: 'retry_scheduled'
  });
  
  console.log(`✅ Scheduled confirmation retry #${newAttempts} for ${nextCallTime} (${customerTimezone})`);
}

/**
 * Get upcoming appointment for a contact
 */
export async function getUpcomingAppointment(contactId) {
  try {
    if (!contactId) return null;

    // Correct endpoint: GET /contacts/{contactId}/appointments
    const response = await ghlApiRequest(
      'GET',
      `/contacts/${contactId}/appointments`
    );
    
    // Handle different response formats
    const appointments = response.appointments || response.data || response || [];
    const appointmentsArray = Array.isArray(appointments) ? appointments : [];

    if (appointmentsArray.length > 0) {
      // Find the next upcoming appointment
      const now = Date.now();
      // startTime might be ISO string or timestamp
      const upcoming = appointmentsArray
        .filter(apt => {
          const startTime = typeof apt.startTime === 'string' 
            ? new Date(apt.startTime).getTime() 
            : apt.startTime;
          return startTime > now;
        })
        .sort((a, b) => {
          const aTime = typeof a.startTime === 'string' ? new Date(a.startTime).getTime() : a.startTime;
          const bTime = typeof b.startTime === 'string' ? new Date(b.startTime).getTime() : b.startTime;
          return aTime - bTime;
        })[0];
      
      return upcoming || null;
    }
    
    return null;
  } catch (error) {
    console.error('❌ Error fetching appointment:', error);
    return null;
  }
}

function calculateSmartRetryTime(attemptNumber, endedReason, customerTimezone) {
  // Use Luxon for proper timezone handling
  let now = DateTime.now().setZone(customerTimezone);
  
  // Determine wait time based on ended reason
  let waitMinutes;
  
  switch(endedReason) {
    case 'customer-busy':
    case 'user-busy':
    case 'busy':
    case 'line_busy':
      // Busy? Try again in 25 minutes
      waitMinutes = 25;
      break;
    
    case 'customer-did-not-answer':
    case 'no-answer-from-user':
    case 'no_answer':
    case 'no_answer_from_user':
      // No answer? Wait 2 hours
      waitMinutes = 120;
      break;
    
    case 'voicemail':
    case 'voicemail-reached':
    case 'voicemail_detected':
      // Voicemail? Wait 4 hours
      waitMinutes = 240;
      break;
    
    default:
      // Unknown reason, wait 2 hours
      waitMinutes = 120;
      break;
  }
  
  // Calculate next call time in customer's timezone
  let nextCallTime = now.plus({ minutes: waitMinutes });
  
  // Adjust for business hours (9 AM - 7 PM, Mon-Fri) in customer's timezone
  const nextHour = nextCallTime.hour;
  const nextDay = nextCallTime.weekday; // 1=Monday, 7=Sunday
  
  // If it would be after 7 PM, schedule for next morning 10 AM
  if (nextHour >= BUSINESS_HOURS.end) {
    nextCallTime = nextCallTime.plus({ days: 1 }).set({ hour: 10, minute: 0, second: 0, millisecond: 0 });
  }
  
  // If it would be before 9 AM, schedule for 10 AM same day
  if (nextHour < BUSINESS_HOURS.start) {
    nextCallTime = nextCallTime.set({ hour: 10, minute: 0, second: 0, millisecond: 0 });
  }
  
  // If weekend, move to next Monday 10 AM
  if (!BUSINESS_HOURS.days.includes(nextDay)) {
    const daysUntilMonday = nextDay === 7 ? 1 : (8 - nextDay); // Sunday=7, Saturday=6
    nextCallTime = nextCallTime.plus({ days: daysUntilMonday }).set({ hour: 10, minute: 0, second: 0, millisecond: 0 });
  }
  
  return nextCallTime.toISO();
}

function calculateConfirmationRetryTime(attemptNumber, customerTimezone, appointment) {
  // For confirmation calls, retry within the 1-hour window before appointment
  // Retry 1: 45 min before, Retry 2: 30 min before, Retry 3: 15 min before
  
  const appointmentTime = DateTime.fromMillis(appointment.startTime).setZone(customerTimezone);
  const now = DateTime.now().setZone(customerTimezone);
  
  // Calculate minutes before appointment for each retry
  let minutesBeforeAppointment;
  
  switch(attemptNumber) {
    case 1:
      minutesBeforeAppointment = 45; // Retry at 45 min before appointment
      break;
    case 2:
      minutesBeforeAppointment = 30; // Retry at 30 min before appointment
      break;
    case 3:
      minutesBeforeAppointment = 15; // Retry at 15 min before appointment
      break;
    default:
      minutesBeforeAppointment = 15;
  }
  
  // Calculate retry time
  let retryTime = appointmentTime.minus({ minutes: minutesBeforeAppointment });
  
  // Don't schedule retry in the past - if it's already past the retry time, try immediately
  if (retryTime < now) {
    retryTime = now.plus({ minutes: 5 }); // Try in 5 minutes
  }
  
  // Don't schedule retry more than 1 hour before appointment
  const oneHourBefore = appointmentTime.minus({ hours: 1 });
  if (retryTime < oneHourBefore) {
    retryTime = oneHourBefore.plus({ minutes: 5 }); // Start 55 min before
  }
  
  return retryTime.toISO();
}

function mapEndedReasonToResult(endedReason) {
  switch(endedReason) {
    case 'customer-busy':
    case 'user-busy':
    case 'busy':
    case 'line_busy':
      return 'busy';
    case 'customer-did-not-answer':
    case 'no-answer-from-user':
    case 'no_answer':
    case 'no_answer_from_user':
      return 'no_answer';
    case 'voicemail':
    case 'voicemail-reached':
    case 'voicemail_detected':
      return 'voicemail';
    case 'assistant-ended-call':
    case 'customer-ended-call':
    case 'call_completed':
    case 'ended_by_agent':
    case 'ended_by_customer':
      return 'answered';
    default:
      return 'failed';
  }
}

async function updateCallStatus(contactId, fields) {
  const customFields = [];
  
  if (GHL_FIELD_CALL_ATTEMPTS && fields.call_attempts) {
    customFields.push({ id: GHL_FIELD_CALL_ATTEMPTS, value: fields.call_attempts });
  }
  if (GHL_FIELD_CALL_STATUS && fields.call_status) {
    customFields.push({ id: GHL_FIELD_CALL_STATUS, value: fields.call_status });
  }
  if (GHL_FIELD_CALL_RESULT && fields.call_result) {
    customFields.push({ id: GHL_FIELD_CALL_RESULT, value: fields.call_result });
  }
  if (GHL_FIELD_ENDED_REASON && fields.ended_reason) {
    customFields.push({ id: GHL_FIELD_ENDED_REASON, value: fields.ended_reason });
  }
  if (GHL_FIELD_NEXT_CALL_SCHEDULED && fields.next_call_scheduled) {
    customFields.push({ id: GHL_FIELD_NEXT_CALL_SCHEDULED, value: fields.next_call_scheduled });
  }
  if (GHL_FIELD_LAST_CALL_TIME && fields.last_call_time) {
    customFields.push({ id: GHL_FIELD_LAST_CALL_TIME, value: fields.last_call_time });
  }
  if (GHL_FIELD_SMS_SENT && fields.sms_sent) {
    customFields.push({ id: GHL_FIELD_SMS_SENT, value: fields.sms_sent });
  }
  if (GHL_FIELD_SMS_SENT_AT && fields.sms_sent_at) {
    customFields.push({ id: GHL_FIELD_SMS_SENT_AT, value: fields.sms_sent_at });
  }
  if (GHL_FIELD_CONFIRMATION_STATUS && fields.confirmation_status) {
    customFields.push({ id: GHL_FIELD_CONFIRMATION_STATUS, value: fields.confirmation_status });
  }
  
  if (customFields.length > 0) {
    await ghlApiRequest('PUT', `/contacts/${contactId}`, { customFields });
  }
}

async function triggerFollowUpActions(contactId, contact, attemptNumber, endedReason, callType) {
  // After 2nd failed attempt, send SMS (for outbound only)
  // Note: This requires conversations.write API scope, or can be handled by GHL workflow
  if (attemptNumber === 2 && callType === 'outbound') {
    console.log(`📱 Attempt #2 failed - sending SMS follow-up`);
    try {
      await sendOutboundFollowUpSMS(contact);
      await updateCallStatus(contactId, {
        sms_sent: 'yes',
        sms_sent_at: new Date().toISOString()
      });
    } catch (smsError) {
      // SMS may fail if API scope not available - can be handled by GHL workflow instead
      console.warn('⚠️ SMS API call failed - consider using GHL workflow for retry SMS:', smsError.message);
    }
  }
  
  // After 3rd failed attempt, add manual follow-up tag (for outbound only)
  if (attemptNumber >= 3 && callType === 'outbound') {
    console.log(`🏷️ Attempt #3 failed - adding manual follow-up tag`);
    await addTagToContact(contactId, 'needs manual follow-up');
  }
  
  // Special case: Voicemail on first attempt - send SMS immediately (for outbound only)
  // Note: This requires conversations.write API scope, or can be handled by GHL workflow
  if (attemptNumber === 1 && 
      callType === 'outbound' &&
      (endedReason === 'voicemail' || endedReason === 'voicemail-reached' || endedReason === 'voicemail_detected')) {
    console.log(`📱 Voicemail on first attempt - sending immediate SMS`);
    try {
      await sendOutboundFollowUpSMS(contact);
      await updateCallStatus(contactId, {
        sms_sent: 'yes',
        sms_sent_at: new Date().toISOString()
      });
    } catch (smsError) {
      // SMS may fail if API scope not available - can be handled by GHL workflow instead
      console.warn('⚠️ SMS API call failed - consider using GHL workflow for voicemail SMS:', smsError.message);
    }
  }
}
