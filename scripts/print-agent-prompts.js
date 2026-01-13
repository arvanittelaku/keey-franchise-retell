import { 
  FRANCHISING_ONLY_INBOUND_PROMPT,
  FRANCHISING_ONLY_OUTBOUND_PROMPT,
  FRANCHISING_ONLY_CONFIRMATION_PROMPT
} from '../FRANCHISING_ONLY_KNOWLEDGE_BASE.js';

console.log('\n' + '='.repeat(80));
console.log('📋 KEEY FRANCHISING - AGENT PROMPTS FOR MANUAL UPDATE');
console.log('='.repeat(80));
console.log('\n⚠️  Retell API does not support programmatic agent updates.');
console.log('💡 Copy each prompt below and paste it into the Retell dashboard:\n');
console.log('   1. Go to https://retellai.com → Agents');
console.log('   2. Select the agent');
console.log('   3. Go to "System Prompt" section');
console.log('   4. Paste the prompt below');
console.log('   5. Save\n');

console.log('\n' + '='.repeat(80));
console.log('1️⃣  INBOUND AGENT PROMPT');
console.log('='.repeat(80));
console.log('\nAgent ID: ' + (process.env.RETELL_AGENT_ID_INBOUND || 'Not set in .env'));
console.log('\n--- COPY FROM HERE ---\n');
console.log(FRANCHISING_ONLY_INBOUND_PROMPT);
console.log('\n--- COPY TO HERE ---\n');

console.log('\n' + '='.repeat(80));
console.log('2️⃣  OUTBOUND AGENT PROMPT');
console.log('='.repeat(80));
console.log('\nAgent ID: ' + (process.env.RETELL_AGENT_ID_OUTBOUND || 'Not set in .env'));
console.log('\n--- COPY FROM HERE ---\n');
console.log(FRANCHISING_ONLY_OUTBOUND_PROMPT);
console.log('\n--- COPY TO HERE ---\n');

console.log('\n' + '='.repeat(80));
console.log('3️⃣  CONFIRMATION AGENT PROMPT');
console.log('='.repeat(80));
console.log('\nAgent ID: ' + (process.env.RETELL_AGENT_ID_CONFIRMATION || 'Not set in .env'));
console.log('\n--- COPY FROM HERE ---\n');
console.log(FRANCHISING_ONLY_CONFIRMATION_PROMPT);
console.log('\n--- COPY TO HERE ---\n');

console.log('\n' + '='.repeat(80));
console.log('✅ All prompts printed above!');
console.log('='.repeat(80));
console.log('\n📝 Next Steps:');
console.log('   1. Copy each prompt above');
console.log('   2. Go to Retell dashboard → Agents');
console.log('   3. Update each agent\'s System Prompt');
console.log('   4. Save changes\n');

