import axios from 'axios';
import { getContact } from '../services/ghl/contacts.js';

const RETELL_API_KEY = process.env.RETELL_API_KEY;
const OUTBOUND_AGENT_ID = process.env.RETELL_AGENT_ID_OUTBOUND;
const CONFIRMATION_AGENT_ID = process.env.RETELL_AGENT_ID_CONFIRMATION;
const RETELL_PHONE_NUMBER = process.env.RETELL_PHONE_NUMBER; // Will be set later

export async function triggerOutboundRetry(req, res) {
  try {
    const { contactId, phone, retryNumber } = req.body;
    
    if (!phone) {
      return res.status(400).json({ error: 'Phone number is required' });
    }
    
    // Get contact to pass data to agent
    const contact = await getContact({ phone });
    if (!contact) {
      return res.status(404).json({ error: 'Contact not found' });
    }
    
    // Make call via Retell API
    const callData = {
      from_number: RETELL_PHONE_NUMBER,
      to_number: phone,
      agent_id: OUTBOUND_AGENT_ID,
      retell_llm_dynamic_variables: {
        contact_name: `${contact.firstName || ''} ${contact.lastName || ''}`.trim(),
        contact_email: contact.email || '',
        retry_number: retryNumber || 1
      }
    };
    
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
    
    console.log('✅ Outbound retry call initiated:', response.data.call_id);
    
    res.json({ 
      success: true, 
      call_id: response.data.call_id,
      retry_number: retryNumber 
    });
  } catch (error) {
    console.error('❌ Error triggering outbound retry:', error);
    res.status(500).json({ error: error.message });
  }
}

export async function triggerConfirmationRetry(req, res) {
  try {
    const { contactId, phone, appointmentId, retryNumber } = req.body;
    
    if (!phone) {
      return res.status(400).json({ error: 'Phone number is required' });
    }
    
    // Get contact
    const contact = await getContact({ phone });
    if (!contact) {
      return res.status(404).json({ error: 'Contact not found' });
    }
    
    // Make call via Retell API
    const callData = {
      from_number: RETELL_PHONE_NUMBER,
      to_number: phone,
      agent_id: CONFIRMATION_AGENT_ID,
      retell_llm_dynamic_variables: {
        contact_name: `${contact.firstName || ''} ${contact.lastName || ''}`.trim(),
        appointment_id: appointmentId || '',
        retry_number: retryNumber || 1
      }
    };
    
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
    
    console.log('✅ Confirmation retry call initiated:', response.data.call_id);
    
    res.json({ 
      success: true, 
      call_id: response.data.call_id,
      retry_number: retryNumber 
    });
  } catch (error) {
    console.error('❌ Error triggering confirmation retry:', error);
    res.status(500).json({ error: error.message });
  }
}

