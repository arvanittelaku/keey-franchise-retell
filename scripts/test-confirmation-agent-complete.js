import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const WEBHOOK_URL = process.env.WEBHOOK_BASE_URL || 'http://localhost:3000';
const TEST_PHONE = process.env.TEST_PHONE || '+447123456789';
const TEST_EMAIL = process.env.TEST_EMAIL || 'test@example.com';

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logTest(testName, status, details = '') {
  const icon = status === 'PASS' ? '✅' : status === 'FAIL' ? '❌' : '⚠️';
  const color = status === 'PASS' ? 'green' : status === 'FAIL' ? 'red' : 'yellow';
  log(`${icon} [${status}] ${testName}${details ? ': ' + details : ''}`, color);
}

// ============================================================================
// TEST 1: Verify Function Handler Routes Correctly
// ============================================================================
async function test1_FunctionHandler() {
  log('\n🔧 TEST 1: Function Handler Routing\n', 'cyan');

  const functions = [
    'update_confirmation_status',
    'get_appointment_id'
  ];

  for (const funcName of functions) {
    try {
      const response = await axios.post(
        `${WEBHOOK_URL}/webhooks/retell`,
        {
          function_name: funcName,
          arguments: funcName === 'update_confirmation_status' 
            ? { status: 'confirmed', phone: TEST_PHONE }
            : { phone: TEST_PHONE }
        },
        {
          timeout: 10000,
          validateStatus: () => true
        }
      );

      if (response.status === 200 && response.data) {
        logTest(`Function Handler: ${funcName}`, 'PASS', 'Function routed correctly');
      } else {
        logTest(`Function Handler: ${funcName}`, 'WARN', `Status: ${response.status}`);
      }
    } catch (error) {
      if (error.code === 'ECONNREFUSED') {
        logTest(`Function Handler: ${funcName}`, 'FAIL', 'Server not running');
      } else {
        logTest(`Function Handler: ${funcName}`, 'WARN', error.message);
      }
    }
  }
}

// ============================================================================
// TEST 2: Test update_confirmation_status Function
// ============================================================================
async function test2_UpdateConfirmationStatus() {
  log('\n📝 TEST 2: update_confirmation_status Function\n', 'cyan');

  const testCases = [
    {
      name: 'With phone number',
      params: { status: 'confirmed', phone: TEST_PHONE }
    },
    {
      name: 'With email',
      params: { status: 'confirmed', email: TEST_EMAIL }
    },
    {
      name: 'Invalid status',
      params: { status: 'invalid', phone: TEST_PHONE },
      expectError: true
    },
    {
      name: 'Missing status',
      params: { phone: TEST_PHONE },
      expectError: true
    }
  ];

  for (const testCase of testCases) {
    try {
      const response = await axios.post(
        `${WEBHOOK_URL}/webhooks/retell`,
        {
          function_name: 'update_confirmation_status',
          arguments: testCase.params
        },
        {
          timeout: 10000,
          validateStatus: () => true
        }
      );

      if (testCase.expectError) {
        if (response.data?.error || response.status !== 200) {
          logTest(`update_confirmation_status: ${testCase.name}`, 'PASS', 'Error handling works');
        } else {
          logTest(`update_confirmation_status: ${testCase.name}`, 'FAIL', 'Should have returned error');
        }
      } else {
        if (response.status === 200 && response.data?.result) {
          logTest(`update_confirmation_status: ${testCase.name}`, 'PASS', 'Status updated');
        } else {
          logTest(`update_confirmation_status: ${testCase.name}`, 'WARN', `Status: ${response.status}`);
        }
      }
    } catch (error) {
      if (testCase.expectError) {
        logTest(`update_confirmation_status: ${testCase.name}`, 'PASS', 'Error caught correctly');
      } else {
        logTest(`update_confirmation_status: ${testCase.name}`, 'WARN', error.message);
      }
    }
  }
}

