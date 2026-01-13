import dotenv from 'dotenv';
dotenv.config();

import { ghlApiRequest } from '../services/ghl/client.js';

const WORKFLOW_ID = process.env.GHL_WORKFLOW_CONFIRMED_ID;
const TEST_CONTACT_ID = 'Jq9l0NZA8h84vnXjq4Lm'; // From your test

async function testWorkflowEndpoints() {
  console.log('\n======================================================================');
  console.log('🔍 TESTING GHL WORKFLOW ENDPOINTS');
  console.log('======================================================================\n');

  if (!WORKFLOW_ID) {
    console.log('❌ GHL_WORKFLOW_CONFIRMED_ID not set in .env');
    return;
  }

  console.log(`📋 Workflow ID: ${WORKFLOW_ID}`);
  console.log(`📋 Contact ID: ${TEST_CONTACT_ID}\n`);

  const endpoints = [
    {
      name: 'Current (404)',
      method: 'POST',
      endpoint: `/workflows/${WORKFLOW_ID}/contacts/${TEST_CONTACT_ID}`,
      data: { customData: { test: true } }
    },
    {
      name: 'Alternative 1: /workflows/{id}/trigger',
      method: 'POST',
      endpoint: `/workflows/${WORKFLOW_ID}/trigger`,
      data: { contactId: TEST_CONTACT_ID, customData: { test: true } }
    },
    {
      name: 'Alternative 2: /workflows/trigger',
      method: 'POST',
      endpoint: '/workflows/trigger',
      data: { workflowId: WORKFLOW_ID, contactId: TEST_CONTACT_ID, customData: { test: true } }
    },
    {
      name: 'Alternative 3: /contacts/{id}/workflows/{id}',
      method: 'POST',
      endpoint: `/contacts/${TEST_CONTACT_ID}/workflows/${WORKFLOW_ID}`,
      data: { customData: { test: true } }
    }
  ];

  for (const test of endpoints) {
    console.log(`\n🧪 Testing: ${test.name}`);
    console.log(`   Endpoint: ${test.method} ${test.endpoint}`);
    
    try {
      const response = await ghlApiRequest(test.method, test.endpoint, test.data);
      console.log(`   ✅ SUCCESS! Response:`, JSON.stringify(response, null, 2));
      console.log(`\n🎉 FOUND WORKING ENDPOINT: ${test.method} ${test.endpoint}`);
      return;
    } catch (error) {
      const status = error.response?.status || 'N/A';
      const message = error.response?.data?.message || error.message || 'Unknown error';
      console.log(`   ❌ Failed (${status}): ${message.substring(0, 100)}`);
    }
  }

  console.log('\n\n❌ None of the endpoints worked.');
  console.log('\n💡 Next Steps:');
  console.log('   1. Check GHL Execution Logs to see if workflows triggered via "Contact Changed"');
  console.log('   2. Verify workflow IDs are correct in GHL dashboard');
  console.log('   3. Consider using webhook triggers instead');
}

testWorkflowEndpoints().catch(console.error);

