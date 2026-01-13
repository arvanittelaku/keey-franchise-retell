/**
 * Comprehensive Agent Analysis & Improvement Guide
 * 
 * Since Retell API doesn't expose agent configs, this script provides:
 * 1. Detailed analysis checklist for each agent
 * 2. Current vs improved prompt comparison
 * 3. Ready-to-copy improved prompts
 * 4. Verification checklist
 */

import dotenv from 'dotenv';
import { AGENT_PROMPTS } from '../improved-agent-prompts.js';

dotenv.config();

const AGENT_IDS = {
  inbound: {
    id: process.env.RETELL_AGENT_ID_INBOUND,
    name: 'Inbound Agent',
    role: 'Handle incoming calls, answer questions, book discovery calls',
    improvedPrompt: AGENT_PROMPTS.inbound
  },
  outbound: {
    id: process.env.RETELL_AGENT_ID_OUTBOUND,
    name: 'Outbound Agent',
    role: 'Call leads after form submission, reference the form, book discovery calls',
    improvedPrompt: AGENT_PROMPTS.outbound
  },
  confirmation: {
    id: process.env.RETELL_AGENT_ID_CONFIRMATION,
    name: 'Confirmation Agent',
    role: 'Confirm appointments, handle rescheduling/cancellations',
    improvedPrompt: AGENT_PROMPTS.confirmation
  }
};

const REQUIRED_FUNCTIONS = {
  inbound: [
    'check_calendar_availability',
    'book_discovery_call',
    'create_ghl_contact',
    'get_ghl_contact'
  ],
  outbound: [
    'check_calendar_availability',
    'book_discovery_call',
    'create_ghl_contact',
    'get_ghl_contact'
  ],
  confirmation: [
    'check_calendar_availability',
    'book_discovery_call',
    'create_ghl_contact',
    'get_ghl_contact',
    'reschedule_appointment' // CRITICAL for confirmation agent
  ]
};

