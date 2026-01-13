import { ghlApiRequest } from './client.js';
import { logInfo, logError } from '../../utils/logger.js';

/**
 * Trigger a GHL workflow via webhook URL
 * @param {string} webhookUrl - The GHL inbound webhook URL for the workflow
 * @param {string} contactId - The GHL contact ID
 * @param {object} data - Additional data to pass to the workflow
 * @returns {Promise<{success: boolean, contactId?: string}>}
 */
export async function triggerWorkflowViaWebhook(webhookUrl, contactId, data = {}) {
  try {
    if (!webhookUrl) {
      logError('Workflow webhook trigger skipped: No webhook URL provided');
      return { success: false, error: 'Webhook URL is required' };
    }

    if (!contactId) {
      logError('Workflow webhook trigger skipped: No contact ID provided');
      return { success: false, error: 'Contact ID is required' };
    }

    logInfo('Triggering GHL workflow via webhook', {
      webhookUrl: webhookUrl.substring(0, 50) + '...', // Log partial URL for security
      contactId,
      data
    });

    // Call GHL inbound webhook with contact data
    const axios = (await import('axios')).default;
    const response = await axios.post(webhookUrl, {
      contact_id: contactId,
      contact: {
        id: contactId
      },
      ...data
    }, {
      headers: {
        'Content-Type': 'application/json'
      }
    });

    logInfo('GHL workflow triggered successfully via webhook', {
      contactId,
      status: response.status
    });

    return {
      success: true,
      contactId,
      response: response.data
    };
  } catch (error) {
    logError('Failed to trigger GHL workflow via webhook', {
      contactId,
      error: error.message || String(error),
      response: error.response?.data
    });

    return {
      success: false,
      error: error.message || String(error),
      contactId
    };
  }
}

/**
 * Trigger a GHL workflow for a contact using workflow ID
 * Legacy method - may not work reliably with Private Integration Tokens (404 errors are expected)
 * Workflows should trigger automatically via "Contact Changed" trigger when custom fields are updated
 * @param {string} workflowId - The GHL workflow ID (UUID with dashes)
 * @param {string} contactId - The GHL contact ID
 * @param {object} customData - Custom data to pass to the workflow
 * @returns {Promise<{success: boolean, workflowId?: string, contactId?: string}>}
 */
export async function triggerWorkflow(workflowId, contactId, customData = {}) {
  try {
    if (!workflowId) {
      logError('Workflow trigger skipped: No workflow ID provided');
      return { success: false, error: 'Workflow ID is required' };
    }

    if (!contactId) {
      logError('Workflow trigger skipped: No contact ID provided');
      return { success: false, error: 'Contact ID is required' };
    }

    logInfo('Triggering GHL workflow via API', {
      workflowId,
      contactId,
      customData
    });

    // Use direct axios call (matching working VAPI project implementation)
    // Critical: Must include Version header and use exact endpoint format
    // For Private Integration Tokens, may need locationId in body
    const axios = (await import('axios')).default;
    const GHL_API_KEY = process.env.GHL_API_KEY;
    const GHL_LOCATION_ID = process.env.GHL_LOCATION_ID;
    const BASE_URL = 'https://services.leadconnectorhq.com';

    // Try with locationId in body (required for Private Integration Tokens)
    const requestBody = {
      customData,
      ...(GHL_LOCATION_ID && { locationId: GHL_LOCATION_ID }) // Add locationId if available
    };

    const response = await axios.post(
      `${BASE_URL}/workflows/${workflowId}/contacts/${contactId}`,
      requestBody,
      {
        headers: {
          'Authorization': `Bearer ${GHL_API_KEY}`,
          'Content-Type': 'application/json',
          'Version': '2021-07-28' // ← CRITICAL: This header is required!
        }
      }
    );

    logInfo('GHL workflow triggered successfully', {
      workflowId,
      contactId,
      status: response.status,
      response: response.data
    });

    return {
      success: true,
      workflowId,
      contactId,
      response: response.data
    };
  } catch (error) {
    // 404 errors are expected with Private Integration Tokens - workflows trigger via "Contact Changed" trigger
    // Log error but don't fail - confirmation update should still succeed
    const status = error.response?.status;
    const is404 = status === 404;
    
    if (is404) {
      // 404 is expected - workflow will trigger automatically via "Contact Changed" trigger
      logInfo('Workflow API trigger not available (expected with Private Integration Tokens)', {
        workflowId,
        contactId,
        note: 'Workflow will trigger automatically via "Contact Changed" trigger when custom field updates'
      });
    } else {
      // Other errors - log full details for debugging
      console.error('⚠️ Could not trigger workflow:', error.response?.data?.message || error.message);
      logError('Error triggering GHL workflow', {
        workflowId,
        contactId,
        status: error.response?.status,
        errorData: error.response?.data,
        errorMessage: error.message
      });
    }

    // Don't throw - workflow trigger failure shouldn't break the status update
    // Workflows trigger automatically via "Contact Changed" trigger when custom fields are updated
    return {
      success: false,
      error: error.message || String(error),
      status: error.response?.status,
      workflowId,
      contactId,
      skipped: is404 // Mark 404 as "skipped" (expected behavior)
    };
  }
}

/**
 * Trigger the appropriate workflow based on confirmation status
 * Uses workflow IDs via API (matching working VAPI project implementation)
 * @param {string} status - The confirmation status (confirmed, cancelled, rescheduled)
 * @param {string} contactId - The GHL contact ID
 * @returns {Promise<{success: boolean}>}
 */
export async function triggerConfirmationWorkflow(status, contactId) {
  // Get workflow IDs from environment variables (matching working VAPI project)
  const GHL_WORKFLOW_CONFIRMED_ID = process.env.GHL_WORKFLOW_CONFIRMED_ID;
  const GHL_WORKFLOW_CANCELLED_ID = process.env.GHL_WORKFLOW_CANCELLED_ID;
  const GHL_WORKFLOW_RESCHEDULED_ID = process.env.GHL_WORKFLOW_RESCHEDULED_ID;

  let workflowId;
  let workflowName;

  switch (status) {
    case 'confirmed':
      workflowId = GHL_WORKFLOW_CONFIRMED_ID;
      workflowName = 'Appointment Confirmed';
      break;
    case 'cancelled':
      workflowId = GHL_WORKFLOW_CANCELLED_ID;
      workflowName = 'Appointment Cancelled';
      break;
    case 'rescheduled':
      workflowId = GHL_WORKFLOW_RESCHEDULED_ID;
      workflowName = 'Appointment Rescheduled';
      break;
    default:
      logError('Unknown confirmation status for workflow trigger', { status });
      return { success: false, error: `Unknown status: ${status}` };
  }

  if (!workflowId) {
    logInfo('Workflow trigger skipped: Workflow ID not configured', { 
      status, 
      workflowName,
      note: 'Add GHL_WORKFLOW_CONFIRMED_ID, GHL_WORKFLOW_CANCELLED_ID, GHL_WORKFLOW_RESCHEDULED_ID to .env'
    });
    return { 
      success: false, 
      error: `Workflow ID for "${status}" not configured in .env`,
      skipped: true 
    };
  }

  // Trigger workflow using API (matching working VAPI project implementation)
  return await triggerWorkflow(workflowId, contactId, {
    confirmation_status: status,
    confirmation_time: new Date().toISOString()
  });
}

