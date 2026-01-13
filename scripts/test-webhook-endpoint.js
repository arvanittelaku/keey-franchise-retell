/**
 * WEBHOOK ENDPOINT TESTING
 * Tests the webhook endpoint with various function calls and scenarios
 */

import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

// Use localhost for testing if server is running locally, otherwise use WEBHOOK_BASE_URL
const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL || 'http://localhost:3000';
const WEBHOOK_URL = `${WEBHOOK_BASE_URL}/webhooks/retell`;

// Helper function to get test URL (use localhost if ngrok to avoid interstitial page)
function getTestWebhookUrl() {
  if (WEBHOOK_BASE_URL.includes('ngrok')) {
    return 'http://localhost:3000/webhooks/retell';
  }
  return WEBHOOK_URL;
}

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

async function testWebhookConnectivity() {
  console.log('\n🌐 TESTING WEBHOOK CONNECTIVITY');
  console.log('='.repeat(60));

  // Try localhost first if using ngrok URL
  const healthUrl = WEBHOOK_BASE_URL.includes('ngrok') 
    ? 'http://localhost:3000/health'
    : WEBHOOK_URL.replace('/webhooks/retell', '/health');

  try {
    const response = await axios.get(
      healthUrl,
      {
        headers: {
          'ngrok-skip-browser-warning': 'true' // Bypass ngrok interstitial
        },
        timeout: 5000,
        validateStatus: () => true
      }
    );

    if (response.status === 200 || response.status === 404) {
      // 404 is OK - health endpoint might not exist
      logTest('Webhook server is accessible', true);
      // If using ngrok but localhost works, suggest using localhost for testing
      if (WEBHOOK_BASE_URL.includes('ngrok')) {
        console.log('   ℹ️  Using localhost for testing (ngrok can have interstitial page issues)');
      }
    } else {
      logTest('Webhook server is accessible', false, null, `Status: ${response.status}`);
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
      results.skipped++;
      console.log('⚠️  Webhook server not running');
      console.log(`   URL: ${WEBHOOK_URL}`);
      console.log('   Start server with: npm start');
      return false;
    } else {
      logTest('Webhook server is accessible', false, error);
      return false;
    }
  }

  return true;
}

async function testCheckCalendarAvailability() {
  console.log('\n📅 TESTING: check_calendar_availability');
  console.log('='.repeat(60));

  try {
    const response = await axios.post(
      getTestWebhookUrl(),
      {
        function_name: 'check_calendar_availability',
        parameters: {
          startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
        }
      },
      {
        headers: { 
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true' // Bypass ngrok interstitial page
        },
        timeout: 10000,
        validateStatus: () => true
      }
    );

    if (response.status === 200) {
      const data = response.data;
      const hasResult = data && (data.result || data.error);
      const hasSlots = data?.result?.available && data.result.slots && data.result.slots.length > 0;
      
      logTest('check_calendar_availability - Response received', hasResult);
      logTest('check_calendar_availability - Returns calendar slots', hasSlots, 
              hasSlots ? null : `Response: ${JSON.stringify(data).substring(0, 200)}`);
      
      if (hasSlots) {
        console.log(`   ✅ Found ${data.result.slots.length} available slots`);
        console.log(`   ✅ First slot: ${data.result.slots[0].date} at ${data.result.slots[0].time}`);
      }
    } else {
      logTest('check_calendar_availability - Response received', false, 
              null, `Status: ${response.status}, ${JSON.stringify(response.data).substring(0, 100)}`);
    }
  } catch (error) {
    logTest('check_calendar_availability - Response received', false, error);
  }
}

async function testCreateGHLContact() {
  console.log('\n👤 TESTING: create_ghl_contact');
  console.log('='.repeat(60));

  try {
    const response = await axios.post(
      getTestWebhookUrl(),
      {
        function_name: 'create_ghl_contact',
        parameters: {
          name: `Webhook Test ${Date.now()}`,
          email: `webhook-test-${Date.now()}@example.com`,
          phone: `+44${Math.floor(Math.random() * 1000000000)}`
        }
      },
      {
        headers: { 
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true' // Bypass ngrok interstitial page
        },
        timeout: 10000,
        validateStatus: () => true
      }
    );

    if (response.status === 200) {
      const data = response.data;
      const hasResult = data && (data.result || data.error);
      const hasContact = data?.result && (data.result.id || data.result.contactId || data.result.contact?.id);
      
      logTest('create_ghl_contact - Response received', hasResult);
      logTest('create_ghl_contact - Contact created', hasContact,
              hasContact ? null : `Response: ${JSON.stringify(data).substring(0, 200)}`);
      
      if (hasContact) {
        const contactId = data.result.id || data.result.contactId || data.result.contact?.id;
        console.log(`   ✅ Contact created with ID: ${contactId}`);
      }
    } else {
      logTest('create_ghl_contact - Response received', false,
              null, `Status: ${response.status}`);
    }
  } catch (error) {
    logTest('create_ghl_contact - Response received', false, error);
  }
}

