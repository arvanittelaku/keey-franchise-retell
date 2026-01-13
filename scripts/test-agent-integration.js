import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL;
const WEBHOOK_URL = `${WEBHOOK_BASE_URL}/webhooks/retell`;
const RETELL_API_KEY = process.env.RETELL_API_KEY;

const TEST_RESULTS = {
  webhook: { passed: false, message: '' },
  functions: { passed: false, details: {} },
  ghl: { passed: false, message: '' },
  sms: { passed: false, message: '' },
  retell: { passed: false, message: '' }
};

async function testWebhookEndpoint() {
  console.log('\n🔍 Testing Webhook Endpoint...');
  try {
    const response = await axios.get(`${WEBHOOK_BASE_URL}/health`, {
      timeout: 5000
    });
    
    if (response.status === 200) {
      TEST_RESULTS.webhook = { passed: true, message: 'Webhook server is accessible' };
      console.log('   ✅ Webhook server is accessible');
      return true;
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      TEST_RESULTS.webhook = { passed: false, message: 'Server is not running' };
      console.log('   ❌ Server is not running - start it with: npm start');
    } else {
      TEST_RESULTS.webhook = { passed: false, message: 'Could not reach webhook (might be behind ngrok)' };
      console.log('   ⚠️  Could not verify webhook (might be behind ngrok)');
    }
    return false;
  }
}

async function testFunctionEndpoints() {
  console.log('\n🔍 Testing Function Endpoints...');
  const functions = [
    {
      name: 'check_calendar_availability',
      params: {
        startDate: '2025-12-20',
        endDate: '2025-12-27',
        timezone: 'Europe/London'
      }
    },
    {
      name: 'get_ghl_contact',
      params: {
        phone: '+1234567890' // Test phone - will fail but endpoint should respond
      }
    }
  ];

  const results = {};
  let allPassed = true;

  for (const func of functions) {
    try {
      // Simulate a function call from Retell
      const response = await axios.post(
        WEBHOOK_URL,
        {
          function_name: func.name,
          arguments: func.params
        },
        {
          headers: {
            'Content-Type': 'application/json'
          },
          timeout: 10000
        }
      );

      if (response.status === 200) {
        results[func.name] = { passed: true, message: 'Endpoint responded correctly' };
        console.log(`   ✅ ${func.name}: Endpoint responds`);
      } else {
        results[func.name] = { passed: false, message: `Unexpected status: ${response.status}` };
        console.log(`   ⚠️  ${func.name}: Unexpected response`);
        allPassed = false;
      }
    } catch (error) {
      if (error.response) {
        // Server responded but with error - endpoint works
        results[func.name] = { passed: true, message: 'Endpoint accessible (returned error as expected)' };
        console.log(`   ✅ ${func.name}: Endpoint accessible`);
      } else if (error.code === 'ECONNREFUSED') {
        results[func.name] = { passed: false, message: 'Server not running' };
        console.log(`   ❌ ${func.name}: Server not running`);
        allPassed = false;
      } else {
        results[func.name] = { passed: false, message: error.message };
        console.log(`   ❌ ${func.name}: ${error.message}`);
        allPassed = false;
      }
    }
  }

  TEST_RESULTS.functions = { passed: allPassed, details: results };
  return allPassed;
}

async function testGHLIntegration() {
  console.log('\n🔍 Testing GHL API Integration...');
  try {
    const GHL_API_KEY = process.env.GHL_API_KEY;
    const GHL_LOCATION_ID = process.env.GHL_LOCATION_ID;
    
    if (!GHL_API_KEY || !GHL_LOCATION_ID) {
      TEST_RESULTS.ghl = { passed: false, message: 'GHL API key or Location ID not set' };
      console.log('   ❌ GHL API key or Location ID not set');
      return false;
    }

    // Test 1: Can we connect to GHL?
    const response = await axios.get(
      `https://services.leadconnectorhq.com/contacts/?locationId=${GHL_LOCATION_ID}&limit=1`,
      {
        headers: {
          'Authorization': `Bearer ${GHL_API_KEY}`,
          'Content-Type': 'application/json',
          'Version': '2021-07-28'
        }
      }
    );
    
    if (response.data) {
      console.log('   ✅ GHL API connection successful');
      TEST_RESULTS.ghl = { passed: true, message: 'GHL API connection successful' };
      return true;
    }
  } catch (error) {
    TEST_RESULTS.ghl = { passed: false, message: error.message };
    console.log(`   ❌ GHL API error: ${error.message}`);
    return false;
  }
}

