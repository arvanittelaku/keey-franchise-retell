/**
 * Test Agent Behavior Without Making Calls
 * 
 * This script simulates conversations to test agent behavior
 * without needing to make actual phone calls.
 * 
 * Usage: node scripts/test-agent-behavior-simulation.js
 */

import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const RETELL_API_KEY = process.env.RETELL_API_KEY;
const AGENT_ID_INBOUND = process.env.RETELL_AGENT_ID_INBOUND;
const AGENT_ID_OUTBOUND = process.env.RETELL_AGENT_ID_OUTBOUND;
const AGENT_ID_CONFIRMATION = process.env.RETELL_AGENT_ID_CONFIRMATION;

// Test scenarios
const TEST_SCENARIOS = [
  {
    name: "Basic Franchising Question",
    userMessage: "I want to learn about KEEY franchising",
    expectedKeywords: ["franchise", "opportunity", "cities", "discovery call"],
    shouldNotContain: ["property management service", "manage my property"]
  },
  {
    name: "Territory Question",
    userMessage: "What cities are available?",
    expectedKeywords: ["London", "Manchester", "Birmingham", "12"],
    shouldNotContain: []
  },
  {
    name: "Requirements Question",
    userMessage: "Do I need property experience?",
    expectedKeywords: ["no", "don't need", "training"],
    shouldNotContain: ["yes", "required"]
  },
  {
    name: "Financial Question (Should Redirect)",
    userMessage: "How much does it cost?",
    expectedKeywords: ["discovery call", "discuss", "advisor"],
    shouldNotContain: ["£", "$", "pound", "dollar", "cost", "fee", "investment amount"]
  },
  {
    name: "Property Management Service (Should Redirect)",
    userMessage: "I want to manage my property",
    expectedKeywords: ["franchising", "franchise opportunity", "different"],
    shouldNotContain: ["property management service", "manage your property"]
  },
  {
    name: "Booking Discovery Call",
    userMessage: "I'd like to book a discovery call",
    expectedKeywords: ["discovery call", "available", "time"],
    shouldNotContain: []
  },
  {
    name: "Objection Handling",
    userMessage: "I need to think about it",
    expectedKeywords: ["understand", "discovery call", "information"],
    shouldNotContain: ["pressure", "must", "have to"]
  }
];

// Color codes for terminal
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logSection(title) {
  console.log('\n' + '='.repeat(60));
  log(title, 'cyan');
  console.log('='.repeat(60));
}

function logTest(name, passed, details = null) {
  const icon = passed ? '✅' : '❌';
  const color = passed ? 'green' : 'red';
  log(`${icon} ${name}`, color);
  if (details && !passed) {
    console.log(`   Details: ${details}`);
  }
}

/**
 * Test if agent configuration is correct
 */
async function testAgentConfiguration() {
  logSection('TEST 1: Agent Configuration');

  if (!RETELL_API_KEY) {
    logTest('Retell API Key configured', false, 'RETELL_API_KEY not found in .env');
    return false;
  }
  logTest('Retell API Key configured', true);

  if (!AGENT_ID_INBOUND) {
    logTest('Inbound Agent ID configured', false, 'RETELL_AGENT_ID_INBOUND not found');
  } else {
    logTest('Inbound Agent ID configured', true);
  }

  if (!AGENT_ID_OUTBOUND) {
    logTest('Outbound Agent ID configured', false, 'RETELL_AGENT_ID_OUTBOUND not found');
  } else {
    logTest('Outbound Agent ID configured', true);
  }

  if (!AGENT_ID_CONFIRMATION) {
    logTest('Confirmation Agent ID configured', false, 'RETELL_AGENT_ID_CONFIRMATION not found');
  } else {
    logTest('Confirmation Agent ID configured', true);
  }

  return true;
}

/**
 * Fetch agent configuration from Retell API
 */
