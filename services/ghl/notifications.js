import { ghlApiRequest } from './client.js';
import { getContact } from './contacts.js';

/**
 * Create a notification request for a contact
 * Saves to GHL custom field or creates a task for follow-up
 */
export async function createNotificationRequest(params) {
  const { contactId, phone, email, preferredDate, preferredTime, reason = 'earlier_slot_requested' } = params;
  
  // Get contact ID if not provided
  let finalContactId = contactId;
  if (!finalContactId && (phone || email)) {
    const contact = await getContact({ phone, email });
    if (!contact || !contact.id) {
      throw new Error('Contact not found. Cannot create notification request.');
    }
    finalContactId = contact.id;
  }
  
  if (!finalContactId) {
    throw new Error('Contact ID is required to create notification request.');
  }
  
  // Get existing contact to preserve custom fields
  let existingCustomFields = [];
  try {
    const existingContact = await ghlApiRequest('GET', `/contacts/${finalContactId}`);
    existingCustomFields = existingContact.contact?.customFields || existingContact.customFields || [];
  } catch (error) {
    console.warn('⚠️ Could not fetch existing contact fields');
  }
  
  // Create notification request data
  const notificationData = {
    preferredDate: preferredDate || null,
    preferredTime: preferredTime || null,
    reason: reason,
    requestedAt: new Date().toISOString()
  };
  
  // Save to custom field if available, or create a note/task
  // For now, we'll add it as a custom field or note
  // You can create a custom field in GHL for "Notification Request" if needed
  
  // Add note to contact
  try {
    await ghlApiRequest('POST', `/contacts/${finalContactId}/notes`, {
      body: `Notification Request: User wants to be notified when earlier slots become available. Preferred: ${preferredDate || 'any'} at ${preferredTime || 'any time'}. Reason: ${reason}`
    });
  } catch (error) {
    console.warn('⚠️ Could not create note, continuing...');
  }
  
  // Add tag to contact for easy filtering
  try {
    const contact = await ghlApiRequest('GET', `/contacts/${finalContactId}`);
    const existingTags = contact.contact?.tags || contact.tags || [];
    if (!existingTags.includes('Notify When Available')) {
      const updatedTags = [...existingTags, 'Notify When Available'];
      await ghlApiRequest('PUT', `/contacts/${finalContactId}`, {
        tags: updatedTags
      });
    }
  } catch (error) {
    console.warn('⚠️ Could not add tag, continuing...');
  }
  
  return {
    success: true,
    contactId: finalContactId,
    message: 'Notification request created. Contact will be notified when earlier slots become available.',
    notificationData
  };
}

