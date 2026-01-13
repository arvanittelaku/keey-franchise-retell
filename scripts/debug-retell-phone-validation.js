/**
 * Debug Retell Phone Number Validation
 * 
 * Tests what Retell API actually accepts/rejects
 */

import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const RETELL_API_KEY = process.env.RETELL_API_KEY;
const RETELL_AGENT_ID_OUTBOUND = process.env.RETELL_AGENT_ID_OUTBOUND;
const RETELL_PHONE_NUMBER = process.env.RETELL_PHONE_NUMBER;

if (!RETELL_API_KEY || !RETELL_AGENT_ID_OUTBOUND || !RETELL_PHONE_NUMBER) {
  console.error('❌ Missing required environment variables');
  console.log('Required: RETELL_API_KEY, RETELL_AGENT_ID_OUTBOUND, RETELL_PHONE_NUMBER');
  process.exit(1);
}

const testPhone = '+1234567890';

console.log('\n' + '='.repeat(80));
console.log('🔍 DEBUGGING RETELL PHONE NUMBER VALIDATION');
console.log('='.repeat(80));
console.log(`📞 Test Phone: ${testPhone}`);
console.log(`📞 From Number: ${RETELL_PHONE_NUMBER}`);
console.log(`🤖 Agent ID: ${RETELL_AGENT_ID_OUTBOUND}`);
console.log('='.repeat(80) + '\n');

const callData = {
  from_number: RETELL_PHONE_NUMBER,
  to_number: testPhone,
  agent_id: RETELL_AGENT_ID_OUTBOUND
};

console.log('📤 Calling Retell API with:');
console.log(JSON.stringify(callData, null, 2));
console.log('');

try {
  const response = await axios.post(
    'https://api.retellai.com/v2/create-phone-call',
    callData,
    {
      headers: {
        'Authorization': `Bearer ${RETELL_API_KEY}`,
        'Content-Type': 'application/json'
      },
      validateStatus: () => true // Don't throw on errors
    }
  );

  console.log(`📥 Response Status: ${response.status}`);
  console.log(`📋 Response Data:`, JSON.stringify(response.data, null, 2));
  
  if (response.status === 200) {
    console.log('\n✅ SUCCESS! Retell accepted the phone number');
    console.log(`📞 Call ID: ${response.data.call_id || 'N/A'}`);
  } else {
    console.log('\n❌ Retell rejected the request');
    console.log(`   Status: ${response.status}`);
    if (response.data) {
      console.log(`   Error: ${JSON.stringify(response.data)}`);
    }
  }
} catch (error) {
  console.error('\n❌ Error calling Retell API:');
  if (error.response) {
    console.error(`   Status: ${error.response.status}`);
    console.error(`   Data:`, JSON.stringify(error.response.data, null, 2));
  } else {
    console.error(`   Message: ${error.message}`);
  }
}

