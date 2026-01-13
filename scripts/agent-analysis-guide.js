import dotenv from 'dotenv';

dotenv.config();

const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL;
const EXPECTED_WEBHOOK_URL = `${WEBHOOK_BASE_URL}/webhooks/retell`;

const AGENT_ANALYSIS = {
  inbound: {
    id: process.env.RETELL_AGENT_ID_INBOUND,
    name: 'Inbound Agent',
    role: 'Handle incoming calls from potential franchisees',
    responsibilities: [
      'Answer questions about the franchise opportunity',
      'Provide information about available cities',
      'Book 20-minute discovery calls',
      'Qualify leads and collect information',
      'Be helpful, friendly, and consultative'
    ],
    requiredFunctions: [
      { name: 'check_calendar_availability', purpose: 'Check available time slots' },
      { name: 'book_discovery_call', purpose: 'Book appointments' },
      { name: 'create_ghl_contact', purpose: 'Save lead information' },
      { name: 'get_ghl_contact', purpose: 'Check if caller is returning lead' }
    ],
    optionalFunctions: [
      { name: 'reschedule_appointment', purpose: 'Handle rescheduling requests' }
    ],
    expectedFirstSentence: 'Should greet caller and offer help',
    expectedPromptKeywords: ['incoming', 'answer', 'questions', 'book', 'discovery', 'franchise', 'helpful']
  },
  outbound: {
    id: process.env.RETELL_AGENT_ID_OUTBOUND,
    name: 'Outbound Agent',
    role: 'Call leads who just filled out the form',
    responsibilities: [
      'Reference that they just filled out the form',
      'Engage them in conversation about the franchise',
      'Book discovery calls',
      'Collect qualification information',
      'Create urgency while being respectful'
    ],
    requiredFunctions: [
      { name: 'check_calendar_availability', purpose: 'Check available time slots' },
      { name: 'book_discovery_call', purpose: 'Book appointments' },
      { name: 'create_ghl_contact', purpose: 'Save lead information' },
      { name: 'get_ghl_contact', purpose: 'Retrieve existing contact info' }
    ],
    optionalFunctions: [
      { name: 'reschedule_appointment', purpose: 'Handle rescheduling requests' }
    ],
    expectedFirstSentence: 'Should reference form submission and ask if it\'s a good time',
    expectedPromptKeywords: ['form', 'submission', 'filled out', 'call', 'leads', 'book', 'discovery']
  },
  confirmation: {
    id: process.env.RETELL_AGENT_ID_CONFIRMATION,
    name: 'Confirmation Agent',
    role: 'Confirm appointments 1 hour before scheduled time',
    responsibilities: [
      'Confirm they can attend their scheduled discovery call',
      'Handle rescheduling requests',
      'Process cancellations',
      'Update appointment status in GHL',
      'Be understanding and flexible'
    ],
    requiredFunctions: [
      { name: 'check_calendar_availability', purpose: 'Check alternative time slots for rescheduling' },
      { name: 'book_discovery_call', purpose: 'Book new appointment if rescheduling' },
      { name: 'create_ghl_contact', purpose: 'Update contact information' },
      { name: 'get_ghl_contact', purpose: 'Retrieve contact details' },
      { name: 'reschedule_appointment', purpose: 'Reschedule or cancel appointments (CRITICAL)' }
    ],
    optionalFunctions: [],
    expectedFirstSentence: 'Should mention confirming the appointment scheduled for today',
    expectedPromptKeywords: ['confirm', 'appointment', 'scheduled', 'reschedule', 'cancel', 'discovery call']
  }
};

