/**
 * Test Retell API Directly - Get Detailed Error Info
 * 
 * This will help us understand exactly why Retell rejects the number
 */

import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const RETELL_API_KEY = process.env.RETELL_API_KEY;
const RETELL_AGENT_ID_OUTBOUND = process.env.RETELL_AGENT_ID_OUTBOUND;
const RETELL_PHONE_NUMBER = process.env.RETELL_PHONE_NUMBER;
const TEST_PHONE = '+1234567890';

console.log('\n' + '='.repeat(80));
console.log('🔍 TESTING RETELL API DIRECTLY');
console.log('='.repeat(80));
console.log(`📞 To Number: ${TEST_PHONE}`);
console.log(`📞 From Number: ${RETELL_PHONE_NUMBER}`);
console.log(`🤖 Agent ID: ${RETELL_AGENT_ID_OUTBOUND}`);
console.log('='.repeat(80) + '\n');

// Test 1: Basic call creation
console.log('📤 Test 1: Basic Call Creation');
console.log('─'.repeat(80));

const callData = {
  from_number: RETELL_PHONE_NUMBER,
  to_number: TEST_PHONE,
  agent_id: RETELL_AGENT_ID_OUTBOUND
};

try {
  const response = await axios.post(
    'https://api.retellai.com/v2/create-phone-call',
    callData,
    {
      headers: {
        'Authorization': `Bearer ${RETELL_API_KEY}`,
        'Content-Type': 'application/json'
      },
      validateStatus: () => true
    }
  );

  console.log(`   Status: ${response.status}`);
  console.log(`   Response:`, JSON.stringify(response.data, null, 2));
  
  if (response.status === 200) {
    console.log('\n✅ SUCCESS! Call created!');
    console.log(`   Call ID: ${response.data.call_id}`);
  } else {
    console.log('\n❌ FAILED');
    if (response.data) {
      console.log(`   Error: ${response.data.message || response.data.error || JSON.stringify(response.data)}`);
      
      // Check for specific error types
      if (response.data.message?.includes('not a valid number')) {
        console.log('\n💡 SUGGESTIONS:');
        console.log('   1. Check if the number is active and can receive calls');
        console.log('   2. Verify the number format is correct');
        console.log('   3. Check Retell dashboard for number restrictions');
        console.log('   4. Contact Retell support with this error');
      }
    }
  }
} catch (error) {
  console.error('\n❌ EXCEPTION:', error.message);
  if (error.response) {
    console.error(`   Status: ${error.response.status}`);
    console.error(`   Data:`, JSON.stringify(error.response.data, null, 2));
  }
}

// Test 2: Check if we can validate the number format
console.log('\n\n📤 Test 2: Number Format Validation');
console.log('─'.repeat(80));
console.log(`   Number: ${TEST_PHONE}`);
console.log(`   Length: ${TEST_PHONE.length} characters`);
console.log(`   Format: ${/^\+[1-9]\d{1,14}$/.test(TEST_PHONE) ? '✅ Valid E.164' : '❌ Invalid E.164'}`);
console.log(`   Country Code: ${TEST_PHONE.substring(1, 2)}`);
console.log(`   Subscriber Number: ${TEST_PHONE.substring(2)}`);

// Test 3: Try alternative formats (if applicable)
console.log('\n\n📤 Test 3: Alternative Format Check');
console.log('─'.repeat(80));
const alternatives = [
  TEST_PHONE,
  TEST_PHONE.replace('+', ''),
  `1${TEST_PHONE.substring(1)}`, // If missing country code
];

console.log('   Possible formats:');
alternatives.forEach((alt, i) => {
  console.log(`   ${i + 1}. ${alt}`);
});

console.log('\n' + '='.repeat(80));
console.log('📋 NEXT STEPS:');
console.log('='.repeat(80));
console.log('1. Check Retell dashboard → Try creating a call manually');
console.log('2. Verify the number works (can receive calls)');
console.log('3. Check Retell account settings for number restrictions');
console.log('4. Contact Retell support with the error message');
console.log('5. If number works in Retell dashboard, there might be an API issue');
console.log('='.repeat(80) + '\n');