function printAnalysis() {
  console.log(`
╔══════════════════════════════════════════════════════════════════════════════╗
║     COMPREHENSIVE RETELL AGENT ANALYSIS & IMPROVEMENT GUIDE                ║
╚══════════════════════════════════════════════════════════════════════════════╝

📋 PURPOSE:
This guide helps you analyze and improve your Retell agents to:
✅ Prevent hallucination (agents making up information)
✅ Ensure agents handle their responsibilities correctly
✅ Add comprehensive knowledge base
✅ Improve conversation flows

⚠️  NOTE: Retell API doesn't expose agent configurations programmatically.
   You'll need to check and update agents manually in the Retell dashboard.

${'='.repeat(80)}
`);

  for (const [key, agentInfo] of Object.entries(AGENT_IDS)) {
    if (!agentInfo.id) {
      console.log(`\n⚠️  ${agentInfo.name} ID is missing from .env - skipping\n`);
      continue;
    }

    console.log(`
${'='.repeat(80)}
📋 ${agentInfo.name.toUpperCase()} - ANALYSIS & IMPROVEMENTS
${'='.repeat(80)}
Agent ID: ${agentInfo.id}
Expected Role: ${agentInfo.role}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔍 STEP 1: MANUAL VERIFICATION CHECKLIST
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Go to: https://retellai.com → Agents → ${agentInfo.name}

CHECK THESE ITEMS:

1. WEBHOOK CONFIGURATION:
   [ ] Webhook URL = ${process.env.WEBHOOK_BASE_URL}/webhooks/retell
   [ ] Webhook is enabled
   [ ] Webhook timeout is set appropriately (120000ms recommended)

2. REQUIRED FUNCTIONS:
${REQUIRED_FUNCTIONS[key].map(func => `   [ ] ${func}`).join('\n')}

3. SYSTEM PROMPT ANALYSIS:
   [ ] Prompt exists (not empty)
   [ ] Prompt length: 500-2000 characters (optimal)
   [ ] Prompt mentions: "${agentInfo.role}"
   [ ] Prompt includes knowledge base about KEEY
   [ ] Prompt has "NEVER invent information" rules
   [ ] Prompt has clear boundaries (what can/cannot say)
   [ ] Prompt has conversation flow instructions

4. HALLUCINATION PREVENTION:
   [ ] Prompt explicitly says "NEVER invent information"
   [ ] Prompt says "NEVER provide specific numbers/financials"
   [ ] Prompt redirects financial questions to discovery call
   [ ] Prompt includes knowledge base as ONLY source of truth

5. RESPONSIBILITIES CHECK:
${getResponsibilitiesChecklist(key)}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 STEP 2: CURRENT PROMPT ANALYSIS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

In Retell dashboard, go to ${agentInfo.name} → System Prompt

CHECK IF CURRENT PROMPT HAS:

❌ MISSING (Needs Improvement):
   □ Comprehensive knowledge base about KEEY franchise
   □ List of all 12 available UK cities
   □ Business model explanation
   □ Clear "WHAT YOU CAN SAY" vs "WHAT YOU CANNOT SAY" lists
   □ Explicit "NEVER invent information" rules
   □ Step-by-step conversation flows
   □ Redirect phrases for financial questions
   □ Qualification questions and lead scoring

✅ PRESENT (Good):
   □ Basic role description
   □ Function usage instructions
   □ Personality guidelines

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔄 STEP 3: IMPROVED PROMPT (READY TO COPY)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Copy the prompt below and paste it into Retell dashboard:

${'─'.repeat(80)}
${agentInfo.improvedPrompt}
${'─'.repeat(80)}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✅ STEP 4: KEY IMPROVEMENTS IN THIS PROMPT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. ✅ COMPREHENSIVE KNOWLEDGE BASE:
   - Complete KEEY franchise information
   - All 12 UK cities listed explicitly
   - Business model details
   - Discovery call process

2. ✅ HALLUCINATION PREVENTION:
   - Explicit "NEVER invent information" rules
   - Clear "WHAT YOU CAN SAY" vs "WHAT YOU CANNOT SAY"
   - Knowledge base is ONLY source of truth
   - Redirect phrases for financial questions

3. ✅ IMPROVED CONVERSATION FLOW:
   - Step-by-step flows for each scenario
   - Clear qualification questions
   - Better handling of edge cases
   - Improved function usage guidance

4. ✅ BETTER RESPONSIBILITY HANDLING:
   - Clear role definition
   - Specific tasks for each agent type
   - Better error handling instructions

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🧪 STEP 5: TESTING CHECKLIST
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

After updating the prompt, test the agent:

[ ] Make a test call to the agent
[ ] Ask: "What cities are available?" (should list all 12 cities)
[ ] Ask: "How much does it cost?" (should redirect to discovery call)
[ ] Ask: "What's the ROI?" (should redirect, NOT make up numbers)
[ ] Try to book a discovery call (should use check_calendar_availability)
[ ] Verify contact is created in GHL
[ ] Check call recording for any hallucination
[ ] Verify agent follows conversation flow

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);
  }

  console.log(`
${'='.repeat(80)}
📊 OVERALL SUMMARY
${'='.repeat(80)}

✅ WHAT WAS IMPROVED:
1. Added comprehensive knowledge base (prevents hallucination)
2. Added explicit "NEVER" rules (prevents making up information)
3. Added clear boundaries (what can/cannot be said)
4. Added step-by-step conversation flows
5. Added redirect phrases for financial questions
6. Added qualification questions and lead scoring

🎯 EXPECTED OUTCOMES:
- Zero hallucination (agents only use knowledge base)
- Consistent information across all calls
- Better qualification (clear questions)
- Higher booking rates (better conversation flow)
- Fewer errors (clear function usage)

💡 NEXT STEPS:
1. Update each agent in Retell dashboard with improved prompts
2. Test each agent with sample calls
3. Monitor call recordings for any issues
4. Review analytics in Retell dashboard
5. Iterate based on real call performance

${'='.repeat(80)}
`);
}

function getResponsibilitiesChecklist(agentType) {
  const checklists = {
    inbound: [
      'Answer questions about KEEY franchise using knowledge base',
      'Provide information about available cities (12 UK cities)',
      'Book 20-minute discovery calls',
      'Qualify leads (Hot/Warm/Cold)',
      'Collect: name, email, phone, interested city, timeline, investment capacity',
      'Create contact in GHL',
      'Redirect financial questions to discovery call',
      'Never invent information or make up numbers'
    ],
    outbound: [
      'Reference form submission in opening',
      'Call leads within 5 minutes of form submission',
      'Engage in conversation about franchise opportunity',
      'Book discovery calls',
      'Collect qualification information',
      'Create urgency naturally (not pushy)',
      'Handle "not a good time" scenarios gracefully',
      'Use contact_name from dynamic variables if available'
    ],
    confirmation: [
      'Confirm appointments 1 hour before scheduled time',
      'Handle rescheduling requests (use reschedule_appointment function)',
      'Process cancellations (use reschedule_appointment with action="cancel")',
      'Update appointment status in GHL',
      'Be understanding and flexible',
      'Offer alternatives when rescheduling',
      'Never make them feel bad for canceling',
      'Send SMS notifications (handled automatically)'
    ]
  };

  return checklists[agentType].map(item => `   [ ] ${item}`).join('\n');
}

// Run the analysis
printAnalysis();