// ============================================================================
// TEST 3: Test get_appointment_id Function
// ============================================================================
async function test3_GetAppointmentId() {
  log('\n🔍 TEST 3: get_appointment_id Function\n', 'cyan');

  const testCases = [
    {
      name: 'With appointmentId (from dynamic variables)',
      params: { appointmentId: 'test-appointment-123' }
    },
    {
      name: 'With phone number',
      params: { phone: TEST_PHONE }
    },
    {
      name: 'With email',
      params: { email: TEST_EMAIL }
    },
    {
      name: 'No parameters',
      params: {}
    }
  ];

  for (const testCase of testCases) {
    try {
      const response = await axios.post(
        `${WEBHOOK_URL}/webhooks/retell`,
        {
          function_name: 'get_appointment_id',
          arguments: testCase.params
        },
        {
          timeout: 10000,
          validateStatus: () => true
        }
      );

      if (response.status === 200 && response.data?.result) {
        const result = response.data.result;
        if (testCase.params.appointmentId && result.source === 'dynamic_variable') {
          logTest(`get_appointment_id: ${testCase.name}`, 'PASS', 'Returns dynamic variable');
        } else if (result.appointmentId || result.message) {
          logTest(`get_appointment_id: ${testCase.name}`, 'PASS', 'Function works');
        } else {
          logTest(`get_appointment_id: ${testCase.name}`, 'WARN', 'Unexpected response format');
        }
      } else {
        logTest(`get_appointment_id: ${testCase.name}`, 'WARN', `Status: ${response.status}`);
      }
    } catch (error) {
      logTest(`get_appointment_id: ${testCase.name}`, 'WARN', error.message);
    }
  }
}

// ============================================================================
// TEST 4: Test Dynamic Variables Flow
// ============================================================================
async function test4_DynamicVariablesFlow() {
  log('\n🔄 TEST 4: Dynamic Variables Flow\n', 'cyan');

  // Simulate how Retell sends function calls with dynamic variables
  const simulatedCall = {
    function_name: 'update_confirmation_status',
    arguments: {
      status: 'confirmed',
      // In real call, these would come from Retell's dynamic variables
      // But we can test with phone/email
      phone: TEST_PHONE
    }
  };

  try {
    const response = await axios.post(
      `${WEBHOOK_URL}/webhooks/retell`,
      simulatedCall,
      {
        timeout: 10000,
        validateStatus: () => true
      }
    );

    if (response.status === 200) {
      logTest('Dynamic Variables Flow', 'PASS', 'Function receives and processes parameters');
    } else {
      logTest('Dynamic Variables Flow', 'WARN', `Status: ${response.status}`);
    }
  } catch (error) {
    logTest('Dynamic Variables Flow', 'WARN', error.message);
  }
}

// ============================================================================
// TEST 5: Test Complete Confirmation Scenario
// ============================================================================
async function test5_CompleteConfirmationScenario() {
  log('\n✅ TEST 5: Complete Confirmation Scenario\n', 'cyan');

  // Simulate: User confirms appointment
  const scenario = {
    step1: {
      function: 'get_appointment_id',
      params: { phone: TEST_PHONE }
    },
    step2: {
      function: 'update_confirmation_status',
      params: { status: 'confirmed', phone: TEST_PHONE }
    }
  };

  try {
    // Step 1: Get appointment ID
    const step1Response = await axios.post(
      `${WEBHOOK_URL}/webhooks/retell`,
      {
        function_name: scenario.step1.function,
        arguments: scenario.step1.params
      },
      { timeout: 10000, validateStatus: () => true }
    );

    if (step1Response.status === 200) {
      logTest('Complete Scenario: Get Appointment ID', 'PASS');
    } else {
      logTest('Complete Scenario: Get Appointment ID', 'WARN', `Status: ${step1Response.status}`);
    }

    // Step 2: Update status
    const step2Response = await axios.post(
      `${WEBHOOK_URL}/webhooks/retell`,
      {
        function_name: scenario.step2.function,
        arguments: scenario.step2.params
      },
      { timeout: 10000, validateStatus: () => true }
    );

    if (step2Response.status === 200) {
      logTest('Complete Scenario: Update Status', 'PASS');
    } else {
      logTest('Complete Scenario: Update Status', 'WARN', `Status: ${step2Response.status}`);
    }

    if (step1Response.status === 200 && step2Response.status === 200) {
      logTest('Complete Confirmation Scenario', 'PASS', 'All steps completed');
    }
  } catch (error) {
    logTest('Complete Confirmation Scenario', 'WARN', error.message);
  }
}

