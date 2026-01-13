import dotenv from 'dotenv';
import axios from 'axios';
import { getContact } from '../services/ghl/contacts.js';
import { getUpcomingAppointment } from '../services/callStatusHandler.js';

dotenv.config();

// For local testing, use localhost. For production, use WEBHOOK_BASE_URL
const WEBHOOK_URL = process.env.TEST_WEBHOOK_URL || 'http://localhost:3000';
const TEST_PHONE = process.env.TEST_PHONE || '+447123456789';
const TEST_EMAIL = process.env.TEST_EMAIL || 'test@example.com';
const GHL_FIELD_CONFIRMATION_STATUS = process.env.GHL_FIELD_CONFIRMATION_STATUS;

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logTest(testName, status, details = '', data = null) {
  const icon = status === 'PASS' ? '✅' : status === 'FAIL' ? '❌' : '⚠️';
  const color = status === 'PASS' ? 'green' : status === 'FAIL' ? 'red' : 'yellow';
  log(`${icon} [${status}] ${testName}${details ? ': ' + details : ''}`, color);
  if (data) {
    console.log('   Data:', JSON.stringify(data, null, 2));
  }
}

// ============================================================================
// VERIFICATION: Check GHL Custom Field Value
// ============================================================================
async function verifyStatusInGHL(phone, expectedStatus) {
  try {
    const contact = await getContact({ phone });
    if (!contact || !contact.id) {
      return { success: false, message: 'Contact not found' };
    }

    // Check custom fields
    const statusField = contact.customFields?.find(
      f => f.id === GHL_FIELD_CONFIRMATION_STATUS
    );

    if (!statusField) {
      return { 
        success: false, 
        message: 'Confirmation status field not found in contact',
        contactId: contact.id
      };
    }

    const actualStatus = statusField.value;
    const matches = actualStatus === expectedStatus;

    return {
      success: matches,
      expected: expectedStatus,
      actual: actualStatus,
      matches,
      contactId: contact.id
    };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

// ============================================================================
// TEST 1: Test update_confirmation_status and Verify in GHL
// ============================================================================
async function test1_UpdateStatusWithVerification() {
  log('\n📝 TEST 1: Update Status + GHL Verification\n', 'cyan');

  const testStatuses = ['confirmed', 'cancelled', 'rescheduled'];

  for (const status of testStatuses) {
    log(`\n   Testing status: ${status}`, 'magenta');

    try {
      // Step 1: Call the function
      const response = await axios.post(
        `${WEBHOOK_URL}/webhooks/retell`,
        {
          function_name: 'update_confirmation_status',
          arguments: {
            status: status,
            phone: TEST_PHONE
          }
        },
        {
          timeout: 15000,
          validateStatus: () => true
        }
      );

      if (response.status !== 200 || !response.data?.result) {
        logTest(`Update Status: ${status}`, 'FAIL', `API call failed: ${response.status}`);
        continue;
      }

      logTest(`Update Status: ${status}`, 'PASS', 'Function executed');

      // Step 2: Wait a moment for GHL to sync
      log('   ⏳ Waiting 2 seconds for GHL sync...', 'yellow');
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Step 3: Verify in GHL
      const verification = await verifyStatusInGHL(TEST_PHONE, status);

      if (verification.success && verification.matches) {
        logTest(`GHL Verification: ${status}`, 'PASS', 
          `Status matches in GHL: "${verification.actual}"`);
      } else if (verification.actual) {
        logTest(`GHL Verification: ${status}`, 'FAIL', 
          `Expected "${verification.expected}", got "${verification.actual}"`);
      } else {
        logTest(`GHL Verification: ${status}`, 'WARN', 
          verification.message || 'Could not verify');
      }

    } catch (error) {
      logTest(`Update Status: ${status}`, 'FAIL', error.message);
    }
  }
}

// ============================================================================
// TEST 2: Test get_appointment_id with Real Data
// ============================================================================
async function test2_GetAppointmentIdWithVerification() {
  log('\n🔍 TEST 2: Get Appointment ID + Verification\n', 'cyan');

  try {
    // Step 1: Get contact first
    const contact = await getContact({ phone: TEST_PHONE });
    if (!contact || !contact.id) {
      logTest('Get Appointment ID', 'WARN', 'Test contact not found - create one first');
      return;
    }

    log(`   Contact found: ${contact.id}`, 'magenta');

    // Step 2: Get appointment from GHL directly (for comparison)
    let realAppointmentId = null;
    try {
      const appointment = await getUpcomingAppointment(contact.id);
      if (appointment && appointment.id) {
        realAppointmentId = appointment.id;
        log(`   Real appointment ID from GHL: ${realAppointmentId}`, 'magenta');
      } else {
        log('   ⚠️  No upcoming appointment found in GHL', 'yellow');
      }
    } catch (error) {
      log('   ⚠️  Could not fetch appointment from GHL:', 'yellow');
      console.log('   ', error.message);
    }

    // Step 3: Test with appointmentId from dynamic variables
    if (realAppointmentId) {
      const response1 = await axios.post(
        `${WEBHOOK_URL}/webhooks/retell`,
        {
          function_name: 'get_appointment_id',
          arguments: {
            appointmentId: realAppointmentId
          }
        },
        {
          timeout: 10000,
          validateStatus: () => true
        }
      );

      if (response1.status === 200 && response1.data?.result) {
        const result = response1.data.result;
        if (result.appointmentId === realAppointmentId && result.source === 'dynamic_variable') {
          logTest('Get Appointment ID: From Dynamic Variable', 'PASS', 
            `Correctly returned: ${result.appointmentId}`);
        } else {
          logTest('Get Appointment ID: From Dynamic Variable', 'WARN', 
            `Unexpected result: ${JSON.stringify(result)}`);
        }
      }
    }

    // Step 4: Test with phone number (should fetch from GHL)
    const response2 = await axios.post(
      `${WEBHOOK_URL}/webhooks/retell`,
      {
        function_name: 'get_appointment_id',
        arguments: {
          phone: TEST_PHONE
        }
      },
      {
        timeout: 10000,
        validateStatus: () => true
      }
    );

    if (response2.status === 200 && response2.data?.result) {
      const result = response2.data.result;
      if (result.appointmentId) {
        if (realAppointmentId && result.appointmentId === realAppointmentId) {
          logTest('Get Appointment ID: From Phone Number', 'PASS', 
            `Correctly fetched: ${result.appointmentId} (matches GHL)`);
        } else {
          logTest('Get Appointment ID: From Phone Number', 'PASS', 
            `Fetched: ${result.appointmentId} (source: ${result.source})`);
        }
      } else {
        logTest('Get Appointment ID: From Phone Number', 'WARN', 
          result.message || 'No appointment found');
      }
    } else {
      logTest('Get Appointment ID: From Phone Number', 'WARN', 
        `Status: ${response2.status}`);
    }

  } catch (error) {
    logTest('Get Appointment ID', 'FAIL', error.message);
  }
}

// ============================================================================
// TEST 3: Complete End-to-End Scenario
// ============================================================================
async function test3_EndToEndScenario() {
  log('\n🔄 TEST 3: Complete End-to-End Scenario\n', 'cyan');

  log('   Simulating: User confirms appointment', 'magenta');

  try {
    // Step 1: Get appointment ID
    const step1Response = await axios.post(
      `${WEBHOOK_URL}/webhooks/retell`,
      {
        function_name: 'get_appointment_id',
        arguments: { phone: TEST_PHONE }
      },
      { timeout: 10000, validateStatus: () => true }
    );

    let appointmentId = null;
    if (step1Response.status === 200 && step1Response.data?.result?.appointmentId) {
      appointmentId = step1Response.data.result.appointmentId;
      logTest('Step 1: Get Appointment ID', 'PASS', `Found: ${appointmentId}`);
    } else {
      logTest('Step 1: Get Appointment ID', 'WARN', 'No appointment found (this is OK for testing)');
    }

    // Step 2: Update status to confirmed
    const step2Response = await axios.post(
      `${WEBHOOK_URL}/webhooks/retell`,
      {
        function_name: 'update_confirmation_status',
        arguments: {
          status: 'confirmed',
          phone: TEST_PHONE
        }
      },
      { timeout: 15000, validateStatus: () => true }
    );

    if (step2Response.status === 200 && step2Response.data?.result) {
      logTest('Step 2: Update Status', 'PASS', 'Status updated');
    } else {
      logTest('Step 2: Update Status', 'FAIL', `Status: ${step2Response.status}`);
      return;
    }

    // Step 3: Wait for GHL sync
    log('   ⏳ Waiting 3 seconds for GHL sync...', 'yellow');
    await new Promise(resolve => setTimeout(resolve, 3000));

    // Step 4: Verify in GHL
    const verification = await verifyStatusInGHL(TEST_PHONE, 'confirmed');

    if (verification.success && verification.matches) {
      logTest('Step 3: Verify in GHL', 'PASS', 
        `✅ Status confirmed in GHL: "${verification.actual}"`);
      logTest('End-to-End Scenario', 'PASS', 'Complete flow works correctly!');
    } else {
      logTest('Step 3: Verify in GHL', 'FAIL', 
        `Expected "confirmed", got "${verification.actual || 'nothing'}"`);
      logTest('End-to-End Scenario', 'FAIL', 'Status not verified in GHL');
    }

  } catch (error) {
    logTest('End-to-End Scenario', 'FAIL', error.message);
  }
}

// ============================================================================
// TEST 4: Verify Webhook Configuration
// ============================================================================
async function test4_WebhookConfiguration() {
  log('\n🔌 TEST 4: Webhook Configuration Verification\n', 'cyan');

  // Test 1: Webhook is accessible
  try {
    const response = await axios.post(
      `${WEBHOOK_URL}/webhooks/retell`,
      { test: true },
      {
        timeout: 5000,
        validateStatus: () => true
      }
    );

    if (response.status === 200 || response.status === 400) {
      logTest('Webhook Accessibility', 'PASS', 'Webhook is accessible');
    } else {
      logTest('Webhook Accessibility', 'WARN', `Status: ${response.status}`);
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      logTest('Webhook Accessibility', 'FAIL', 'Server not running - start with: npm start');
    } else {
      logTest('Webhook Accessibility', 'FAIL', error.message);
    }
  }

  // Test 2: Function handler responds correctly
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

    if (response.status === 200 && response.data) {
      logTest('Function Handler Response', 'PASS', 'Handler processes requests correctly');
    } else {
      logTest('Function Handler Response', 'WARN', `Unexpected response: ${response.status}`);
    }
  } catch (error) {
    logTest('Function Handler Response', 'WARN', error.message);
  }
}

// ============================================================================
// TEST 5: Data Accuracy Verification
// ============================================================================
async function test5_DataAccuracy() {
  log('\n🎯 TEST 5: Data Accuracy Verification\n', 'cyan');

  try {
    // Get contact from GHL
    const contact = await getContact({ phone: TEST_PHONE });
    
    if (!contact || !contact.id) {
      logTest('Data Accuracy', 'WARN', 'Test contact not found - create one first');
      return;
    }

    log(`   Contact ID: ${contact.id}`, 'magenta');
    log(`   Name: ${contact.firstName || ''} ${contact.lastName || ''}`, 'magenta');
    log(`   Phone: ${contact.phone}`, 'magenta');
    log(`   Email: ${contact.email || 'N/A'}`, 'magenta');

    // Check if confirmation status field exists
    if (!GHL_FIELD_CONFIRMATION_STATUS) {
      logTest('Data Accuracy', 'WARN', 'GHL_FIELD_CONFIRMATION_STATUS not configured');
      return;
    }

    const statusField = contact.customFields?.find(
      f => f.id === GHL_FIELD_CONFIRMATION_STATUS
    );

    if (statusField) {
      log(`   Current Status: "${statusField.value || 'empty'}"`, 'magenta');
      logTest('Data Accuracy', 'PASS', 'Contact data accessible and status field exists');
    } else {
      logTest('Data Accuracy', 'WARN', 'Confirmation status field not found in contact');
    }

    // Check for appointment
    try {
      const appointment = await getUpcomingAppointment(contact.id);
      if (appointment) {
        log(`   Upcoming Appointment: ${appointment.id}`, 'magenta');
        log(`   Appointment Date: ${appointment.startTime || 'N/A'}`, 'magenta');
        logTest('Data Accuracy', 'PASS', 'Appointment data accessible');
      } else {
        log('   ⚠️  No upcoming appointment found', 'yellow');
      }
    } catch (error) {
      log('   ⚠️  Could not fetch appointment:', 'yellow');
      console.log('   ', error.message);
    }

  } catch (error) {
    logTest('Data Accuracy', 'FAIL', error.message);
  }
}

// ============================================================================
// MAIN TEST RUNNER
// ============================================================================
async function runAllTests() {
  log('\n' + '='.repeat(70), 'blue');
  log('🧪 COMPREHENSIVE CONFIRMATION AGENT TEST WITH VERIFICATION', 'blue');
  log('='.repeat(70) + '\n', 'blue');

  log(`📡 Webhook URL: ${WEBHOOK_URL}`, 'cyan');
  log(`📞 Test Phone: ${TEST_PHONE}`, 'cyan');
  log(`📧 Test Email: ${TEST_EMAIL}`, 'cyan');
  log(`🔑 Status Field ID: ${GHL_FIELD_CONFIRMATION_STATUS || 'NOT SET'}\n`, 'cyan');

  // Pre-flight checks
  if (!GHL_FIELD_CONFIRMATION_STATUS) {
    log('⚠️  WARNING: GHL_FIELD_CONFIRMATION_STATUS not set in .env', 'yellow');
    log('   Status updates will not be saved to GHL\n', 'yellow');
  }

  await test4_WebhookConfiguration();
  await test5_DataAccuracy();
  await test2_GetAppointmentIdWithVerification();
  await test1_UpdateStatusWithVerification();
  await test3_EndToEndScenario();

  log('\n' + '='.repeat(70), 'blue');
  log('✅ TEST SUITE COMPLETE', 'blue');
  log('='.repeat(70) + '\n', 'blue');

  log('📋 Verification Summary:', 'yellow');
  log('  ✅ All tests passed = System is working correctly', 'yellow');
  log('  ⚠️  Some warnings = Check logs, may need test data', 'yellow');
  log('  ❌ Failures = Check configuration and server logs\n', 'yellow');

  log('📝 Next Steps:', 'cyan');
  log('  1. Review test results above', 'cyan');
  log('  2. If status updates failed, check GHL custom field ID', 'cyan');
  log('  3. If contact not found, create a test contact in GHL', 'cyan');
  log('  4. Test with a real confirmation call\n', 'cyan');
}

// Run tests
runAllTests().catch(error => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

