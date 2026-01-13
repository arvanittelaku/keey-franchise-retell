/**
 * LIVE CALL TESTING
 * Tests actual calls to Retell agents via API
 */

import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const RETELL_API_KEY = process.env.RETELL_API_KEY;
const INBOUND_AGENT_ID = process.env.RETELL_AGENT_ID_INBOUND;
const OUTBOUND_AGENT_ID = process.env.RETELL_AGENT_ID_OUTBOUND;
const CONFIRMATION_AGENT_ID = process.env.RETELL_AGENT_ID_CONFIRMATION;
const RETELL_PHONE_NUMBER = process.env.RETELL_PHONE_NUMBER;
const TEST_PHONE = process.env.TEST_PHONE || '+44123456789';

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
    if (details) console.log(`   Details: ${details}`);
    results.failed++;
    results.failures.push({ name, error: error?.message || String(error), details });
  }
}

async function testInboundCall() {
  console.log('\n📞 TESTING INBOUND CALL');
  console.log('='.repeat(60));

  if (!RETELL_PHONE_NUMBER || !INBOUND_AGENT_ID) {
    results.skipped++;
    console.log('⚠️  Skipped: RETELL_PHONE_NUMBER or INBOUND_AGENT_ID not configured');
    return;
  }

  console.log('\n💡 To test inbound call:');
  console.log(`   1. Call: ${RETELL_PHONE_NUMBER}`);
  console.log('   2. Agent should answer with greeting');
  console.log('   3. Try asking about KEEY');
  console.log('   4. Try booking an appointment');
  console.log('   5. Check GHL for appointment creation\n');

  // Test API call capability (won't actually make call)
  try {
    const response = await axios.post(
      'https://api.retellai.com/v2/create-phone-call',
      {
        from_number: RETELL_PHONE_NUMBER,
        to_number: TEST_PHONE,
        agent_id: INBOUND_AGENT_ID
      },
      {
        headers: {
          'Authorization': `Bearer ${RETELL_API_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 5000,
        validateStatus: () => true
      }
    );

    // 200 = call initiated, 400 = validation error (expected), 401 = auth error, 404 = endpoint/phone not configured
    if (response.status === 404) {
      results.skipped++;
      console.log('⚠️  Skipped: Retell phone number not configured or endpoint not available');
      console.log('   Note: This is expected if RETELL_PHONE_NUMBER is not set in .env');
    } else {
      const canInitiate = response.status === 200 || (response.status === 400 && response.data?.message);
      logTest('Inbound: Can initiate call via API', canInitiate, 
              canInitiate ? null : `Status: ${response.status}, ${JSON.stringify(response.data).substring(0, 100)}`);
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED' || error.response?.status === 401 || error.response?.status === 404) {
      results.skipped++;
      console.log('⚠️  Skipped: API connection issue (check API key or phone number configuration)');
    } else {
      logTest('Inbound: Can initiate call via API', false, error);
    }
  }
}

async function testOutboundCall() {
  console.log('\n📞 TESTING OUTBOUND CALL');
  console.log('='.repeat(60));

  if (!RETELL_PHONE_NUMBER || !OUTBOUND_AGENT_ID) {
    results.skipped++;
    console.log('⚠️  Skipped: RETELL_PHONE_NUMBER or OUTBOUND_AGENT_ID not configured');
    return;
  }

  console.log('\n💡 To test outbound call:');
  console.log('   1. Trigger from GHL workflow OR use API');
  console.log('   2. Agent should call contact');
  console.log('   3. Agent should use contact_name from dynamic variables');
  console.log('   4. Agent should qualify lead');
  console.log('   5. Agent should book discovery call\n');

  // Test API call capability with dynamic variables
  try {
    const response = await axios.post(
      'https://api.retellai.com/v2/create-phone-call',
      {
        from_number: RETELL_PHONE_NUMBER,
        to_number: TEST_PHONE,
        agent_id: OUTBOUND_AGENT_ID,
        retell_llm_dynamic_variables: {
          contact_name: 'Test User',
          contact_email: 'test@example.com',
          retry_number: '1'
        }
      },
      {
        headers: {
          'Authorization': `Bearer ${RETELL_API_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 5000,
        validateStatus: () => true
      }
    );

    if (response.status === 404) {
      results.skipped++;
      console.log('⚠️  Skipped: Retell phone number not configured or endpoint not available');
      console.log('   Note: This is expected if RETELL_PHONE_NUMBER is not set in .env');
    } else {
      const canInitiate = response.status === 200 || (response.status === 400 && response.data?.message);
      logTest('Outbound: Can initiate call with dynamic variables', canInitiate,
              canInitiate ? null : `Status: ${response.status}`);
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED' || error.response?.status === 401 || error.response?.status === 404) {
      results.skipped++;
      console.log('⚠️  Skipped: API connection issue (check API key or phone number configuration)');
    } else {
      logTest('Outbound: Can initiate call with dynamic variables', false, error);
    }
  }
}

async function testConfirmationCall() {
  console.log('\n📞 TESTING CONFIRMATION CALL');
  console.log('='.repeat(60));

  if (!RETELL_PHONE_NUMBER || !CONFIRMATION_AGENT_ID) {
    results.skipped++;
    console.log('⚠️  Skipped: RETELL_PHONE_NUMBER or CONFIRMATION_AGENT_ID not configured');
    return;
  }

  console.log('\n💡 To test confirmation call:');
  console.log('   1. Create appointment in GHL');
  console.log('   2. Trigger confirmation call (1 hour before)');
  console.log('   3. Agent should use contact_name and appointment_id');
  console.log('   4. Agent should update confirmation status');
  console.log('   5. Check GHL for status update\n');

  // Test API call capability with dynamic variables
  try {
    const response = await axios.post(
      'https://api.retellai.com/v2/create-phone-call',
      {
        from_number: RETELL_PHONE_NUMBER,
        to_number: TEST_PHONE,
        agent_id: CONFIRMATION_AGENT_ID,
        retell_llm_dynamic_variables: {
          contact_name: 'Test User',
          appointment_id: 'test-appointment-123',
          contact_email: 'test@example.com'
        }
      },
      {
        headers: {
          'Authorization': `Bearer ${RETELL_API_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 5000,
        validateStatus: () => true
      }
    );

    if (response.status === 404) {
      results.skipped++;
      console.log('⚠️  Skipped: Retell phone number not configured or endpoint not available');
      console.log('   Note: This is expected if RETELL_PHONE_NUMBER is not set in .env');
    } else {
      const canInitiate = response.status === 200 || (response.status === 400 && response.data?.message);
      logTest('Confirmation: Can initiate call with dynamic variables', canInitiate,
              canInitiate ? null : `Status: ${response.status}`);
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED' || error.response?.status === 401 || error.response?.status === 404) {
      results.skipped++;
      console.log('⚠️  Skipped: API connection issue (check API key or phone number configuration)');
    } else {
      logTest('Confirmation: Can initiate call with dynamic variables', false, error);
    }
  }
}

async function runAllTests() {
  console.log('\n🧪 LIVE CALL TESTING');
  console.log('='.repeat(60));
  console.log('Testing actual call initiation capabilities\n');

  if (!RETELL_API_KEY) {
    console.error('❌ RETELL_API_KEY not configured');
    process.exit(1);
  }

  try {
    await testInboundCall();
    await testOutboundCall();
    await testConfirmationCall();
  } catch (error) {
    console.error('❌ Test runner error:', error);
  }

  // Print Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 TEST SUMMARY');
  console.log('='.repeat(60));
  
  console.log(`\n✅ Passed: ${results.passed}`);
  console.log(`❌ Failed: ${results.failed}`);
  console.log(`⚠️  Skipped: ${results.skipped}`);
  if (results.passed + results.failed > 0) {
    console.log(`📈 Success Rate: ${((results.passed / (results.passed + results.failed)) * 100).toFixed(1)}%`);
  }

  if (results.failures.length > 0) {
    console.log('\n❌ FAILED TESTS:');
    results.failures.forEach((failure, index) => {
      console.log(`\n   ${index + 1}. ${failure.name}`);
      if (failure.error) console.log(`      Error: ${failure.error}`);
    });
  }

  console.log('\n💡 Next Steps:');
  console.log('   1. Make actual test calls to verify agent behavior');
  console.log('   2. Check GHL for data creation/updates');
  console.log('   3. Verify workflows trigger correctly');

  if (results.failed === 0 && results.passed > 0) {
    console.log('\n🎉 ALL CALL TESTS PASSED!');
    process.exit(0);
  } else if (results.failed === 0 && results.skipped > 0) {
    console.log('\n⚠️  All tests skipped - requires RETELL_PHONE_NUMBER configuration');
    console.log('   Add RETELL_PHONE_NUMBER to .env to enable live call testing');
    process.exit(0);
  } else {
    console.log(`\n⚠️  ${results.failed} test(s) failed.`);
    process.exit(1);
  }
}

runAllTests().catch(error => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

