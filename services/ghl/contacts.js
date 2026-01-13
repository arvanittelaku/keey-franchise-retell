import { ghlApiRequest } from './client.js';

// Helper function to get location ID (reads dynamically, not at module load time)
function getLocationId() {
  const locationId = process.env.GHL_LOCATION_ID;
  if (!locationId) {
    throw new Error('GHL_LOCATION_ID is not configured. Please set it in your .env file.');
  }
  return locationId;
}

export async function createOrUpdateContact(params) {
  const {
    name,
    email,
    phone,
    interestedCity,
    timeline,
    investmentCapacity,
    qualificationStatus,
    callSource = 'Voice Agent - Inbound Call'
  } = params;

  // Split name into first and last
  const nameParts = name.trim().split(' ');
  const firstName = nameParts[0] || '';
  const lastName = nameParts.slice(1).join(' ') || '';

  // Check if contact exists
  // For Private Integration Tokens, we fetch all contacts and filter client-side
  let existingContact = null;
  if (phone) {
    try {
      const response = await ghlApiRequest('GET', '/contacts/');
      const contacts = response.contacts || [];
      existingContact = contacts.find(c => c.phone === phone || c.phone === `+${phone.replace(/^\+/, '')}`);
    } catch (error) {
      // Contact doesn't exist, continue to create
    }
  }

  // Build custom fields
  const customFields = [];
  
  if (process.env.GHL_CUSTOM_FIELD_INTERESTED_CITY && interestedCity) {
    customFields.push({
      id: process.env.GHL_CUSTOM_FIELD_INTERESTED_CITY,
      value: interestedCity
    });
  }

  if (process.env.GHL_CUSTOM_FIELD_TIMELINE && timeline) {
    customFields.push({
      id: process.env.GHL_CUSTOM_FIELD_TIMELINE,
      value: timeline
    });
  }

  if (process.env.GHL_CUSTOM_FIELD_INVESTMENT_CAPACITY && investmentCapacity) {
    customFields.push({
      id: process.env.GHL_CUSTOM_FIELD_INVESTMENT_CAPACITY,
      value: investmentCapacity
    });
  }

  if (process.env.GHL_CUSTOM_FIELD_QUALIFICATION_STATUS && qualificationStatus) {
    customFields.push({
      id: process.env.GHL_CUSTOM_FIELD_QUALIFICATION_STATUS,
      value: qualificationStatus
    });
  }

  if (process.env.GHL_CUSTOM_FIELD_CALL_SOURCE) {
    customFields.push({
      id: process.env.GHL_CUSTOM_FIELD_CALL_SOURCE,
      value: callSource
    });
  }

  // Build tags
  const tags = ['Franchise Lead', callSource.includes('Inbound') ? 'Inbound Call' : 'Outbound Call'];
  if (qualificationStatus) {
    tags.push(`${qualificationStatus} Lead`);
  }
  if (interestedCity) {
    tags.push(`${interestedCity} Interest`);
  }

  // Sanitize email (remove trailing commas, spaces, etc.)
  let sanitizedEmail = email ? email.trim().replace(/[,; ]+$/, '') : email;
  if (sanitizedEmail !== email) {
    console.log(`🧹 Sanitized email in createOrUpdateContact: "${email}" → "${sanitizedEmail}"`);
  }

  // Validate email format (must have @ and a TLD)
  if (sanitizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sanitizedEmail)) {
    throw new Error(`Invalid email format: "${sanitizedEmail}". Please provide a valid email address (e.g., name@example.com).`);
  }

  // Build contact data - locationId only for POST (create), not PUT (update)
  const baseContactData = {
    firstName,
    lastName,
    email: sanitizedEmail, // Use sanitized email
    phone,
    customFields,
    tags
  };

  let response;
  if (existingContact) {
    // Update existing contact - DO NOT include locationId in PUT requests
    response = await ghlApiRequest(
      'PUT',
      `/contacts/${existingContact.id}`,
      baseContactData
    );
    return {
      id: existingContact.id,
      created: false,
      updated: true,
      ...response.contact
    };
  } else {
    // Create new contact - locationId required for POST requests
    const createContactData = {
      ...baseContactData,
      locationId: getLocationId() // Required for Private Integration Tokens
    };
    try {
      response = await ghlApiRequest(
        'POST',
        '/contacts/',
        createContactData
      );
      return {
        id: response.contact?.id,
        created: true,
        updated: false,
        ...response.contact
      };
    } catch (createError) {
      // Helper to extract error message from GHL's error format
      // GHL can return message as string OR as object like {"0": "error message"}
      const extractErrorMessage = (error) => {
        if (!error) return '';
        
        // Try errorData.message first
        if (error.errorData?.message) {
          if (typeof error.errorData.message === 'string') {
            return error.errorData.message;
          } else if (typeof error.errorData.message === 'object') {
            // Extract first value from object (e.g., {"0": "email must be an email"})
            const firstValue = Object.values(error.errorData.message)[0];
            if (typeof firstValue === 'string') {
              return firstValue;
            }
          }
        }
        
        // Fallback to error.message
        if (error.message && typeof error.message === 'string') {
          return error.message;
        }
        
        return 'Unknown error occurred';
      };

      const errorMessage = extractErrorMessage(createError);
      const isDuplicateError = errorMessage.toLowerCase().includes('duplicated') || 
                               errorMessage.toLowerCase().includes('duplicate');

      // Handle duplicate contact error gracefully
      // This can happen if contact was created between our search and create attempt
      // (e.g., by book_discovery_call or another process)
      if (isDuplicateError) {
        const errorData = createError.errorData || createError.response?.data || {};
        const existingContactId = errorData.meta?.contactId;
        
        if (existingContactId) {
          console.log(`ℹ️ Contact already exists (duplicate detected): ${existingContactId}. Updating with qualification data.`);
          // CRITICAL: Update the existing contact with qualification data
          // Don't just return - we need to save the qualification data!
          try {
            const updateResponse = await ghlApiRequest(
              'PUT',
              `/contacts/${existingContactId}`,
              baseContactData // This includes customFields with qualification data
            );
            console.log(`✅ Updated existing contact ${existingContactId} with qualification data`);
            return {
              id: existingContactId,
              created: false,
              updated: true,
              ...updateResponse.contact
            };
          } catch (updateError) {
            // Check if update failed due to phone number conflict with another contact
            const updateErrorData = updateError.errorData || updateError.response?.data || {};
            const updateErrorMessage = updateErrorData.message || updateError.message || '';
            const isPhoneConflict = updateErrorMessage.toLowerCase().includes('duplicated') && 
                                   updateErrorData.meta?.matchingField === 'phone' &&
                                   updateErrorData.meta?.contactId &&
                                   updateErrorData.meta.contactId !== existingContactId;
            
            if (isPhoneConflict) {
              // Phone number belongs to a different contact - update that one instead
              const phoneOwnerContactId = updateErrorData.meta.contactId;
              console.log(`ℹ️ Phone number belongs to different contact (${phoneOwnerContactId}). Updating that contact instead.`);
              try {
                // Update the contact that owns the phone number
                // Exclude both phone AND email to avoid conflicts (only update customFields and tags)
                const phoneOwnerUpdateData = {
                  firstName: baseContactData.firstName,
                  lastName: baseContactData.lastName,
                  // Don't update phone or email - only update qualification data
                  customFields: baseContactData.customFields,
                  tags: baseContactData.tags
                };
                const phoneOwnerResponse = await ghlApiRequest(
                  'PUT',
                  `/contacts/${phoneOwnerContactId}`,
                  phoneOwnerUpdateData
                );
                console.log(`✅ Updated contact ${phoneOwnerContactId} (phone owner) with qualification data`);
                return {
                  id: phoneOwnerContactId,
                  created: false,
                  updated: true,
                  ...phoneOwnerResponse.contact
                };
              } catch (phoneOwnerUpdateError) {
                // Check if this is also an email conflict (circular conflict)
                const phoneOwnerErrorData = phoneOwnerUpdateError.errorData || phoneOwnerUpdateError.response?.data || {};
                const phoneOwnerErrorMessage = phoneOwnerErrorData.message || phoneOwnerUpdateError.message || '';
                const isEmailConflict = phoneOwnerErrorMessage.toLowerCase().includes('duplicated') && 
                                       phoneOwnerErrorData.meta?.matchingField === 'email';
                
                if (isEmailConflict) {
                  // Circular conflict: email belongs to original contact, phone belongs to this contact
                  // Just update customFields and tags, skip name/email/phone entirely
                  console.log(`ℹ️ Circular conflict detected. Updating only customFields and tags.`);
                  try {
                    const safeUpdateData = {
                      customFields: baseContactData.customFields,
                      tags: baseContactData.tags
                    };
                    const safeResponse = await ghlApiRequest(
                      'PUT',
                      `/contacts/${phoneOwnerContactId}`,
                      safeUpdateData
                    );
                    console.log(`✅ Updated contact ${phoneOwnerContactId} with qualification data (skipped conflicting fields)`);
                    return {
                      id: phoneOwnerContactId,
                      created: false,
                      updated: true,
                      ...safeResponse.contact
                    };
                  } catch (safeUpdateError) {
                    console.error(`⚠️ Failed to update contact with qualification data:`, safeUpdateError);
                    // Return the phone owner contact ID anyway so booking can proceed
                    return {
                      id: phoneOwnerContactId,
                      created: false,
                      updated: false,
                      message: 'Contact exists (update with qualification data failed)'
                    };
                  }
                } else {
                  console.error(`⚠️ Failed to update phone owner contact:`, phoneOwnerUpdateError);
                  // Return the phone owner contact ID anyway so booking can proceed
                  return {
                    id: phoneOwnerContactId,
                    created: false,
                    updated: false,
                    message: 'Contact exists (update with qualification data failed)'
                  };
                }
              }
            } else {
              // Other update error - log and return existing contact ID
              console.error(`⚠️ Failed to update existing contact with qualification data:`, updateError);
              return {
                id: existingContactId,
                created: false,
                updated: false,
                message: 'Contact already exists (update with qualification data failed)'
              };
            }
          }
        } else {
          // Try to fetch the contact by email/phone as fallback
          console.log(`⚠️ Duplicate error but no contactId in error. Attempting to fetch contact...`);
          const fetchedContact = await getContact({ email: sanitizedEmail, phone: phone });
          if (fetchedContact && fetchedContact.id) {
            console.log(`✅ Found existing contact: ${fetchedContact.id}`);
            return {
              id: fetchedContact.id,
              created: false,
              updated: false,
              ...fetchedContact
            };
          }
        }
      }
      
      // For validation errors (like invalid email), provide a user-friendly message
      if (errorMessage.toLowerCase().includes('email') || 
          errorMessage.toLowerCase().includes('must be an email')) {
        throw new Error(`Invalid email address: "${sanitizedEmail}". Please provide a valid email address (e.g., name@example.com).`);
      }
      
      // If it's not a duplicate error, or we couldn't handle it, re-throw with extracted message
      throw new Error(`Failed to create contact: ${errorMessage}`);
    }
  }
}