async function testUpdateConfirmationStatus() {
  console.log('\n✅ TESTING: update_confirmation_status');
  console.log('='.repeat(60));

  // First create a test contact
  let contactId = null;
  try {
    const createResponse = await axios.post(
      getTestWebhookUrl(),
      {
        function_name: 'create_ghl_contact',
        parameters: {
          name: `Status Test ${Date.now()}`,
          email: `status-test-${Date.now()}@example.com`,
          phone: `+44${Math.floor(Math.random() * 1000000000)}`
        }
      },
      {
        headers: { 
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true' // Bypass ngrok interstitial page
        },
        timeout: 10000,
        validateStatus: () => true
      }
    );

    if (createResponse.status === 200 && createResponse.data?.result) {
      contactId = createResponse.data.result.id || createResponse.data.result.contactId || createResponse.data.result.contact?.id;
    }
    
    if (!contactId) {
      console.log('   ⚠️  Could not get contact ID from response, skipping status update test');
      console.log(`   Response: ${JSON.stringify(createResponse.data).substring(0, 200)}`);
      results.skipped++;
      return;
    }
  } catch (error) {
    console.log('   ⚠️  Could not create test contact, skipping status update test');
    console.log(`   Error: ${error.message}`);
    results.skipped++;
    return;
  }

  try {
    const response = await axios.post(
      getTestWebhookUrl(),
      {
        function_name: 'update_confirmation_status',
        parameters: {
          status: 'confirmed',
          contactId: contactId
        }
      },
      {
        headers: { 
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true' // Bypass ngrok interstitial page
        },
        timeout: 10000,
        validateStatus: () => true
      }
    );

    if (response.status === 200) {
      const data = response.data;
      const hasResult = data && (data.result || data.error);
      const isSuccess = data?.result?.success === true;
      
      logTest('update_confirmation_status - Response received', hasResult);
      logTest('update_confirmation_status - Status updated', isSuccess,
              isSuccess ? null : `Response: ${JSON.stringify(data).substring(0, 200)}`);
      
      if (isSuccess) {
        console.log(`   ✅ Status updated to: ${data.result.status}`);
      }
    } else {
      logTest('update_confirmation_status - Response received', false,
              null, `Status: ${response.status}`);
    }
  } catch (error) {
    logTest('update_confirmation_status - Response received', false, error);
  }
}

async function testGetGHLContact() {
  console.log('\n🔍 TESTING: get_ghl_contact');
  console.log('='.repeat(60));

  try {
    const response = await axios.post(
      getTestWebhookUrl(),
      {
        function_name: 'get_ghl_contact',
        parameters: {
          phone: process.env.TEST_PHONE || '+44123456789'
        }
      },
      {
        headers: { 
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true' // Bypass ngrok interstitial page
        },
        timeout: 10000,
        validateStatus: () => true
      }
    );

    if (response.status === 200) {
      const data = response.data;
      const hasResult = data && (data.result !== undefined || data.error);
      
      logTest('get_ghl_contact - Response received', hasResult);
      // May return null if contact doesn't exist, which is valid
      logTest('get_ghl_contact - Function works', hasResult);
    } else {
      logTest('get_ghl_contact - Response received', false,
              null, `Status: ${response.status}`);
    }
  } catch (error) {
    logTest('get_ghl_contact - Response received', false, error);
  }
}

async function testGetAppointmentId() {
  console.log('\n📅 TESTING: get_appointment_id');
  console.log('='.repeat(60));

  try {
    const response = await axios.post(
      getTestWebhookUrl(),
      {
        function_name: 'get_appointment_id',
        parameters: {
          appointmentId: 'test-appointment-id'
        }
      },
      {
        headers: { 
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true' // Bypass ngrok interstitial page
        },
        timeout: 10000,
        validateStatus: () => true
      }
    );

    if (response.status === 200) {
      const data = response.data;
      const hasResult = data && (data.result !== undefined || data.error);
      const isSuccess = data?.result?.success !== undefined;
      
      logTest('get_appointment_id - Response received', hasResult);
      logTest('get_appointment_id - Function works', isSuccess);
    } else {
      logTest('get_appointment_id - Response received', false,
              null, `Status: ${response.status}`);
    }
  } catch (error) {
    logTest('get_appointment_id - Response received', false, error);
  }
}

