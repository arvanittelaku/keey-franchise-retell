/**
 * Analyze and Update Retell Agents
 * 
 * This script:
 * 1. Fetches current configuration of all three agents
 * 2. Analyzes them for improvements
 * 3. Updates them with improved prompts (knowledge base + hallucination prevention)
 * 4. Verifies the updates
 */

import dotenv from 'dotenv';
import axios from 'axios';
import { AGENT_PROMPTS } from '../improved-agent-prompts.js';

dotenv.config();

const RETELL_API_KEY = process.env.RETELL_API_KEY;
const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL;
const EXPECTED_WEBHOOK_URL = `${WEBHOOK_BASE_URL}/webhooks/retell`;

const AGENT_IDS = {
  inbound: {
    id: process.env.RETELL_AGENT_ID_INBOUND,
    name: 'Inbound Agent',
    improvedPrompt: AGENT_PROMPTS.inbound
  },
  outbound: {
    id: process.env.RETELL_AGENT_ID_OUTBOUND,
    name: 'Outbound Agent',
    improvedPrompt: AGENT_PROMPTS.outbound
  },
  confirmation: {
    id: process.env.RETELL_AGENT_ID_CONFIRMATION,
    name: 'Confirmation Agent',
    improvedPrompt: AGENT_PROMPTS.confirmation
  }
};

/**
 * Fetch agent configuration from Retell API
 */
async function fetchAgent(agentId) {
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
        },
        timeout: 10000
      });
      
      if (response.data) {
        return { success: true, data: response.data, endpoint };
      }
    } catch (error) {
      if (error.response) {
        if (error.response.status === 404) {
          continue; // Try next endpoint
        } else {
          console.error(`   ⚠️  ${endpoint} returned ${error.response.status}: ${error.response.data?.message || 'Unknown error'}`);
          continue;
        }
      }
    }
  }

  return { success: false, data: null, error: 'Could not fetch agent from any endpoint' };
}

/**
 * Update agent configuration
 */
async function updateAgent(agentId, updates) {
  const endpoints = [
    `https://api.retellai.com/v2/agents/${agentId}`,
    `https://api.retellai.com/agents/${agentId}`,
    `https://api.retellai.com/v1/agents/${agentId}`
  ];

  for (const endpoint of endpoints) {
    try {
      // Try PATCH first (partial update)
      const patchResponse = await axios.patch(endpoint, updates, {
        headers: {
          'Authorization': `Bearer ${RETELL_API_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      });
      
      if (patchResponse.data) {
        return { success: true, data: patchResponse.data, method: 'PATCH', endpoint };
      }
    } catch (patchError) {
      // If PATCH fails, try PUT
      try {
        const putResponse = await axios.put(endpoint, updates, {
          headers: {
            'Authorization': `Bearer ${RETELL_API_KEY}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000
        });
        
        if (putResponse.data) {
          return { success: true, data: putResponse.data, method: 'PUT', endpoint };
        }
      } catch (putError) {
        // Try next endpoint
        continue;
      }
    }
  }

  return { success: false, error: 'Could not update agent - API may not support programmatic updates' };
}

/**
 * Analyze current prompt for issues
 */