export async function getContact(params) {
  const { phone, email } = params;

  // For Private Integration Tokens, we need to fetch contacts and filter client-side
  // since phone/email query params don't work reliably
  try {
    const response = await ghlApiRequest('GET', '/contacts/');
    
    // Handle empty response or no contacts
    if (!response || !response.contacts || response.contacts.length === 0) {
      console.log(`📋 No contacts found in GHL database`);
      if (phone) console.log(`   Searching for phone: ${phone}`);
      if (email) console.log(`   Searching for email: ${email}`);
      return null;
    }
    
    const contacts = response.contacts;
    console.log(`📋 Found ${contacts.length} contacts in GHL database`);
    
    if (phone) {
      // Normalize phone numbers for comparison (remove spaces, handle + prefix)
      const normalizedPhone = phone.replace(/\s/g, '').replace(/^\+/, '');
      console.log(`🔍 Searching for phone: ${phone} (normalized: ${normalizedPhone})`);
      
      const found = contacts.find(c => {
        if (!c.phone) return false;
        const contactPhone = c.phone.replace(/\s/g, '').replace(/^\+/, '');
        const matches = contactPhone === normalizedPhone || contactPhone === phone || c.phone === phone;
        if (matches) {
          console.log(`✅ Found contact: ${c.id} with phone: ${c.phone}`);
        }
        return matches;
      });
      if (found) return found;
      
      // Log all phone numbers for debugging
      console.log(`⚠️ Phone ${phone} not found. Available phones in database:`);
      contacts.slice(0, 5).forEach(c => {
        if (c.phone) console.log(`   - ${c.phone} (ID: ${c.id})`);
      });
      if (contacts.length > 5) console.log(`   ... and ${contacts.length - 5} more contacts`);
    }
    
    if (email) {
      console.log(`🔍 Searching for email: ${email}`);
      const found = contacts.find(c => {
        if (!c.email) return false;
        const matches = c.email === email || c.email?.toLowerCase() === email.toLowerCase();
        if (matches) {
          console.log(`✅ Found contact: ${c.id} with email: ${c.email}`);
        }
        return matches;
      });
      if (found) return found;
    }
  } catch (error) {
    // If fetching contacts fails (403, 404, etc.), return null
    // This is expected when:
    // - There are no contacts yet (empty database)
    // - Token lacks read permissions (shouldn't happen if scopes are correct)
    // - Network/API issues
    // Don't throw - just return null so the caller can handle it gracefully
    const errorMsg = error.message || String(error);
    if (errorMsg.includes('403') || errorMsg.includes('access')) {
      console.warn('⚠️ Could not fetch contacts - may need contacts.read scope or no contacts exist yet');
    } else {
      console.error('Error fetching contacts:', errorMsg);
    }
  }

  return null;
}

