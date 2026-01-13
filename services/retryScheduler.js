import { ghlApiRequest } from './ghl/client.js';
import axios from 'axios';

// Helper function to get env vars dynamically (reads them at runtime, not module load time)
function getGHLFieldId(fieldName) {
  const fieldId = process.env[`GHL_FIELD_${fieldName.toUpperCase()}`];
  if (!fieldId) {
    console.warn(`⚠️ GHL Custom Field ID for ${fieldName} is not configured.`);
  }
  return fieldId;
}

const GHL_FIELD_CALL_STATUS = getGHLFieldId('call_status');
const GHL_FIELD_NEXT_CALL_SCHEDULED = getGHLFieldId('next_call_scheduled');
const GHL_FIELD_CALL_ATTEMPTS = getGHLFieldId('call_attempts');
const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL || 'http://localhost:3000';

/**
 * Check for contacts with scheduled retries and trigger calls when time arrives
 * This should run every 5 minutes via cron job
 */
export async function checkAndTriggerRetries() {
  try {
    console.log('🔍 Checking for scheduled retries...');
    
    // Get all contacts with call_status = "retry_scheduled"
    // ghlApiRequest automatically adds locationId to GET requests
    const response = await ghlApiRequest(
      'GET',
      `/contacts/?limit=100`
    );
    
    if (!response.contacts || response.contacts.length === 0) {
      console.log('✅ No contacts found');
      return { checked: 0, triggered: 0 };
    }
    
    const now = new Date();
    let checked = 0;
    let triggered = 0;
    
    // Check each contact
    for (const contact of response.contacts) {
      const callStatus = contact.customFields?.find(f => f.id === GHL_FIELD_CALL_STATUS)?.value;
      
      // Only process contacts with retry_scheduled status
      if (callStatus !== 'retry_scheduled') {
        continue;
      }
      
      checked++;
      
      // Get next_call_scheduled time
      const nextCallScheduled = contact.customFields?.find(f => f.id === GHL_FIELD_NEXT_CALL_SCHEDULED)?.value;
      
      if (!nextCallScheduled) {
        console.log(`⚠️ Contact ${contact.id} has retry_scheduled but no next_call_scheduled time`);
        continue;
      }
      
      // Parse the scheduled time
      const scheduledTime = new Date(nextCallScheduled);
      
      // Check if it's time to trigger the retry (within last 2 minutes to account for cron timing)
      const timeDiff = scheduledTime.getTime() - now.getTime();
      const twoMinutesInMs = 2 * 60 * 1000;
      
      if (timeDiff <= twoMinutesInMs && timeDiff >= -twoMinutesInMs) {
        // Time to trigger!
        console.log(`⏰ Triggering retry for contact ${contact.id} (${contact.firstName} ${contact.lastName})`);
        
        // Determine if it's outbound or confirmation call
        // Check if contact has an upcoming appointment
        const hasAppointment = await checkForUpcomingAppointment(contact.id);
        
        const retryNumber = contact.customFields?.find(f => f.id === GHL_FIELD_CALL_ATTEMPTS)?.value || '1';
        
        // Trigger the appropriate retry endpoint
        const endpoint = hasAppointment 
          ? `${WEBHOOK_BASE_URL}/trigger-confirmation-retry`
          : `${WEBHOOK_BASE_URL}/trigger-outbound-retry`;
        
        try {
          const webhookResponse = await axios.post(
            endpoint,
            {
              contactId: contact.id,
              phone: contact.phone,
              retryNumber: retryNumber
            },
            {
              headers: {
                'Content-Type': 'application/json'
              },
              timeout: 10000 // 10 second timeout
            }
          );
          
          console.log(`✅ Retry triggered successfully for contact ${contact.id}`);
          triggered++;
        } catch (error) {
          console.error(`❌ Error triggering retry for contact ${contact.id}:`, error.message);
        }
      } else if (timeDiff < -twoMinutesInMs) {
        // Scheduled time has passed (more than 2 minutes ago) - might be stuck
        console.log(`⚠️ Contact ${contact.id} has passed scheduled time (${nextCallScheduled}) - may need manual check`);
      }
    }
    
    console.log(`✅ Checked ${checked} contacts, triggered ${triggered} retries`);
    return { checked, triggered };
    
  } catch (error) {
    console.error('❌ Error checking retries:', error);
    return { checked: 0, triggered: 0, error: error.message };
  }
}

/**
 * Check if contact has an upcoming appointment (for confirmation calls)
 */
async function checkForUpcomingAppointment(contactId) {
  try {
    if (!contactId) return false;

    // Correct endpoint: GET /contacts/{contactId}/appointments
    const response = await ghlApiRequest(
      'GET',
      `/contacts/${contactId}/appointments`
    );
    
    if (response.appointments && response.appointments.length > 0) {
      const now = Date.now();
      // Check if there's an appointment in the next 24 hours
      const upcoming = response.appointments.find(apt => {
        const aptTime = apt.startTime;
        const timeDiff = aptTime - now;
        return timeDiff > 0 && timeDiff <= 24 * 60 * 60 * 1000; // Next 24 hours
      });
      
      return !!upcoming;
    }
    
    return false;
  } catch (error) {
    console.error('Error checking appointment:', error);
    return false;
  }
}