async function testErrorHandling() {
  console.log('\n⚠️  TESTING ERROR HANDLING');
  console.log('='.repeat(60));

  // Test 1: Missing function name
  try {
    const response = await axios.post(
      getTestWebhookUrl(),
      {},
      {
        headers: { 
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true'
        },
        timeout: 5000,
        validateStatus: () => true
      }
    );

    // Webhook returns 200 with status: 'received' when no function_name (this is correct behavior)
    const isValid = response.status === 200 && response.data && (response.data.status === 'received' || response.data.error);
    logTest('Error handling - Missing function name', isValid,
            isValid ? null : `Status: ${response.status}, Response: ${JSON.stringify(response.data).substring(0, 100)}`);
  } catch (error) {
    logTest('Error handling - Missing function name', false, error);
  }

  // Test 2: Invalid function name
  try {
    const response = await axios.post(
      getTestWebhookUrl(),
      {
        function_name: 'nonexistent_function',
        parameters: {}
      },
      {
        headers: { 
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true'
        },
        timeout: 5000,
        validateStatus: () => true
      }
    );

    const hasError = response.status === 200 && response.data && response.data.error;
    logTest('Error handling - Invalid function name', hasError,
            hasError ? null : `Status: ${response.status}`);
  } catch (error) {
    logTest('Error handling - Invalid function name', false, error);
  }

  // Test 3: Missing required parameters
  try {
    const response = await axios.post(
      getTestWebhookUrl(),
      {
        function_name: 'book_discovery_call',
        parameters: {}
      },
      {
        headers: { 
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true'
        },
        timeout: 5000,
        validateStatus: () => true
      }
    );

    const hasError = response.status === 200 && response.data && response.data.error;
    const isHelpful = hasError && (response.data.error.includes('required') || response.data.error.includes('Missing'));
    logTest('Error handling - Missing parameters', isHelpful,
            isHelpful ? null : `Response: ${JSON.stringify(response.data).substring(0, 100)}`);
  } catch (error) {
    logTest('Error handling - Missing parameters', false, error);
  }
}

async function testDifferentWebhookFormats() {
  console.log('\n📋 TESTING DIFFERENT WEBHOOK FORMATS');
  console.log('='.repeat(60));

  // Test 1: Direct function_name format
  try {
    const response = await axios.post(
      getTestWebhookUrl(),
      {
        function_name: 'check_calendar_availability',
        parameters: {
          startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
        }
      },
      {
        headers: { 
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true' // Bypass ngrok interstitial page
        },
        timeout: 10000,
        validateStatus: () => true
      }
    );

    logTest('Webhook format - Direct function_name', response.status === 200);
  } catch (error) {
    logTest('Webhook format - Direct function_name', false, error);
  }

  // Test 2: With data wrapper
  try {
    const response = await axios.post(
      getTestWebhookUrl(),
      {
        data: {
          function_name: 'check_calendar_availability',
          parameters: {
            startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
          }
        }
      },
      {
        headers: { 
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true' // Bypass ngrok interstitial page
        },
        timeout: 10000,
        validateStatus: () => true
      }
    );

    logTest('Webhook format - With data wrapper', response.status === 200);
  } catch (error) {
    logTest('Webhook format - With data wrapper', false, error);
  }

  // Test 3: With arguments instead of parameters
  try {
    const response = await axios.post(
      getTestWebhookUrl(),
      {
        function_name: 'check_calendar_availability',
        arguments: {
          startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
        }
      },
      {
        headers: { 
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true' // Bypass ngrok interstitial page
        },
        timeout: 10000,
        validateStatus: () => true
      }
    );

    logTest('Webhook format - With arguments', response.status === 200);
  } catch (error) {
    logTest('Webhook format - With arguments', false, error);
  }
}

async function runAllTests() {
  console.log('\n🧪 WEBHOOK ENDPOINT TESTING');
  console.log('='.repeat(60));
  
  const testUrl = getTestWebhookUrl();
  console.log(`Testing webhook endpoint: ${testUrl}`);
  if (WEBHOOK_BASE_URL.includes('ngrok')) {
    console.log(`   ℹ️  Using localhost to avoid ngrok interstitial page`);
    console.log(`   ℹ️  Production URL: ${WEBHOOK_URL}`);
  }
  console.log('');

  const isConnected = await testWebhookConnectivity();
  
  if (!isConnected) {
    console.log('\n⚠️  Server not running. Start server with: npm start');
    process.exit(1);
  }

  try {
    await testCheckCalendarAvailability();
    await testCreateGHLContact();
    await testUpdateConfirmationStatus();
    await testGetGHLContact();
    await testGetAppointmentId();
    await testErrorHandling();
    await testDifferentWebhookFormats();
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
      if (failure.details) console.log(`      Details: ${failure.details}`);
    });
  }

  if (results.failed === 0) {
    console.log('\n🎉 ALL WEBHOOK TESTS PASSED!');
    console.log('✅ Webhook endpoint is working correctly!');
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