export async function addTagToContact(contactId, tag) {
  const contact = await ghlApiRequest('GET', `/contacts/${contactId}`);
  const existingTags = contact.contact?.tags || [];
  
  if (!existingTags.includes(tag)) {
    const updatedTags = [...existingTags, tag];
    await ghlApiRequest('PUT', `/contacts/${contactId}`, {
      tags: updatedTags
    });
  }
  
  return { success: true, tag };
}

export async function removeTagFromContact(contactId, tag) {
  const contact = await ghlApiRequest('GET', `/contacts/${contactId}`);
  const existingTags = contact.contact?.tags || [];
  
  const updatedTags = existingTags.filter(t => t !== tag);
  await ghlApiRequest('PUT', `/contacts/${contactId}`, {
    tags: updatedTags
  });
  
  return { success: true };
}

export async function updateCustomField(contactId, fieldId, value) {
  const contact = await ghlApiRequest('GET', `/contacts/${contactId}`);
  const existingCustomFields = contact.contact?.customFields || [];
  
  const updatedFields = existingCustomFields.filter(f => f.id !== fieldId);
  updatedFields.push({ id: fieldId, value: String(value) });
  
  await ghlApiRequest('PUT', `/contacts/${contactId}`, {
    customFields: updatedFields
  });
  
  return { success: true };
}

