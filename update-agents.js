import dotenv from 'dotenv';
import axios from 'axios';
import fs from 'fs';
import { 
  FRANCHISING_ONLY_INBOUND_PROMPT,
  FRANCHISING_ONLY_OUTBOUND_PROMPT,
  FRANCHISING_ONLY_CONFIRMATION_PROMPT
} from './FRANCHISING_ONLY_KNOWLEDGE_BASE.js';

dotenv.config();

const RETELL_API_KEY = process.env.RETELL_API_KEY;
const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL || 'http://localhost:3000';

// Get existing agent IDs from .env
const INBOUND_AGENT_ID = process.env.RETELL_AGENT_ID_INBOUND;
const OUTBOUND_AGENT_ID = process.env.RETELL_AGENT_ID_OUTBOUND;
const CONFIRMATION_AGENT_ID = process.env.RETELL_AGENT_ID_CONFIRMATION;

if (!RETELL_API_KEY) {
  console.error('❌ RETELL_API_KEY is not set in .env file');
  process.exit(1);
}

// Common tools for all agents
const commonTools = [
  {
    "type": "function",
    "name": "check_calendar_availability",
    "description": "Check available time slots for discovery calls in the GHL calendar.",
    "parameters": {
      "type": "object",
      "properties": {
        "startDate": {"type": "string", "description": "Start date in ISO format (YYYY-MM-DD)"},
        "endDate": {"type": "string", "description": "End date in ISO format (YYYY-MM-DD)"},
        "timezone": {"type": "string", "description": "Timezone", "default": "Europe/London"}
      },
      "required": ["startDate", "endDate"]
    }
  },
  {
    "type": "function",
    "name": "book_discovery_call",
    "description": "Book a 20-minute discovery call appointment in GHL calendar.",
    "parameters": {
      "type": "object",
      "properties": {
        "contactName": {"type": "string", "description": "Caller's full name"},
        "contactEmail": {"type": "string", "description": "Caller's email address"},
        "contactPhone": {"type": "string", "description": "Caller's phone number"},
        "appointmentDate": {"type": "string", "description": "Appointment date in ISO format (YYYY-MM-DD)"},
        "appointmentTime": {"type": "string", "description": "Appointment time in HH:MM format (24-hour)"},
        "timezone": {"type": "string", "description": "Timezone", "default": "Europe/London"},
        "interestedCity": {"type": "string", "description": "City/territory they're interested in (collected during qualification)"},
        "timeline": {"type": "string", "description": "Timeline for getting started: 1-3 months, 3-6 months, 6+ months, or exploring (collected during qualification)"},
        "investmentCapacity": {"type": "string", "description": "Investment capacity: High, Medium, Low, or Not Discussed (collected during qualification)"},
        "qualificationStatus": {"type": "string", "description": "Qualification status: Hot, Warm, or Cold (optional - can be auto-determined)"}
      },
      "required": ["contactName", "contactEmail", "contactPhone", "appointmentDate", "appointmentTime"]
    }
  },
  {
    "type": "function",
    "name": "create_ghl_contact",
    "description": "Create or update a contact in GHL CRM with lead information.",
    "parameters": {
      "type": "object",
      "properties": {
        "name": {"type": "string", "description": "Full name"},
        "email": {"type": "string", "description": "Email address"},
        "phone": {"type": "string", "description": "Phone number"},
        "interestedCity": {"type": "string", "description": "Preferred city/territory"},
        "timeline": {"type": "string", "description": "Timeline: 1-3 months, 3-6 months, 6+ months, or exploring"},
        "investmentCapacity": {"type": "string", "description": "Investment capacity: High, Medium, Low, or Not Discussed"},
        "qualificationStatus": {"type": "string", "description": "Qualification status: Hot, Warm, or Cold"},
        "callSource": {"type": "string", "description": "Call source", "default": "Voice Agent - Inbound Call"}
      },
      "required": ["name", "email", "phone"]
    }
  },
  {
    "type": "function",
    "name": "get_ghl_contact",
    "description": "Retrieve existing contact information from GHL by phone number or email.",
    "parameters": {
      "type": "object",
      "properties": {
        "phone": {"type": "string", "description": "Phone number to search"},
        "email": {"type": "string", "description": "Email to search (optional)"}
      },
      "required": ["phone"]
    }
  }
];

// Confirmation agent tools (includes common tools + confirmation-specific)
const confirmationAgentTools = [
  ...commonTools,
  {
    "type": "function",
    "name": "reschedule_appointment",
    "description": "Reschedule or cancel an existing discovery call appointment. Use appointment_id from dynamic variables if available, or get it using get_appointment_id function.",
    "parameters": {
      "type": "object",
      "properties": {
        "appointmentId": {"type": "string", "description": "GHL appointment ID - use appointment_id from dynamic variables if available"},
        "action": {"type": "string", "enum": ["reschedule", "cancel"], "description": "reschedule or cancel"},
        "newDate": {"type": "string", "description": "New date in ISO format (YYYY-MM-DD) - required for reschedule"},
        "newTime": {"type": "string", "description": "New time in HH:MM format - required for reschedule"},
        "timezone": {"type": "string", "description": "Timezone", "default": "Europe/London"}
      },
      "required": ["appointmentId", "action"]
    }
  },
  {
    "type": "function",
    "name": "update_confirmation_status",
    "description": "Update confirmation status to confirmed, cancelled, or rescheduled. Use this when user confirms, cancels, or reschedules during the call.",
    "parameters": {
      "type": "object",
      "properties": {
        "status": {"type": "string", "enum": ["confirmed", "cancelled", "rescheduled"], "description": "Confirmation status"},
        "phone": {"type": "string", "description": "Contact phone number (optional if contactId provided)"},
        "email": {"type": "string", "description": "Contact email (optional if contactId or phone provided)"},
        "contactId": {"type": "string", "description": "GHL contact ID (optional if phone/email provided)"}
      },
      "required": ["status"]
    }
  },
  {
    "type": "function",
    "name": "get_appointment_id",
    "description": "Get appointment ID for a contact. Use this if appointment_id is not available in dynamic variables.",
    "parameters": {
      "type": "object",
      "properties": {
        "phone": {"type": "string", "description": "Contact phone number (optional if contactId provided)"},
        "email": {"type": "string", "description": "Contact email (optional if contactId or phone provided)"},
        "contactId": {"type": "string", "description": "GHL contact ID (optional if phone/email provided)"},
        "appointmentId": {"type": "string", "description": "Appointment ID from dynamic variables (optional)"}
      },
      "required": []
    }
  }
];