function analyzePrompt(currentPrompt, agentName) {
  const analysis = {
    hasKnowledgeBase: false,
    hasHallucinationPrevention: false,
    hasClearBoundaries: false,
    hasConversationFlow: false,
    issues: [],
    improvements: []
  };

  if (!currentPrompt || currentPrompt.length < 100) {
    analysis.issues.push('❌ Prompt is missing or too short');
    return analysis;
  }

  const promptLower = currentPrompt.toLowerCase();

  // Check for knowledge base
  const knowledgeIndicators = [
    'knowledge base',
    'company information',
    'available territories',
    'business model',
    '12 uk cities',
    'london, manchester'
  ];
  analysis.hasKnowledgeBase = knowledgeIndicators.some(indicator => 
    promptLower.includes(indicator)
  );

  // Check for hallucination prevention
  const hallucinationIndicators = [
    'never invent',
    'never make up',
    'cannot say',
    'redirect to discovery',
    'only use knowledge base'
  ];
  analysis.hasHallucinationPrevention = hallucinationIndicators.some(indicator =>
    promptLower.includes(indicator)
  );

  // Check for clear boundaries
  const boundaryIndicators = [
    'what you can say',
    'what you cannot say',
    'redirect phrases',
    'always redirect'
  ];
  analysis.hasClearBoundaries = boundaryIndicators.some(indicator =>
    promptLower.includes(indicator)
  );

  // Check for conversation flow
  const flowIndicators = [
    'conversation flow',
    'step 1',
    'step 2',
    'scenario 1',
    'if they agree',
    'if they decline'
  ];
  analysis.hasConversationFlow = flowIndicators.some(indicator =>
    promptLower.includes(indicator)
  );

  // Generate improvement recommendations
  if (!analysis.hasKnowledgeBase) {
    analysis.improvements.push('➕ Add comprehensive knowledge base about KEEY franchise');
  }
  if (!analysis.hasHallucinationPrevention) {
    analysis.improvements.push('➕ Add explicit rules to prevent hallucination (NEVER invent information)');
  }
  if (!analysis.hasClearBoundaries) {
    analysis.improvements.push('➕ Add clear boundaries (what can/cannot be said)');
  }
  if (!analysis.hasConversationFlow) {
    analysis.improvements.push('➕ Add step-by-step conversation flows');
  }

  return analysis;
}

/**
 * Main analysis and update function
 */
