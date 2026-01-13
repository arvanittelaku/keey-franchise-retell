import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const RETELL_API_KEY = process.env.RETELL_API_KEY;
const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL;
const EXPECTED_WEBHOOK_URL = `${WEBHOOK_BASE_URL}/webhooks/retell`;

const AGENT_IDS = {
  inbound: process.env.RETELL_AGENT_ID_INBOUND,
  outbound: process.env.RETELL_AGENT_ID_OUTBOUND,
  confirmation: process.env.RETELL_AGENT_ID_CONFIRMATION
};

const REQUIRED_FUNCTIONS = [
  'check_calendar_availability',
  'book_discovery_call',
  'create_ghl_contact',
  'get_ghl_contact',
  'reschedule_appointment' // Required for confirmation, optional for others
];

async function fetchAgent(agentId) {
  // Try different endpoint formats
  const endpoints = [
    `https://api.retellai.com/v2/agents/${agentId}`,
    `https://api.retellai.com/agents/${agentId}`,
    `https://api.retellai.com/v1/agents/${agentId}`
  ];

  for (const endpoint of endpoints) {
    try {
      const response = await axios.get(endpoint, {
        headers: {
          'Authorization': `Bearer ${RETELL_API_KEY}`,
          'Content-Type': 'application/json'
        }
      });
      console.log(`✅ Successfully fetched agent from: ${endpoint}`);
      return response.data;
    } catch (error) {
      if (error.response && error.response.status === 404) {
        // Try next endpoint
        continue;
      } else if (error.response) {
        // If it's not 404, log the error but try next endpoint
        console.log(`⚠️  ${endpoint} returned ${error.response.status}`);
        continue;
      }
    }
  }

  // If all endpoints failed, try listing all agents
  try {
    console.log('🔍 Trying to list all agents...');
    const listResponse = await axios.get('https://api.retellai.com/v2/agents', {
      headers: {
        'Authorization': `Bearer ${RETELL_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });
    
    if (listResponse.data && Array.isArray(listResponse.data)) {
      const agent = listResponse.data.find(a => a.agent_id === agentId || a.id === agentId);
      if (agent) {
        console.log(`✅ Found agent in list`);
        return agent;
      }
    }
  } catch (listError) {
    console.log('⚠️  Could not list agents');
  }

  console.error(`❌ Could not fetch agent ${agentId} from any endpoint`);
  return null;
}

function verifyAgent(agent, agentType) {
  const issues = [];
  const warnings = [];
  const successes = [];

  console.log(`\n${'='.repeat(60)}`);
  console.log(`📋 ${agentType.toUpperCase()} AGENT (${agent.agent_id || 'N/A'})`);
  console.log('='.repeat(60));

  // Check webhook URL
  if (agent.webhook_url) {
    if (agent.webhook_url === EXPECTED_WEBHOOK_URL) {
      successes.push(`✅ Webhook URL is correct: ${agent.webhook_url}`);
    } else {
      issues.push(`❌ Webhook URL mismatch!`);
      issues.push(`   Expected: ${EXPECTED_WEBHOOK_URL}`);
      issues.push(`   Found:    ${agent.webhook_url}`);
    }
  } else {
    issues.push('❌ Webhook URL is missing!');
  }

  // Check tools/functions
  if (agent.tools && Array.isArray(agent.tools)) {
    const functionNames = agent.tools
      .filter(tool => tool.type === 'function')
      .map(tool => tool.name || tool.function_name);

    console.log(`\n📦 Functions configured (${functionNames.length}):`);
    functionNames.forEach(name => {
      console.log(`   - ${name}`);
    });

    // Check for required functions
    REQUIRED_FUNCTIONS.forEach(requiredFunc => {
      if (functionNames.includes(requiredFunc)) {
        successes.push(`✅ Function "${requiredFunc}" is configured`);
      } else {
        if (requiredFunc === 'reschedule_appointment' && agentType !== 'confirmation') {
          warnings.push(`⚠️  Function "${requiredFunc}" is optional for ${agentType} agent`);
        } else {
          issues.push(`❌ Function "${requiredFunc}" is missing!`);
        }
      }
    });

    // Check function endpoints
    agent.tools.forEach(tool => {
      if (tool.type === 'function') {
        const funcName = tool.name || tool.function_name;
        if (tool.webhook_url) {
          if (tool.webhook_url === EXPECTED_WEBHOOK_URL) {
            successes.push(`✅ Function "${funcName}" endpoint is correct`);
          } else {
            issues.push(`❌ Function "${funcName}" endpoint mismatch: ${tool.webhook_url}`);
          }
        } else {
          warnings.push(`⚠️  Function "${funcName}" has no webhook_url (may use agent's default)`);
        }
      }
    });
  } else {
    issues.push('❌ No tools/functions configured!');
  }

  // Check system prompt
  if (agent.system_prompt || agent.prompt) {
    const prompt = agent.system_prompt || agent.prompt;
    if (prompt.length > 50) {
      successes.push(`✅ System prompt is configured (${prompt.length} characters)`);
      console.log(`\n📝 System Prompt Preview:`);
      console.log(`   ${prompt.substring(0, 150)}...`);
    } else {
      warnings.push(`⚠️  System prompt seems too short (${prompt.length} characters)`);
    }
  } else {
    warnings.push('⚠️  System prompt not found');
  }

  // Check first sentence
  if (agent.first_sentence || agent.first_message) {
    successes.push(`✅ First sentence is configured`);
    console.log(`\n💬 First Sentence: "${agent.first_sentence || agent.first_message}"`);
  } else {
    warnings.push('⚠️  First sentence not configured');
  }

  // Check voice settings
  if (agent.voice) {
    successes.push(`✅ Voice is set: ${agent.voice}`);
  } else {
    warnings.push('⚠️  Voice not configured');
  }

  // Check language
  if (agent.language) {
    successes.push(`✅ Language is set: ${agent.language}`);
  } else {
    warnings.push('⚠️  Language not configured');
  }

  // Print results
  console.log(`\n✅ Successes (${successes.length}):`);
  successes.forEach(msg => console.log(`   ${msg}`));

  if (warnings.length > 0) {
    console.log(`\n⚠️  Warnings (${warnings.length}):`);
    warnings.forEach(msg => console.log(`   ${msg}`));
  }

  if (issues.length > 0) {
    console.log(`\n❌ Issues (${issues.length}):`);
    issues.forEach(msg => console.log(`   ${msg}`));
  }

  return {
    agentType,
    agentId: agent.agent_id,
    hasIssues: issues.length > 0,
    issueCount: issues.length,
    warningCount: warnings.length,
    successCount: successes.length
  };
}