// Use prompts from the updated knowledge base file
const confirmationAgentPrompt = FRANCHISING_ONLY_CONFIRMATION_PROMPT;
const inboundAgentPrompt = FRANCHISING_ONLY_INBOUND_PROMPT;
const outboundAgentPrompt = FRANCHISING_ONLY_OUTBOUND_PROMPT;

async function updateAgent(agentId, agentName, config) {
  if (!agentId) {
    console.log(`⚠️  ${agentName} ID not found in .env - skipping`);
    return null;
  }

  try {
    console.log(`\n🔄 Updating ${agentName} (ID: ${agentId})...`);
    
    // Try PATCH first (most common for updates)
    let response;
    try {
      response = await axios.patch(
        `https://api.retellai.com/v2/agents/${agentId}`,
        config,
        {
          headers: {
            'Authorization': `Bearer ${RETELL_API_KEY}`,
            'Content-Type': 'application/json'
          }
        }
      );
    } catch (patchError) {
      // If PATCH fails, try PUT
      if (patchError.response?.status === 404 || patchError.response?.status === 405) {
        console.log(`   Trying PUT instead of PATCH...`);
        response = await axios.put(
          `https://api.retellai.com/v2/agents/${agentId}`,
          config,
          {
            headers: {
              'Authorization': `Bearer ${RETELL_API_KEY}`,
              'Content-Type': 'application/json'
            }
          }
        );
      } else {
        throw patchError;
      }
    }

    console.log(`✅ ${agentName} updated successfully!`);
    return agentId;
  } catch (error) {
    console.error(`❌ Error updating ${agentName}:`);
    if (error.response) {
      console.error(`   Status: ${error.response.status}`);
      console.error(`   Response: ${JSON.stringify(error.response.data, null, 2)}`);
    } else {
      console.error(`   Error: ${error.message}`);
    }
    return null;
  }
}

async function updateAllAgents() {
  console.log('📡 Webhook URL:', WEBHOOK_BASE_URL);
  console.log('\n==================================================\n');

  const results = {};

  // Update Inbound Agent
  if (INBOUND_AGENT_ID) {
    const inboundConfig = {
      tools: commonTools,
      system_prompt: inboundAgentPrompt,
      webhook_url: `${WEBHOOK_BASE_URL}/webhooks/retell`
    };

    results.inbound = await updateAgent(
      INBOUND_AGENT_ID,
      'Inbound Agent',
      inboundConfig
    );
  } else {
    console.log('⚠️  Inbound Agent ID not found in .env');
  }

  // Update Outbound Agent
  if (OUTBOUND_AGENT_ID) {
    const outboundConfig = {
      tools: commonTools,
      system_prompt: outboundAgentPrompt,
      webhook_url: `${WEBHOOK_BASE_URL}/webhooks/retell`
    };

    results.outbound = await updateAgent(
      OUTBOUND_AGENT_ID,
      'Outbound Agent',
      outboundConfig
    );
  } else {
    console.log('⚠️  Outbound Agent ID not found in .env');
  }

  // Update Confirmation Agent
  if (CONFIRMATION_AGENT_ID) {
    const confirmationConfig = {
      tools: confirmationAgentTools,
      system_prompt: confirmationAgentPrompt,
      webhook_url: `${WEBHOOK_BASE_URL}/webhooks/retell`
    };

    results.confirmation = await updateAgent(
      CONFIRMATION_AGENT_ID,
      'Confirmation Agent',
      confirmationConfig
    );
  } else {
    console.log('⚠️  Confirmation Agent ID not found in .env');
  }

  console.log('\n==================================================\n');
  console.log('📊 Summary:\n');

  if (results.inbound) {
    console.log('✅ Inbound Agent: Updated successfully');
  } else {
    console.log('❌ Inbound Agent: Update failed or ID not found');
  }

  if (results.outbound) {
    console.log('✅ Outbound Agent: Updated successfully');
  } else {
    console.log('❌ Outbound Agent: Update failed or ID not found');
  }

  if (results.confirmation) {
    console.log('✅ Confirmation Agent: Updated successfully');
  } else {
    console.log('❌ Confirmation Agent: Update failed or ID not found');
  }

  console.log('\n✅ Agent update complete!');
  
  // If updates failed, provide manual update instructions
  if (!results.inbound || !results.outbound || !results.confirmation) {
    console.log('\n⚠️  Some agents failed to update via API.');
    console.log('💡 You may need to update them manually in the Retell dashboard:');
    console.log('   1. Go to https://retellai.com → Agents');
    console.log('   2. Select each agent');
    console.log('   3. Go to "System Prompt" section');
    console.log('   4. Copy the prompt from FRANCHISING_ONLY_KNOWLEDGE_BASE.js');
    console.log('   5. Paste and save');
  }
}

updateAllAgents().catch(error => {
  console.error('\n❌ Fatal error:', error);
  process.exit(1);
});

