import dotenv from 'dotenv';
import readline from 'readline';

dotenv.config();

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const AGENTS = {
  inbound: {
    id: process.env.RETELL_AGENT_ID_INBOUND,
    name: 'Inbound Agent',
    requiredFunctions: ['check_calendar_availability', 'book_discovery_call', 'create_ghl_contact', 'get_ghl_contact'],
    optionalFunctions: ['reschedule_appointment']
  },
  outbound: {
    id: process.env.RETELL_AGENT_ID_OUTBOUND,
    name: 'Outbound Agent',
    requiredFunctions: ['check_calendar_availability', 'book_discovery_call', 'create_ghl_contact', 'get_ghl_contact'],
    optionalFunctions: ['reschedule_appointment']
  },
  confirmation: {
    id: process.env.RETELL_AGENT_ID_CONFIRMATION,
    name: 'Confirmation Agent',
    requiredFunctions: ['check_calendar_availability', 'book_discovery_call', 'create_ghl_contact', 'get_ghl_contact', 'reschedule_appointment'],
    optionalFunctions: []
  }
};

const EXPECTED_WEBHOOK_URL = `${process.env.WEBHOOK_BASE_URL}/webhooks/retell`;

function question(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

async function documentAgent(agentKey, agent) {
  console.log(`\n${'='.repeat(70)}`);
  console.log(`📋 Documenting: ${agent.name.toUpperCase()}`);
  console.log(`   Agent ID: ${agent.id}`);
  console.log('='.repeat(70));

  const config = {
    agentId: agent.id,
    agentName: agent.name,
    webhookUrl: '',
    functions: [],
    systemPromptLength: 0,
    firstSentence: '',
    voice: '',
    language: '',
    issues: [],
    notes: ''
  };

  // Webhook URL
  const webhookUrl = await question(`\n1. Webhook URL (expected: ${EXPECTED_WEBHOOK_URL}): `);
  config.webhookUrl = webhookUrl.trim();
  if (config.webhookUrl !== EXPECTED_WEBHOOK_URL) {
    config.issues.push(`Webhook URL mismatch: ${config.webhookUrl}`);
  }

  // Functions
  console.log(`\n2. Functions configured (required: ${agent.requiredFunctions.join(', ')}):`);
  for (const func of agent.requiredFunctions) {
    const hasFunc = await question(`   - ${func} (y/n): `);
    if (hasFunc.toLowerCase() === 'y') {
      config.functions.push(func);
    } else {
      config.issues.push(`Missing required function: ${func}`);
    }
  }

  for (const func of agent.optionalFunctions) {
    const hasFunc = await question(`   - ${func} (optional, y/n): `);
    if (hasFunc.toLowerCase() === 'y') {
      config.functions.push(func);
    }
  }

  // System Prompt
  const promptLength = await question(`\n3. System prompt length (characters, recommended: 200-1500): `);
  config.systemPromptLength = parseInt(promptLength) || 0;
  if (config.systemPromptLength < 200) {
    config.issues.push('System prompt might be too short');
  } else if (config.systemPromptLength > 2000) {
    config.issues.push('System prompt might be too long');
  }

  // First Sentence
  const firstSentence = await question(`\n4. First sentence (or press Enter to skip): `);
  config.firstSentence = firstSentence.trim();

  // Voice & Language
  const voice = await question(`\n5. Voice setting: `);
  config.voice = voice.trim();
  
  const language = await question(`6. Language setting: `);
  config.language = language.trim();

  // Notes
  const notes = await question(`\n7. Any issues or notes: `);
  config.notes = notes.trim();

  return config;
}

async function main() {
  console.log('📝 Agent Configuration Documentation Tool');
  console.log('='.repeat(70));
  console.log('\nThis tool helps you document your agent configurations');
  console.log('from the Retell dashboard so we can analyze them.\n');

  const configurations = {};

  for (const [key, agent] of Object.entries(AGENTS)) {
    configurations[key] = await documentAgent(key, agent);
  }

  // Analysis
  console.log('\n\n' + '='.repeat(70));
  console.log('📊 ANALYSIS RESULTS');
  console.log('='.repeat(70));

  let totalIssues = 0;
  let totalWarnings = 0;

  for (const [key, config] of Object.entries(configurations)) {
    console.log(`\n${config.agentName}:`);
    
    // Check webhook
    if (config.webhookUrl === EXPECTED_WEBHOOK_URL) {
      console.log('  ✅ Webhook URL: Correct');
    } else {
      console.log(`  ❌ Webhook URL: ${config.webhookUrl}`);
      totalIssues++;
    }

    // Check functions
    const missingRequired = AGENTS[key].requiredFunctions.filter(f => !config.functions.includes(f));
    if (missingRequired.length === 0) {
      console.log(`  ✅ Functions: All required functions present (${config.functions.length} total)`);
    } else {
      console.log(`  ❌ Functions: Missing ${missingRequired.join(', ')}`);
      totalIssues += missingRequired.length;
    }

    // Check prompt
    if (config.systemPromptLength >= 200 && config.systemPromptLength <= 2000) {
      console.log(`  ✅ System Prompt: Good length (${config.systemPromptLength} chars)`);
    } else {
      console.log(`  ⚠️  System Prompt: ${config.systemPromptLength} chars (recommended: 200-2000)`);
      totalWarnings++;
    }

    // Check first sentence
    if (config.firstSentence.length > 0) {
      console.log(`  ✅ First Sentence: Configured`);
    } else {
      console.log(`  ⚠️  First Sentence: Not documented`);
      totalWarnings++;
    }

    // Check voice/language
    if (config.voice && config.language) {
      console.log(`  ✅ Voice/Language: ${config.voice} / ${config.language}`);
    } else {
      console.log(`  ⚠️  Voice/Language: Not fully documented`);
      totalWarnings++;
    }

    // Issues
    if (config.issues.length > 0) {
      console.log(`  ❌ Issues: ${config.issues.length}`);
      config.issues.forEach(issue => console.log(`     - ${issue}`));
      totalIssues += config.issues.length;
    }

    if (config.notes) {
      console.log(`  📝 Notes: ${config.notes}`);
    }
  }

  // Summary
  console.log('\n\n' + '='.repeat(70));
  console.log('📈 SUMMARY');
  console.log('='.repeat(70));
  console.log(`Total Issues: ${totalIssues}`);
  console.log(`Total Warnings: ${totalWarnings}`);

  if (totalIssues === 0 && totalWarnings === 0) {
    console.log('\n🎉 All agents are properly configured!');
  } else if (totalIssues === 0) {
    console.log('\n⚠️  Some minor improvements recommended');
  } else {
    console.log('\n❌ Some critical issues need to be fixed');
  }

  // Save to file
  const fs = await import('fs');
  const output = {
    documentedAt: new Date().toISOString(),
    configurations,
    summary: {
      totalIssues,
      totalWarnings
    }
  };

  fs.writeFileSync('agent-config-documentation.json', JSON.stringify(output, null, 2));
  console.log('\n💾 Configuration saved to: agent-config-documentation.json');

  rl.close();
}

main().catch(error => {
  console.error('❌ Error:', error);
  rl.close();
  process.exit(1);
});

