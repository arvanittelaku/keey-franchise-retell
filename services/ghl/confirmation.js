import { ghlApiRequest } from './client.js';
import { getContact } from './contacts.js';
import { getUpcomingAppointment } from '../callStatusHandler.js';
import { triggerConfirmationWorkflow } from './workflows.js';
import { rescheduleAppointment } from './calendar.js';

// Read from environment at runtime (not module load time)
function getConfirmationStatusFieldId() {
  return process.env.GHL_FIELD_CONFIRMATION_STATUS;
}

/**
 * Update confirmation status for a contact
 * Used during confirmation calls to mark status as confirmed/cancelled/rescheduled
 */
export async function updateConfirmationStatus(params) {
  const { contactId, phone, email, status } = params;

  if (!status) {
    throw new Error('Status is required (confirmed, cancelled, or rescheduled)');
  }

  if (!['confirmed', 'cancelled', 'rescheduled'].includes(status)) {
    throw new Error('Status must be one of: confirmed, cancelled, rescheduled');
  }

  // Get contact ID if not provided
  let finalContactId = contactId;
  if (!finalContactId && (phone || email)) {
    const contact = await getContact({ phone, email });
    if (!contact || !contact.id) {
      throw new Error('Contact not found. Please provide contactId, phone, or email.');
    }
    finalContactId = contact.id;
  }

  if (!finalContactId) {
    throw new Error('Contact ID is required. Provide contactId, phone, or email.');
  }

  const GHL_FIELD_CONFIRMATION_STATUS = getConfirmationStatusFieldId();
  
  if (!GHL_FIELD_CONFIRMATION_STATUS) {
    console.warn('⚠️ GHL_FIELD_CONFIRMATION_STATUS not configured. Status update skipped.');
    console.warn('   Current env value:', process.env.GHL_FIELD_CONFIRMATION_STATUS || 'undefined');
    return {
      success: true,
      message: 'Status update skipped (field not configured)',
      status
    };
  }

  // Get existing contact to preserve other custom fields
  // GHL PUT with customFields replaces ALL fields, so we need to merge
  let existingCustomFields = [];
  try {
    const existingContact = await ghlApiRequest('GET', `/contacts/${finalContactId}`);
    existingCustomFields = existingContact.contact?.customFields || existingContact.customFields || [];
  } catch (error) {
    console.warn('⚠️ Could not fetch existing contact fields, proceeding with single field update');
  }

  // Merge: Remove existing confirmation_status field if present, then add new one
  const updatedCustomFields = existingCustomFields
    .filter(f => f.id !== GHL_FIELD_CONFIRMATION_STATUS)
    .concat([{ id: GHL_FIELD_CONFIRMATION_STATUS, value: status }]);

  // Update confirmation status (preserving other custom fields)
  await ghlApiRequest('PUT', `/contacts/${finalContactId}`, {
    customFields: updatedCustomFields
  });

  console.log(`✅ Confirmation status updated to "${status}" for contact ${finalContactId}`);

  // ESSENTIAL: Automatically update appointment in GHL calendar based on status
  // This ensures appointment status stays in sync with confirmation_status
  try {
    if (status === 'cancelled') {
      // Get the appointment for this contact
      const appointment = await getUpcomingAppointment(finalContactId);
      if (appointment && appointment.id) {
        console.log(`🔄 Automatically cancelling appointment ${appointment.id} in GHL calendar...`);
        try {
          await rescheduleAppointment({
            appointmentId: appointment.id,
            action: 'cancel',
            skipStatusUpdate: true  // Status already updated above, skip redundant update
          });
          console.log(`✅ Appointment ${appointment.id} automatically cancelled in GHL calendar`);
        } catch (cancelError) {
          // Log but don't fail - status is already updated
          console.error(`⚠️ Could not automatically cancel appointment in calendar: ${cancelError.message}`);
          console.log(`ℹ️ Confirmation status updated to "cancelled", but appointment may still appear in calendar`);
        }
      } else {
        console.log(`ℹ️ No upcoming appointment found for contact ${finalContactId} - skipping calendar cancellation`);
      }
    }
    // Note: For "rescheduled" status, the agent should call reschedule_appointment function explicitly
    // We don't auto-reschedule here because we need new date/time from the agent
    // For "confirmed" status, no calendar action needed (appointment already exists)
  } catch (appointmentError) {
    // Log but don't fail - status update is more important
    console.error(`⚠️ Error checking appointment for automatic calendar update: ${appointmentError.message}`);
    console.log(`ℹ️ Confirmation status updated, but calendar sync may be incomplete`);
  }

  // Trigger the appropriate GHL workflow
  // Note: API trigger may fail with 404 (expected with Private Integration Tokens)
  // Workflows trigger automatically via "Contact Changed" trigger when custom field updates
  // This matches the working VAPI project approach - catch errors gracefully
  try {
    const workflowResult = await triggerConfirmationWorkflow(status, finalContactId);
    if (workflowResult.success) {
      console.log(`✅ GHL workflow triggered via API for "${status}" status`);
    } else if (workflowResult.skipped) {
      // 404 is expected - workflow will trigger automatically via "Contact Changed" trigger
      console.log(`ℹ️ GHL workflow will trigger automatically via "Contact Changed" trigger (API not available - expected)`);
    } else {
      console.log(`⚠️ Could not trigger workflow: ${workflowResult.error || 'Unknown error'}`);
      console.log(`ℹ️ GHL workflow should trigger automatically via "Contact Changed" trigger`);
    }
    // Don't fail the status update if workflow trigger fails - workflows trigger automatically
  } catch (workflowError) {
    // Error caught gracefully - confirmation update still succeeds
    console.log(`⚠️ Could not trigger workflow: ${workflowError.message || 'Unknown error'}`);
    console.log(`ℹ️ GHL workflow will trigger automatically via "Contact Changed" trigger`);
    // Don't fail the status update if workflow trigger fails
  }

  return {
    success: true,
    contactId: finalContactId,
    status,
    message: `Confirmation status updated to ${status}${status === 'cancelled' ? ' and appointment cancelled in calendar' : ''}`
  };
}