function generateAnalysisReport() {
  console.log('🔍 Agent Configuration & Performance Analysis Guide');
  console.log('='.repeat(70));
  console.log(`\n📡 Expected Webhook URL: ${EXPECTED_WEBHOOK_URL}\n`);

  console.log('⚠️  Note: Retell API does not expose agent configurations programmatically.');
  console.log('   Use this guide to manually analyze your agents in the Retell dashboard.\n');

  for (const [key, agent] of Object.entries(AGENT_ANALYSIS)) {
    console.log('\n' + '='.repeat(70));
    console.log(`📋 ${agent.name.toUpperCase()} Analysis`);
    console.log('='.repeat(70));
    console.log(`\nAgent ID: ${agent.id}`);
    console.log(`Expected Role: ${agent.role}\n`);

    console.log('✅ RESPONSIBILITIES CHECKLIST:');
    agent.responsibilities.forEach((resp, idx) => {
      console.log(`   [ ] ${idx + 1}. ${resp}`);
    });

    console.log('\n🔧 REQUIRED FUNCTIONS:');
    agent.requiredFunctions.forEach((func, idx) => {
      console.log(`   [ ] ${func.name}`);
      console.log(`       Purpose: ${func.purpose}`);
    });

    if (agent.optionalFunctions.length > 0) {
      console.log('\n📦 OPTIONAL FUNCTIONS:');
      agent.optionalFunctions.forEach((func, idx) => {
        console.log(`   [ ] ${func.name}`);
        console.log(`       Purpose: ${func.purpose}`);
      });
    }

    console.log('\n🔍 CONFIGURATION CHECKLIST (In Retell Dashboard):');
    console.log(`   [ ] Webhook URL = ${EXPECTED_WEBHOOK_URL}`);
    console.log(`   [ ] All required functions are configured`);
    console.log(`   [ ] Each function's endpoint = ${EXPECTED_WEBHOOK_URL}`);
    console.log(`   [ ] System prompt mentions: ${agent.expectedPromptKeywords.join(', ')}`);
    console.log(`   [ ] First sentence: ${agent.expectedFirstSentence}`);
    console.log(`   [ ] Voice and language are set appropriately`);

    console.log('\n💡 PROMPT ANALYSIS QUESTIONS:');
    console.log('   When reviewing the system prompt in Retell dashboard, ask:');
    console.log(`   1. Does it clearly define the agent's role as: "${agent.role}"?`);
    console.log(`   2. Does it mention all key responsibilities?`);
    console.log(`   3. Is it 200-1500 characters (not too short, not too long)?`);
    console.log(`   4. Does it provide clear instructions on when to use each function?`);
    console.log(`   5. Does it define the agent's personality (friendly, professional, etc.)?`);

    console.log('\n📊 PERFORMANCE METRICS TO CHECK (In Retell Dashboard → Analytics):');
    console.log('   [ ] Call success rate (answered calls / total calls)');
    console.log('   [ ] Average call duration');
    console.log('   [ ] Function call success rate');
    console.log('   [ ] Most common call outcomes');
    console.log('   [ ] Error rates');

    console.log('\n⚠️  COMMON ISSUES TO WATCH FOR:');
    if (key === 'inbound') {
      console.log('   - Agent not booking enough discovery calls');
      console.log('   - Agent providing too much/too little information');
      console.log('   - Agent not qualifying leads properly');
    } else if (key === 'outbound') {
      console.log('   - Low answer rate (calls not being answered)');
      console.log('   - Agent not referencing form submission');
      console.log('   - Agent not creating urgency');
    } else if (key === 'confirmation') {
      console.log('   - Agent not handling rescheduling properly');
      console.log('   - Agent not updating GHL status correctly');
      console.log('   - Agent being too pushy when confirming');
    }
  }

  console.log('\n\n' + '='.repeat(70));
  console.log('📊 HOW TO ANALYZE PERFORMANCE IN RETELL DASHBOARD');
  console.log('='.repeat(70));
  console.log('\n1. Go to: https://retellai.com → Agents');
  console.log('2. Click on each agent');
  console.log('3. Check "Analytics" tab for:');
  console.log('   - Call volume and success rates');
  console.log('   - Average call duration');
  console.log('   - Function call success rates');
  console.log('   - Error logs');
  console.log('\n4. Check "Calls" tab to review:');
  console.log('   - Individual call recordings');
  console.log('   - Call transcripts');
  console.log('   - Function calls made during each call');
  console.log('   - Call outcomes');

  console.log('\n\n' + '='.repeat(70));
  console.log('💡 IMPROVEMENT RECOMMENDATIONS');
  console.log('='.repeat(70));
  console.log('\n1. Review call recordings regularly');
  console.log('2. Identify patterns in failed calls');
  console.log('3. Update system prompts based on real conversations');
  console.log('4. Test function calls manually to ensure they work');
  console.log('5. Monitor error rates and fix issues');
  console.log('6. A/B test different prompts to improve performance');
  console.log('7. Check GHL custom fields are being updated correctly');
  console.log('8. Verify SMS notifications are being sent');

  console.log('\n\n' + '='.repeat(70));
  console.log('✅ NEXT STEPS');
  console.log('='.repeat(70));
  console.log('\n1. Go to Retell dashboard and review each agent');
  console.log('2. Use the checklists above to verify configuration');
  console.log('3. Check analytics for performance metrics');
  console.log('4. Review recent call recordings');
  console.log('5. Make improvements based on findings');
  console.log('\n');
}

generateAnalysisReport();

