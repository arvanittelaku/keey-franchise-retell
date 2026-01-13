/**
 * Print Enhanced Agent Prompts for Manual Copy-Paste
 * 
 * Retell API doesn't support programmatic agent updates,
 * so we need to manually copy-paste these prompts into the Retell dashboard.
 * 
 * Usage: node scripts/print-enhanced-prompts.js
 */

import {
  FRANCHISING_ONLY_INBOUND_PROMPT,
  FRANCHISING_ONLY_OUTBOUND_PROMPT,
  FRANCHISING_ONLY_CONFIRMATION_PROMPT
} from '../FRANCHISING_ONLY_KNOWLEDGE_BASE.js';

console.log('\n' + '='.repeat(80));
console.log('📋 ENHANCED AGENT PROMPTS - READY FOR COPY-PASTE');
console.log('='.repeat(80));
console.log('\n⚠️  Retell API doesn\'t support programmatic updates.');
console.log('   You need to manually copy-paste these prompts into the Retell dashboard.\n');

// ============================================================================
// INBOUND AGENT PROMPT
// ============================================================================

console.log('\n' + '='.repeat(80));
console.log('1️⃣  INBOUND AGENT PROMPT');
console.log('='.repeat(80));
console.log('\n📋 Copy this entire prompt and paste it into the Inbound Agent\'s "System Prompt" section:\n');
console.log('-'.repeat(80));
console.log(FRANCHISING_ONLY_INBOUND_PROMPT);
console.log('-'.repeat(80));

// ============================================================================
// OUTBOUND AGENT PROMPT
// ============================================================================

console.log('\n\n' + '='.repeat(80));
console.log('2️⃣  OUTBOUND AGENT PROMPT');
console.log('='.repeat(80));
console.log('\n📋 Copy this entire prompt and paste it into the Outbound Agent\'s "System Prompt" section:\n');
console.log('-'.repeat(80));
console.log(FRANCHISING_ONLY_OUTBOUND_PROMPT);
console.log('-'.repeat(80));

// ============================================================================
// CONFIRMATION AGENT PROMPT
// ============================================================================

console.log('\n\n' + '='.repeat(80));
console.log('3️⃣  CONFIRMATION AGENT PROMPT');
console.log('='.repeat(80));
console.log('\n📋 Copy this entire prompt and paste it into the Confirmation Agent\'s "System Prompt" section:\n');
console.log('-'.repeat(80));
console.log(FRANCHISING_ONLY_CONFIRMATION_PROMPT);
console.log('-'.repeat(80));

// ============================================================================
// INSTRUCTIONS
// ============================================================================

console.log('\n\n' + '='.repeat(80));
console.log('📝 HOW TO UPDATE AGENTS IN RETELL DASHBOARD');
console.log('='.repeat(80));
console.log(`
1. Go to https://retellai.com → Agents

2. For EACH agent (Inbound, Outbound, Confirmation):
   a. Click on the agent
   b. Go to "System Prompt" or "Prompt" section
   c. Select ALL existing text and delete it
   d. Copy the corresponding prompt from above
   e. Paste it into the prompt field
   f. Click "Save" or "Update"

3. Verify the prompts are saved correctly

4. Test each agent to verify behavior improvements

⚠️  IMPORTANT: Make sure to update ALL THREE agents with their respective prompts above.
`);

console.log('='.repeat(80));
console.log('✅ Enhanced prompts ready for copy-paste!');
console.log('='.repeat(80) + '\n');