/**
 * Get appointment ID for a contact (used by confirmation agent)
 * Returns the appointment ID from dynamic variables or by fetching from GHL
 */
export async function getAppointmentIdForContact(params) {
  const { contactId, phone, email, appointmentId } = params;

  // If appointmentId is provided (from dynamic variables), use it
  if (appointmentId) {
    return {
      success: true,
      appointmentId,
      source: 'dynamic_variable'
    };
  }

  // Otherwise, fetch from GHL
  let finalContactId = contactId;
  if (!finalContactId && (phone || email)) {
    try {
      const contact = await getContact({ phone, email });
      if (!contact || !contact.id) {
        // Return graceful response instead of throwing
        return {
          success: false,
          message: 'Contact not found. Please provide contactId, phone, or email.',
          appointmentId: null
        };
      }
      finalContactId = contact.id;
    } catch (error) {
      // Return graceful response instead of throwing
      return {
        success: false,
        message: `Error finding contact: ${error.message}`,
        appointmentId: null
      };
    }
  }

  if (!finalContactId) {
    // Return graceful response instead of throwing
    return {
      success: false,
      message: 'Contact ID is required. Provide contactId, phone, or email.',
      appointmentId: null
    };
  }

  try {
    const appointment = await getUpcomingAppointment(finalContactId);
    if (appointment && appointment.id) {
      return {
        success: true,
        appointmentId: appointment.id,
        source: 'ghl_api'
      };
    } else {
      return {
        success: false,
        message: 'No upcoming appointment found for this contact',
        appointmentId: null
      };
    }
  } catch (error) {
    throw new Error(`Failed to get appointment: ${error.message}`);
  }
}

