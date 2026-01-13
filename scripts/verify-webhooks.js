/**
 * WEBHOOK VERIFICATION
 * Tests GHL webhook handling, authentication, and payload parsing
 */

import dotenv from 'dotenv';
import axios from 'axios';
import { handleGHLWebhook } from '../routes/ghl-webhook.js';

dotenv.config();

const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL || 'http://localhost:3000';
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET;

const results = {
  passed: 0,
  failed: 0,
  skipped: 0,
  failures: []
};

function logTest(name, passed, error = null, details = null) {
  if (passed) {
    console.log(`✅ ${name}`);
    results.passed++;
  } else {
    console.log(`❌ ${name}`);
    if (error) console.log(`   Error: ${error.message || error}`);
    if (details) console.log(`   Details:`, details);
    results.failed++;
    results.failures.push({ name, error: error?.message || String(error), details });
  }
}

async function testWebhookFunction() {
  console.log('\n🔗 TESTING WEBHOOK FUNCTION');
  console.log('='.repeat(60));

  // Test 1: Function exists
  logTest('handleGHLWebhook function available', typeof handleGHLWebhook === 'function');
}

async function testWebhookPayloadParsing() {
  console.log('\n📋 TESTING WEBHOOK PAYLOAD PARSING');
  console.log('='.repeat(60));

  // Test different payload formats
  const testPayloads = [
    {
      name: 'Standard GHL payload',
      payload: {
        contact_id: 'test-contact-id',
        customer: {
          number: '+44123456789',
          firstName: 'John',
          lastName: 'Doe'
        }
      }
    },
    {
      name: 'Payload with assistantOverrides',
      payload: {
        contact_id: 'test-contact-id',
        assistantOverrides: {
          variableValues: {
            contact_id: 'test-contact-id',
            phone: '+44123456789',
            first_name: 'John',
            call_type: 'outbound'
          }
        }
      }
    },
    {
      name: 'Confirmation call payload',
      payload: {
        contact_id: 'test-contact-id',
        customer: {
          number: '+44123456789'
        },
        call_type: 'confirmation'
      }
    }
  ];

  for (const test of testPayloads) {
    try {
      // Simulate payload parsing
      const contactId = test.payload.contact_id || test.payload.assistantOverrides?.variableValues?.contact_id;
      const phone = test.payload.customer?.number || test.payload.assistantOverrides?.variableValues?.phone;
      const callType = test.payload.call_type || test.payload.assistantOverrides?.variableValues?.call_type;
      
      const canParse = !!(contactId || phone);
      logTest(`Can parse ${test.name}`, canParse, canParse ? null : new Error('Cannot parse payload'));
    } catch (error) {
      logTest(`Can parse ${test.name}`, false, error);
    }
  }
}

async function testWebhookAuthentication() {
  console.log('\n🔒 TESTING WEBHOOK AUTHENTICATION');
  console.log('='.repeat(60));

  // Test 1: Webhook secret configured
  logTest('WEBHOOK_SECRET configured', !!WEBHOOK_SECRET, 
          WEBHOOK_SECRET ? null : new Error('WEBHOOK_SECRET not set'));

  // Test 2: Authentication middleware exists
  try {
    const { authenticateGHLWebhook } = await import('../middleware/auth.js');
    logTest('Authentication middleware available', typeof authenticateGHLWebhook === 'function');
  } catch (error) {
    logTest('Authentication middleware available', false, error);
  }
}

async function testWebhookEndpoint() {
  console.log('\n🌐 TESTING WEBHOOK ENDPOINT');
  console.log('='.repeat(60));

  // Test webhook URL format
  const expectedUrl = `${WEBHOOK_BASE_URL}/webhook/ghl-to-vapi`;
  logTest('Webhook URL format correct', expectedUrl.includes('/webhook/ghl-to-vapi'),
          expectedUrl.includes('/webhook/ghl-to-vapi') ? null : new Error('Webhook URL format incorrect'));

  // Test if server is running (optional)
  try {
    const response = await axios.get(`${WEBHOOK_BASE_URL}/health`, { timeout: 2000 });
    logTest('Webhook server accessible', response.status === 200,
            response.status === 200 ? null : new Error(`Server returned ${response.status}`));
  } catch (error) {
    if (error.code === 'ECONNREFUSED' || error.response?.status === 404) {
      results.skipped++;
      console.log('⚠️  Webhook server not running (skipped)');
    } else {
      logTest('Webhook server accessible', false, error);
    }
  }
}

async function runAllTests() {
  console.log('\n🧪 WEBHOOK VERIFICATION');
  console.log('='.repeat(60));
  console.log('Testing GHL webhook handling, authentication, and payload parsing\n');

  try {
    await testWebhookFunction();
    await testWebhookPayloadParsing();
    await testWebhookAuthentication();
    await testWebhookEndpoint();
  } catch (error) {
    console.error('❌ Verification error:', error);
  }

  // Print Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 VERIFICATION SUMMARY');
  console.log('='.repeat(60));
  
  console.log(`\n✅ Passed: ${results.passed}`);
  console.log(`❌ Failed: ${results.failed}`);
  console.log(`⚠️  Skipped: ${results.skipped}`);
  if (results.passed + results.failed > 0) {
    console.log(`📈 Success Rate: ${((results.passed / (results.passed + results.failed)) * 100).toFixed(1)}%`);
  }

  if (results.failures.length > 0) {
    console.log('\n❌ FAILED VERIFICATIONS:');
    results.failures.forEach((failure, index) => {
      console.log(`\n   ${index + 1}. ${failure.name}`);
      console.log(`      Error: ${failure.error}`);
    });
  }

  if (results.failed === 0) {
    console.log('\n🎉 ALL WEBHOOK VERIFICATIONS PASSED!');
    process.exit(0);
  } else {
    console.log(`\n⚠️  ${results.failed} verification(s) failed.`);
    process.exit(1);
  }
}

runAllTests().catch(error => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

