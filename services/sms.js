import { ghlApiRequest } from './ghl/client.js';

// Helper function to get location ID (reads dynamically, not at module load time)
function getLocationId() {
  const locationId = process.env.GHL_LOCATION_ID;
  if (!locationId) {
    throw new Error('GHL_LOCATION_ID is not configured. Please set it in your .env file.');
  }
  return locationId;
}

/**
 * Send SMS via GHL API
 * @param {string} phone - Phone number (E.164 format)
 * @param {string} message - SMS message
 * @returns {Promise<{success: boolean, messageId?: string}>}
 */
export async function sendSMS(phone, message) {
  try {
    // GHL SMS API endpoint
    const response = await ghlApiRequest(
      'POST',
      '/conversations/messages',
      {
        locationId: getLocationId(),
        phoneNumber: phone,
        message: message,
        type: 'sms'
      }
    );

    return {
      success: true,
      messageId: response.messageId || response.id
    };
  } catch (error) {
    console.error('❌ Error sending SMS:', error);
    // Don't throw - SMS failure shouldn't break the retry system
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Send appointment confirmation SMS
 */
export async function sendConfirmationSMS(contact, appointment) {
  const firstName = contact.firstName || 'there';
  const date = new Date(appointment.startTime).toLocaleDateString();
  const time = new Date(appointment.startTime).toLocaleTimeString('en-GB', { 
    hour: '2-digit', 
    minute: '2-digit' 
  });

  const message = `Hi ${firstName}! This is KEEY Franchise. Your discovery call is confirmed for ${date} at ${time}. We look forward to speaking with you!`;

  return await sendSMS(contact.phone, message);
}

/**
 * Send appointment cancellation SMS
 */
export async function sendCancellationSMS(contact) {
  const firstName = contact.firstName || 'there';
  const message = `Hi ${firstName}! This is KEEY Franchise. Your discovery call has been cancelled. If you'd like to reschedule, please let us know.`;

  return await sendSMS(contact.phone, message);
}

/**
 * Send appointment rescheduling SMS
 */
export async function sendReschedulingSMS(contact, newAppointment) {
  const firstName = contact.firstName || 'there';
  const date = new Date(newAppointment.startTime).toLocaleDateString();
  const time = new Date(newAppointment.startTime).toLocaleTimeString('en-GB', { 
    hour: '2-digit', 
    minute: '2-digit' 
  });

  const message = `Hi ${firstName}! This is KEEY Franchise. Your discovery call has been rescheduled to ${date} at ${time}. We look forward to speaking with you!`;

  return await sendSMS(contact.phone, message);
}

/**
 * Send follow-up SMS when confirmation call isn't answered
 */
export async function sendConfirmationFollowUpSMS(contact, appointment) {
  const firstName = contact.firstName || 'there';
  const date = new Date(appointment.startTime).toLocaleDateString();
  const time = new Date(appointment.startTime).toLocaleTimeString('en-GB', { 
    hour: '2-digit', 
    minute: '2-digit' 
  });

  const message = `Hi ${firstName}! This is KEEY Franchise. We tried calling to confirm your discovery call scheduled for ${date} at ${time}. Please confirm if you'll be able to make it. Reply YES to confirm or NO to reschedule.`;

  return await sendSMS(contact.phone, message);
}

/**
 * Send outbound follow-up SMS (after 2nd failed attempt)
 */
export async function sendOutboundFollowUpSMS(contact) {
  const firstName = contact.firstName || 'there';
  const bookingLink = process.env.BOOKING_LINK || 'https://keey-franchise.vercel.app/booking';
  
  const message = `Hi ${firstName}! We tried calling about the KEEY franchise opportunity. Book your free discovery call: ${bookingLink} - KEEY Franchise Team`;

  return await sendSMS(contact.phone, message);
}