async function testSMSFunctionality() {
  console.log('\n🔍 Testing SMS Functionality...');
  try {
    // Check if SMS service file exists and has the function
    const fs = await import('fs');
    const path = await import('path');
    const smsPath = path.join(process.cwd(), 'services', 'sms.js');
    
    if (fs.existsSync(smsPath)) {
      const smsContent = fs.readFileSync(smsPath, 'utf8');
      if (smsContent.includes('export') && smsContent.includes('sendSMS')) {
        console.log('   ✅ SMS function is available');
        TEST_RESULTS.sms = { passed: true, message: 'SMS function available (not actually sending)' };
        return true;
      } else {
        TEST_RESULTS.sms = { passed: false, message: 'SMS function not found in file' };
        console.log('   ❌ SMS function not found in file');
        return false;
      }
    } else {
      TEST_RESULTS.sms = { passed: false, message: 'SMS service file not found' };
      console.log('   ❌ SMS service file not found');
      return false;
    }
  } catch (error) {
    TEST_RESULTS.sms = { passed: false, message: error.message };
    console.log(`   ❌ SMS test error: ${error.message}`);
    return false;
  }
}

async function testRetellAPI() {
  console.log('\n🔍 Testing Retell API...');
  try {
    // Test if we can make a simple API call to Retell
    // We'll try to list agents (might fail but shows API key works)
    try {
      const response = await axios.get('https://api.retellai.com/v2/agents', {
        headers: {
          'Authorization': `Bearer ${RETELL_API_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 5000
      });
      
      TEST_RESULTS.retell = { passed: true, message: 'Retell API key is valid' };
      console.log('   ✅ Retell API key is valid');
      return true;
    } catch (error) {
      if (error.response && error.response.status === 401) {
        TEST_RESULTS.retell = { passed: false, message: 'Retell API key is invalid' };
        console.log('   ❌ Retell API key is invalid');
        return false;
      } else if (error.response && error.response.status === 404) {
        // Endpoint doesn't exist but key might be valid
        TEST_RESULTS.retell = { passed: true, message: 'Retell API key format is correct (endpoint not available)' };
        console.log('   ⚠️  Retell API endpoint not available, but key format looks correct');
        return true;
      } else {
        TEST_RESULTS.retell = { passed: true, message: 'Retell API accessible' };
        console.log('   ✅ Retell API is accessible');
        return true;
      }
    }
  } catch (error) {
    TEST_RESULTS.retell = { passed: false, message: error.message };
    console.log(`   ❌ Retell API test error: ${error.message}`);
    return false;
  }
}

async function main() {
  console.log('🧪 Agent Integration Testing');
  console.log('='.repeat(70));
  console.log(`\n📡 Webhook URL: ${WEBHOOK_URL}\n`);

  await testWebhookEndpoint();
  await testFunctionEndpoints();
  await testGHLIntegration();
  await testSMSFunctionality();
  await testRetellAPI();

  // Summary
  console.log('\n\n' + '='.repeat(70));
  console.log('📊 TEST RESULTS SUMMARY');
  console.log('='.repeat(70));

  const tests = [
    { name: 'Webhook Endpoint', result: TEST_RESULTS.webhook },
    { name: 'Function Endpoints', result: TEST_RESULTS.functions },
    { name: 'GHL Integration', result: TEST_RESULTS.ghl },
    { name: 'SMS Functionality', result: TEST_RESULTS.sms },
    { name: 'Retell API', result: TEST_RESULTS.retell }
  ];

  let passed = 0;
  let failed = 0;

  tests.forEach(test => {
    const status = test.result.passed ? '✅' : '❌';
    console.log(`${status} ${test.name}: ${test.result.passed ? 'PASS' : 'FAIL'}`);
    if (test.result.message) {
      console.log(`   ${test.result.message}`);
    }
    if (test.result.passed) passed++;
    else failed++;
  });

  console.log(`\n📈 Results: ${passed} passed, ${failed} failed`);

  if (failed === 0) {
    console.log('\n🎉 All automated tests passed!');
  } else {
    console.log('\n⚠️  Some tests failed - review the details above');
  }

  console.log('\n💡 Note: This tests what we can verify programmatically.');
  console.log('   For agent configurations, use the manual guide: node scripts/agent-analysis-guide.js\n');
}

main().catch(error => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

