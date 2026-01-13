/**
 * QUICK TEST - Real Call Test
 * 
 * Tests the GHL webhook with a real phone number
 * 
 * Usage: node scripts/test-real-call.js <phone_number>
 * Example: node scripts/test-real-call.js +441234567890
 */

import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL || 'http://localhost:3000';
const TEST_PHONE = process.argv[2];

if (!TEST_PHONE) {
  console.error('❌ Please provide a phone number in E.164 format');
  console.log('Usage: node scripts/test-real-call.js <phone_number>');
  console.log('Example: node scripts/test-real-call.js +441234567890');
  process.exit(1);
}

console.log('\n' + '='.repeat(80));
console.log('🧪 REAL CALL TEST - Outbound Call Workflow');
console.log('='.repeat(80));
console.log(`📞 Test Phone: ${TEST_PHONE}`);
console.log(`🌐 Webhook URL: ${WEBHOOK_BASE_URL}/webhooks/ghl`);
console.log('='.repeat(80) + '\n');

// Simulate GHL workflow webhook payload
const payload = {
  contact_id: 'test_contact_' + Date.now(),
  customer: {
    number: TEST_PHONE,
    firstName: 'Test',
    lastName: 'User',
    email: 'test@example.com'
  },
  assistantOverrides: {
    variableValues: {
      contact_id: 'test_contact_' + Date.now(),
      first_name: 'Test',
      phone: TEST_PHONE,
      email: 'test@example.com',
      call_type: 'outbound'
    }
  }
};

console.log('📤 Sending GHL webhook payload:');
console.log(JSON.stringify(payload, null, 2));
console.log('');

try {
  const response = await axios.post(
    `${WEBHOOK_BASE_URL}/webhooks/ghl`,
    payload,
    {
      headers: { 'Content-Type': 'application/json' },
      timeout: 30000, // 30 seconds timeout
      validateStatus: () => true // Don't throw on 4xx/5xx
    }
  );

  console.log(`📥 Response Status: ${response.status}`);
  console.log(`📋 Response Data:`, JSON.stringify(response.data, null, 2));
  console.log('');

  if (response.status === 200 && response.data.success) {
    console.log('✅ SUCCESS!');
    console.log(`📞 Call ID: ${response.data.call_id || 'N/A'}`);
    console.log(`📞 Call Status: ${response.data.status || 'N/A'}`);
    console.log('');
    console.log('🎉 Outbound call should be initiated!');
    console.log('📱 Check your phone - you should receive a call shortly.');
    console.log('');
    console.log('✅ If call is received → PROJECT IS COMPLETE! 🚀');
  } else if (response.status === 200 && response.data.error) {
    console.log('⚠️  Response received but with error:');
    console.log(`   ${response.data.error}`);
    console.log('');
    if (response.data.message) {
      console.log(`   ${response.data.message}`);
    }
  } else {
    console.log('❌ Unexpected response:');
    console.log(`   Status: ${response.status}`);
    console.log(`   Data: ${JSON.stringify(response.data)}`);
  }
} catch (error) {
  console.error('❌ Error:', error.message);
  if (error.response) {
    console.error('   Response:', error.response.data);
  }
  if (error.code === 'ECONNREFUSED') {
    console.error('');
    console.error('💡 Make sure the server is running:');
    console.error('   npm start');
  }
}