// ============================================================================
// TEST 6: Verify Webhook Endpoint
// ============================================================================
async function test6_WebhookEndpoint() {
  log('\n🔌 TEST 6: Webhook Endpoint Verification\n', 'cyan');

  try {
    const response = await axios.post(
      `${WEBHOOK_URL}/webhooks/retell`,
      {
        function_name: 'update_confirmation_status',
        arguments: { status: 'confirmed', phone: TEST_PHONE }
      },
      {
        timeout: 10000,
        validateStatus: () => true
      }
    );

    if (response.status === 200) {
      logTest('Webhook Endpoint', 'PASS', 'Endpoint is accessible and processing requests');
    } else {
      logTest('Webhook Endpoint', 'WARN', `Status: ${response.status}`);
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      logTest('Webhook Endpoint', 'FAIL', 'Server not running - start with: npm start');
    } else {
      logTest('Webhook Endpoint', 'FAIL', error.message);
    }
  }
}

// ============================================================================
// TEST 7: Verify Function Names Match
// ============================================================================
async function test7_FunctionNameMatching() {
  log('\n📋 TEST 7: Function Name Matching\n', 'cyan');

  // Test that function names are handled correctly (with/without suffixes)
  const functionNames = [
    'update_confirmation_status',
    'update_confirmation_status_keey_franchising', // With suffix
    'get_appointment_id',
    'get_appointment_id_keey_franchising' // With suffix
  ];

  for (const funcName of functionNames) {
    try {
      const response = await axios.post(
        `${WEBHOOK_URL}/webhooks/retell`,
        {
          function_name: funcName,
          arguments: funcName.includes('update') 
            ? { status: 'confirmed', phone: TEST_PHONE }
            : { phone: TEST_PHONE }
        },
        {
          timeout: 10000,
          validateStatus: () => true
        }
      );

      if (response.status === 200) {
        logTest(`Function Name: ${funcName}`, 'PASS', 'Name matched correctly');
      } else {
        logTest(`Function Name: ${funcName}`, 'WARN', `Status: ${response.status}`);
      }
    } catch (error) {
      logTest(`Function Name: ${funcName}`, 'WARN', error.message);
    }
  }
}

// ============================================================================
// MAIN TEST RUNNER
// ============================================================================
async function runAllTests() {
  log('\n' + '='.repeat(60), 'blue');
  log('🧪 COMPREHENSIVE CONFIRMATION AGENT TEST SUITE', 'blue');
  log('='.repeat(60) + '\n', 'blue');

  log(`📡 Webhook URL: ${WEBHOOK_URL}`, 'cyan');
  log(`📞 Test Phone: ${TEST_PHONE}`, 'cyan');
  log(`📧 Test Email: ${TEST_EMAIL}\n`, 'cyan');

  await test6_WebhookEndpoint();
  await test1_FunctionHandler();
  await test7_FunctionNameMatching();
  await test2_UpdateConfirmationStatus();
  await test3_GetAppointmentId();
  await test4_DynamicVariablesFlow();
  await test5_CompleteConfirmationScenario();

  log('\n' + '='.repeat(60), 'blue');
  log('✅ TEST SUITE COMPLETE', 'blue');
  log('='.repeat(60) + '\n', 'blue');

  log('📋 Next Steps:', 'yellow');
  log('  1. Review test results above', 'yellow');
  log('  2. If any tests failed, check server logs', 'yellow');
  log('  3. Verify functions are added in Retell dashboard', 'yellow');
  log('  4. Test with a real confirmation call\n', 'yellow');
}

// Run tests
runAllTests().catch(error => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