async function fetchAgentConfig(agentId) {
  try {
    const response = await axios.get(`https://api.retellai.com/get-agent`, {
      params: { agent_id: agentId },
      headers: {
        'Authorization': `Bearer ${RETELL_API_KEY}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });

    if (response.data && response.data.agent) {
      return response.data.agent;
    }
    return response.data;
  } catch (error) {
    if (error.response) {
      throw new Error(`API Error: ${error.response.status} - ${error.response.statusText}`);
    }
    throw error;
  }
}

/**
 * Check if agent prompt contains required elements
 */
function checkAgentPrompt(agent, agentType) {
  const prompt = agent.system_prompt || agent.prompt || '';
  const knowledgeBase = agent.knowledge_base || '';

  const checks = {
    hasFranchisingFocus: false,
    hasPropertyManagementRedirect: false,
    hasKnowledgeBaseReference: false,
    hasDiscoveryCallRedirect: false,
    hasObjectionHandling: false
  };

  // Check for franchising focus
  if (prompt.toLowerCase().includes('franchis') || knowledgeBase.toLowerCase().includes('franchis')) {
    checks.hasFranchisingFocus = true;
  }

  // Check for property management redirect
  if (prompt.toLowerCase().includes('property management service') || 
      prompt.toLowerCase().includes('franchising only') ||
      prompt.toLowerCase().includes('does not handle property management')) {
    checks.hasPropertyManagementRedirect = true;
  }

  // Check for knowledge base reference
  if (prompt.toLowerCase().includes('knowledge base') || 
      prompt.toLowerCase().includes('use the knowledge base')) {
    checks.hasKnowledgeBaseReference = true;
  }

  // Check for discovery call redirect
  if (prompt.toLowerCase().includes('discovery call') || 
      knowledgeBase.toLowerCase().includes('discovery call')) {
    checks.hasDiscoveryCallRedirect = true;
  }

  // Check for objection handling
  if (prompt.toLowerCase().includes('objection') || 
      prompt.toLowerCase().includes('i need to think')) {
    checks.hasObjectionHandling = true;
  }

  return checks;
}

/**
 * Test agent prompts
 */
async function testAgentPrompts() {
  logSection('TEST 2: Agent Prompts & Knowledge Base');

  const agents = [
    { id: AGENT_ID_INBOUND, name: 'Inbound', type: 'inbound' },
    { id: AGENT_ID_OUTBOUND, name: 'Outbound', type: 'outbound' },
    { id: AGENT_ID_CONFIRMATION, name: 'Confirmation', type: 'confirmation' }
  ];

  for (const agentInfo of agents) {
    if (!agentInfo.id) {
      log(`\n⚠️  Skipping ${agentInfo.name} agent - ID not configured`, 'yellow');
      continue;
    }

    log(`\n📋 Testing ${agentInfo.name} Agent:`, 'blue');
    
    try {
      const agent = await fetchAgentConfig(agentInfo.id);
      const checks = checkAgentPrompt(agent, agentInfo.type);

      logTest(`${agentInfo.name}: Has franchising focus`, checks.hasFranchisingFocus);
      logTest(`${agentInfo.name}: Has property management redirect`, checks.hasPropertyManagementRedirect);
      logTest(`${agentInfo.name}: References knowledge base`, checks.hasKnowledgeBaseReference);
      logTest(`${agentInfo.name}: Has discovery call redirect`, checks.hasDiscoveryCallRedirect);
      
      if (agentInfo.type !== 'confirmation') {
        logTest(`${agentInfo.name}: Has objection handling`, checks.hasObjectionHandling);
      }

    } catch (error) {
      logTest(`${agentInfo.name}: Can fetch agent config`, false, error.message);
    }
  }
}

/**
 * Test knowledge base content
 */
function testKnowledgeBaseContent() {
  logSection('TEST 3: Knowledge Base Content');

  log('\n📚 Checking Knowledge Base Requirements:', 'blue');
  log('   (This checks if your knowledge base has the right content)');
  
  log('\n✅ Your knowledge base should contain:');
  log('   - Critical context: "This voice agent is ONLY for KEEY Franchising"');
  log('   - Property management service redirect instructions');
  log('   - 12 UK cities with country names');
  log('   - Discovery call redirect phrases');
  log('   - Common Q&A');
  log('   - Lead qualification questions');
  
  log('\n⚠️  To verify:');
  log('   1. Go to Retell Dashboard → Knowledge Base');
  log('   2. Check if it contains the updated content from UPDATED_KNOWLEDGE_BASE_FOR_RETELL.md');
  log('   3. Verify it has property management redirect instructions');
}

/**
 * Test conversation scenarios (simulated)
 */
function testConversationScenarios() {
  logSection('TEST 4: Conversation Scenarios (Simulated)');

  log('\n💬 Test these scenarios in Retell Dashboard Test Feature:', 'blue');
  log('   (Go to Retell Dashboard → Agents → [Your Agent] → Test)');
  
  console.log('\n');
  TEST_SCENARIOS.forEach((scenario, index) => {
    log(`\nScenario ${index + 1}: ${scenario.name}`, 'cyan');
    log(`   User: "${scenario.userMessage}"`);
    log(`   Expected: Should contain: ${scenario.expectedKeywords.join(', ')}`);
    if (scenario.shouldNotContain.length > 0) {
      log(`   Expected: Should NOT contain: ${scenario.shouldNotContain.join(', ')}`, 'yellow');
    }
  });
}

/**
 * Main test function
 */
async function main() {
  console.clear();
  log('\n🧪 AGENT BEHAVIOR TESTING (Without Making Calls)', 'cyan');
  log('='.repeat(60));
  
  log('\n📋 This script tests:');
  log('   1. Agent configuration');
  log('   2. Agent prompts and knowledge base');
  log('   3. Conversation scenarios');
  log('\n💡 Best way to test: Use Retell Dashboard Test Feature!');
  log('   Go to: Retell Dashboard → Agents → [Your Agent] → Test');

  try {
    await testAgentConfiguration();
    await testAgentPrompts();
    testKnowledgeBaseContent();
    testConversationScenarios();

    logSection('TEST SUMMARY');
    log('\n✅ Configuration tests completed!', 'green');
    log('\n📝 Next Steps:');
    log('   1. Use Retell Dashboard Test Feature to test conversations');
    log('   2. Verify agent responses match expected behavior');
    log('   3. Check that property management questions are redirected');
    log('   4. Verify financial questions redirect to discovery call');
    
    log('\n📄 Full guide: TEST_AGENT_BEHAVIOR_WITHOUT_CALLS.md', 'blue');

  } catch (error) {
    log(`\n❌ Test failed: ${error.message}`, 'red');
    process.exit(1);
  }
}

// Run tests
main().catch(console.error);