async function verifyAllAgents() {
  console.log('🔍 Retell Agent Verification Script');
  console.log('='.repeat(60));
  console.log(`\n📡 Expected Webhook URL: ${EXPECTED_WEBHOOK_URL}`);
  console.log(`🔑 API Key: ${RETELL_API_KEY ? '✅ Set' : '❌ Missing'}\n`);

  if (!RETELL_API_KEY) {
    console.error('❌ RETELL_API_KEY is not set in .env file');
    process.exit(1);
  }

  if (!WEBHOOK_BASE_URL) {
    console.error('❌ WEBHOOK_BASE_URL is not set in .env file');
    process.exit(1);
  }

  const results = [];

  for (const [agentType, agentId] of Object.entries(AGENT_IDS)) {
    if (!agentId) {
      console.log(`\n⚠️  ${agentType.toUpperCase()} agent ID is missing from .env`);
      continue;
    }

    console.log(`\n🔍 Fetching ${agentType} agent (${agentId})...`);
    const agent = await fetchAgent(agentId);

    if (!agent) {
      console.log(`❌ Failed to fetch ${agentType} agent`);
      results.push({
        agentType,
        agentId,
        hasIssues: true,
        issueCount: 1,
        warningCount: 0,
        successCount: 0
      });
      continue;
    }

    const result = verifyAgent(agent, agentType);
    results.push(result);
  }

  // Summary
  console.log(`\n\n${'='.repeat(60)}`);
  console.log('📊 SUMMARY');
  console.log('='.repeat(60));

  const totalIssues = results.reduce((sum, r) => sum + r.issueCount, 0);
  const totalWarnings = results.reduce((sum, r) => sum + r.warningCount, 0);
  const totalSuccesses = results.reduce((sum, r) => sum + r.successCount, 0);

  results.forEach(result => {
    const status = result.hasIssues ? '❌' : '✅';
    console.log(`${status} ${result.agentType.toUpperCase()}: ${result.successCount} ✅, ${result.warningCount} ⚠️, ${result.issueCount} ❌`);
  });

  console.log(`\n📈 Overall: ${totalSuccesses} ✅, ${totalWarnings} ⚠️, ${totalIssues} ❌`);

  if (totalIssues === 0) {
    console.log('\n🎉 All agents are properly configured!');
  } else {
    console.log('\n⚠️  Some issues need to be fixed. Please review the details above.');
    process.exit(1);
  }
}

verifyAllAgents().catch(error => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