async function analyzeAndUpdateAgents() {
  console.log('🔍 Analyzing and Updating Retell Agents');
  console.log('='.repeat(80));
  console.log(`\n📡 Expected Webhook URL: ${EXPECTED_WEBHOOK_URL}\n`);

  if (!RETELL_API_KEY) {
    console.error('❌ RETELL_API_KEY is not set in .env file');
    process.exit(1);
  }

  const results = [];

  for (const [key, agentInfo] of Object.entries(AGENT_IDS)) {
    if (!agentInfo.id) {
      console.log(`\n⚠️  ${agentInfo.name} ID is missing from .env`);
      continue;
    }

    console.log(`\n${'='.repeat(80)}`);
    console.log(`📋 ${agentInfo.name.toUpperCase()}`);
    console.log(`   Agent ID: ${agentInfo.id}`);
    console.log('='.repeat(80));

    // Step 1: Fetch current configuration
    console.log('\n📥 Fetching current configuration...');
    const fetchResult = await fetchAgent(agentInfo.id);

    if (!fetchResult.success) {
      console.log('❌ Could not fetch agent configuration');
      console.log('   This might mean:');
      console.log('   1. Retell API does not support fetching agent configs');
      console.log('   2. Agent ID is incorrect');
      console.log('   3. API endpoint has changed');
      console.log('\n💡 You may need to update agents manually in Retell dashboard');
      continue;
    }

    console.log(`✅ Fetched from: ${fetchResult.endpoint}`);
    const currentAgent = fetchResult.data;

    // Step 2: Analyze current prompt
    console.log('\n🔍 Analyzing current prompt...');
    const currentPrompt = currentAgent.system_prompt || currentAgent.prompt || currentAgent.instructions || '';
    
    if (currentPrompt) {
      console.log(`   Current prompt length: ${currentPrompt.length} characters`);
      const analysis = analyzePrompt(currentPrompt, agentInfo.name);
      
      console.log('\n📊 Analysis Results:');
      console.log(`   ${analysis.hasKnowledgeBase ? '✅' : '❌'} Has knowledge base`);
      console.log(`   ${analysis.hasHallucinationPrevention ? '✅' : '❌'} Has hallucination prevention`);
      console.log(`   ${analysis.hasClearBoundaries ? '✅' : '❌'} Has clear boundaries`);
      console.log(`   ${analysis.hasConversationFlow ? '✅' : '❌'} Has conversation flow`);

      if (analysis.improvements.length > 0) {
        console.log('\n💡 Recommended Improvements:');
        analysis.improvements.forEach(imp => console.log(`   ${imp}`));
      }

      // Check if update is needed
      const needsUpdate = !analysis.hasKnowledgeBase || 
                         !analysis.hasHallucinationPrevention || 
                         !analysis.hasClearBoundaries ||
                         !analysis.hasConversationFlow;

      if (needsUpdate) {
        console.log('\n🔄 Updating agent with improved prompt...');
        
        // Prepare update payload
        const updatePayload = {
          system_prompt: agentInfo.improvedPrompt
        };

        // Try to update
        const updateResult = await updateAgent(agentInfo.id, updatePayload);

        if (updateResult.success) {
          console.log(`✅ Agent updated successfully via ${updateResult.method}`);
          console.log(`   Updated via: ${updateResult.endpoint}`);
          
          // Verify update
          console.log('\n🔍 Verifying update...');
          const verifyResult = await fetchAgent(agentInfo.id);
          if (verifyResult.success) {
            const newPrompt = verifyResult.data.system_prompt || verifyResult.data.prompt || '';
            if (newPrompt.includes('KEEY FRANCHISE - BASE KNOWLEDGE')) {
              console.log('✅ Update verified - knowledge base is present');
            } else {
              console.log('⚠️  Update may not have been applied - check Retell dashboard');
            }
          }
        } else {
          console.log('❌ Could not update agent via API');
          console.log('   This might mean:');
          console.log('   1. Retell API does not support programmatic updates');
          console.log('   2. API endpoint or method has changed');
          console.log('   3. Authentication issue');
          console.log('\n💡 You need to update manually:');
          console.log('   1. Go to https://retellai.com → Agents');
          console.log(`   2. Select ${agentInfo.name}`);
          console.log('   3. Go to "System Prompt" section');
          console.log('   4. Copy the improved prompt from improved-agent-prompts.js');
          console.log('   5. Paste and save');
        }
      } else {
        console.log('\n✅ Agent already has good configuration - no update needed');
      }
    } else {
      console.log('⚠️  No system prompt found - agent needs configuration');
      console.log('\n🔄 Attempting to add improved prompt...');
      
      const updatePayload = {
        system_prompt: agentInfo.improvedPrompt
      };

      const updateResult = await updateAgent(agentInfo.id, updatePayload);
      if (updateResult.success) {
        console.log(`✅ Prompt added successfully via ${updateResult.method}`);
      } else {
        console.log('❌ Could not add prompt via API - update manually in Retell dashboard');
      }
    }

    // Step 3: Check other configurations
    console.log('\n🔍 Checking other configurations...');
    
    if (currentAgent.webhook_url) {
      if (currentAgent.webhook_url === EXPECTED_WEBHOOK_URL) {
        console.log('✅ Webhook URL is correct');
      } else {
        console.log(`⚠️  Webhook URL mismatch: ${currentAgent.webhook_url}`);
        console.log(`   Expected: ${EXPECTED_WEBHOOK_URL}`);
      }
    } else {
      console.log('❌ Webhook URL is missing');
    }

    if (currentAgent.tools && Array.isArray(currentAgent.tools)) {
      const functionCount = currentAgent.tools.filter(t => t.type === 'function').length;
      console.log(`✅ ${functionCount} function(s) configured`);
    } else {
      console.log('⚠️  No functions/tools found');
    }

    results.push({
      agent: agentInfo.name,
      fetched: fetchResult.success,
      needsUpdate: needsUpdate || !currentPrompt
    });
  }

  // Summary
  console.log(`\n\n${'='.repeat(80)}`);
  console.log('📊 SUMMARY');
  console.log('='.repeat(80));

  results.forEach(r => {
    const status = r.fetched ? (r.needsUpdate ? '🔄' : '✅') : '❌';
    console.log(`${status} ${r.agent}: ${r.fetched ? (r.needsUpdate ? 'Updated/Needs Update' : 'Already Good') : 'Could Not Fetch'}`);
  });

  console.log('\n💡 Next Steps:');
  console.log('   1. If updates failed, update agents manually in Retell dashboard');
  console.log('   2. Test each agent with a sample call');
  console.log('   3. Monitor call recordings for any hallucination');
  console.log('   4. Review analytics in Retell dashboard\n');
}

// Run the analysis
analyzeAndUpdateAgents().catch(error => {
  console.error('\n❌ Fatal error:', error.message);
  if (error.response) {
    console.error('   Status:', error.response.status);
    console.error('   Response:', JSON.stringify(error.response.data, null, 2));
  }
  process.exit(1);
});

