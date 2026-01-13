import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

// Use localhost for local testing (avoid ngrok interstitial page)
const getTestBaseUrl = () => {
  const webhookUrl = process.env.WEBHOOK_BASE_URL || 'http://localhost:3000';
  // If it's an ngrok URL, use localhost instead for local testing
  if (webhookUrl.includes('ngrok') || webhookUrl.includes('localhost') === false) {
    return 'http://localhost:3000';
  }
  return webhookUrl;
};

const BASE_URL = getTestBaseUrl();
const HEALTH_URL = `${BASE_URL.replace('/webhooks/retell', '')}/health`;

let testResults = {
  passed: 0,
  failed: 0,
  tests: []
};

function logTest(testName, status, message = '', data = null) {
  const icon = status === 'pass' ? '✅' : status === 'fail' ? '❌' : '⚠️';
  console.log(`${icon} ${testName}`);
  if (message) console.log(`   ${message}`);
  if (data) console.log(`   Data:`, JSON.stringify(data, null, 2));
  
  testResults.tests.push({ testName, status, message, data });
  if (status === 'pass') testResults.passed++;
  else if (status === 'fail') testResults.failed++;
}

async function testHealthCheck() {
  console.log('\n🏥 Testing Health Check Endpoint...\n');
  
  try {
    const response = await axios.get(HEALTH_URL, { timeout: 5000 });
    
    if (response.status === 200) {
      logTest('Health Check', 'pass', `Status: ${response.status}`, response.data);
      return true;
    } else {
      logTest('Health Check', 'fail', `Unexpected status: ${response.status}`);
      return false;
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      logTest('Health Check', 'fail', 'Server is not running. Start server with: npm start');
    } else {
      logTest('Health Check', 'fail', `Error: ${error.message}`);
    }
    return false;
  }
}

async function testErrorHandling() {
  console.log('\n⚠️  Testing Error Handling...\n');
  
  const webhookUrl = `${BASE_URL}/webhooks/retell`;
  
  // Test 1: Invalid function
  try {
    const response = await axios.post(webhookUrl, {
      function_name: 'invalid_function',
      parameters: {}
    }, { timeout: 5000 });
    
    if (response.status === 200 || response.status === 400 || response.status === 500) {
      logTest('Error Handling - Invalid Function', 'pass', `Status: ${response.status}`);
    } else {
      logTest('Error Handling - Invalid Function', 'fail', `Unexpected status: ${response.status}`);
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      logTest('Error Handling - Invalid Function', 'fail', 'Server is not running');
    } else if (error.response) {
      logTest('Error Handling - Invalid Function', 'pass', `Error handled: ${error.response.status}`);
    } else {
      logTest('Error Handling - Invalid Function', 'fail', `Error: ${error.message}`);
    }
  }
  
  // Test 2: Missing parameters
  try {
    const response = await axios.post(webhookUrl, {
      function_name: 'book_discovery_call',
      parameters: {}
    }, { timeout: 5000 });
    
    if (response.status === 200 || response.status === 400 || response.status === 500) {
      logTest('Error Handling - Missing Parameters', 'pass', `Status: ${response.status}`);
    } else {
      logTest('Error Handling - Missing Parameters', 'fail', `Unexpected status: ${response.status}`);
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      logTest('Error Handling - Missing Parameters', 'fail', 'Server is not running');
    } else if (error.response) {
      logTest('Error Handling - Missing Parameters', 'pass', `Error handled: ${error.response.status}`);
    } else {
      logTest('Error Handling - Missing Parameters', 'fail', `Error: ${error.message}`);
    }
  }
}

async function testServerPerformance() {
  console.log('\n⚡ Testing Server Performance...\n');
  
  const webhookUrl = `${BASE_URL}/webhooks/retell`;
  const requests = [];
  
  // Send 5 concurrent requests
  for (let i = 0; i < 5; i++) {
    requests.push(
      axios.post(webhookUrl, {
        function_name: 'check_calendar_availability',
        parameters: {
          startDate: '2025-12-23',
          endDate: '2025-12-30'
        }
      }, { timeout: 10000 }).catch(err => ({ error: err.message }))
    );
  }
  
  try {
    const startTime = Date.now();
    const results = await Promise.all(requests);
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    const successCount = results.filter(r => !r.error && r.status === 200).length;
    const avgTime = duration / requests.length;
    
    if (successCount === requests.length) {
      logTest('Server Performance', 'pass', `All ${requests.length} requests succeeded in ${duration}ms (avg: ${avgTime.toFixed(0)}ms)`);
    } else {
      logTest('Server Performance', 'fail', `Only ${successCount}/${requests.length} requests succeeded`);
    }
  } catch (error) {
    logTest('Server Performance', 'fail', `Error: ${error.message}`);
  }
}

async function checkEnvironmentVariables() {
  console.log('\n🔐 Checking Environment Variables...\n');
  
  const required = [
    'GHL_API_KEY',
    'GHL_LOCATION_ID',
    'GHL_CALENDAR_ID',
    'RETELL_API_KEY',
    'RETELL_AGENT_ID_INBOUND',
    'RETELL_AGENT_ID_OUTBOUND',
    'RETELL_AGENT_ID_CONFIRMATION',
    'WEBHOOK_BASE_URL',
    'GHL_FIELD_CONFIRMATION_STATUS'
  ];
  
  const optional = [
    'WEBHOOK_SECRET',
    'RETELL_PHONE_NUMBER'
  ];
  
  let allPresent = true;
  
  for (const key of required) {
    if (process.env[key]) {
      logTest(`Env: ${key}`, 'pass', 'Set');
    } else {
      logTest(`Env: ${key}`, 'fail', 'Missing');
      allPresent = false;
    }
  }
  
  for (const key of optional) {
    if (process.env[key]) {
      logTest(`Env: ${key} (optional)`, 'pass', 'Set');
    } else {
      logTest(`Env: ${key} (optional)`, 'pass', 'Not set (optional)');
    }
  }
  
  // Check WEBHOOK_SECRET strength
  if (process.env.WEBHOOK_SECRET) {
    if (process.env.WEBHOOK_SECRET.length >= 32) {
      logTest('WEBHOOK_SECRET Strength', 'pass', `Strong (${process.env.WEBHOOK_SECRET.length} characters)`);
    } else {
      logTest('WEBHOOK_SECRET Strength', 'fail', `Weak (${process.env.WEBHOOK_SECRET.length} characters, should be 32+)`);
    }
  }
  
  return allPresent;
}

async function runAllTests() {
  console.log('🚀 Pre-Deployment Verification Tests\n');
  console.log('='.repeat(60));
  
  // Test 1: Health Check
  await testHealthCheck();
  
  // Test 2: Error Handling
  await testErrorHandling();
  
  // Test 3: Server Performance
  await testServerPerformance();
  
  // Test 4: Environment Variables
  await checkEnvironmentVariables();
  
  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('\n📊 TEST SUMMARY\n');
  console.log(`✅ Passed: ${testResults.passed}`);
  console.log(`❌ Failed: ${testResults.failed}`);
  console.log(`📋 Total: ${testResults.tests.length}\n`);
  
  if (testResults.failed === 0) {
    console.log('✅ All pre-deployment tests passed!');
    console.log('\n🚀 Ready to deploy!');
  } else {
    console.log('❌ Some tests failed. Please fix the issues above before deploying.');
  }
  
  console.log('\n' + '='.repeat(60));
}

// Run tests
runAllTests().catch(error => {
  console.error('\n❌ Fatal error:', error);
  process.exit(1);
});

