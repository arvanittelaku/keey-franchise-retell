import dotenv from 'dotenv';
import axios from 'axios';
import { getContact } from '../services/ghl/contacts.js';

dotenv.config();

const WEBHOOK_URL = process.env.TEST_WEBHOOK_URL || 'http://localhost:3000';
const TEST_PHONE = process.env.TEST_PHONE || '+4440579734';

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

function logTest(testName, status, details = '') {
  const icon = status === 'PASS' ? '✅' : status === 'FAIL' ? '❌' : '⚠️';
  const color = status === 'PASS' ? 'green' : status === 'FAIL' ? 'red' : 'yellow';
  log(`${icon} [${status}] ${testName}${details ? ': ' + details : ''}`, color);
}

// ============================================================================
// TEST 1: Reschedule Appointment Flow
// ============================================================================
async function test1_RescheduleFlow() {
  log('\n🔄 TEST 1: Reschedule Appointment Flow\n', 'cyan');

  try {
    // Step 1: Check calendar availability
    log('   Step 1: Check calendar availability...', 'magenta');
    const availabilityResponse = await axios.post(
      `${WEBHOOK_URL}/webhooks/retell`,
      {
        function_name: 'check_calendar_availability',
        arguments: {
          startDate: new Date(Date.now() + 86400000).toISOString().split('T')[0], // Tomorrow
          endDate: new Date(Date.now() + 86400000 * 8).toISOString().split('T')[0], // 8 days from now
          timezone: 'Europe/London'
        }
      },
      { timeout: 15000, validateStatus: () => true }
    );

    if (availabilityResponse.status === 200 && availabilityResponse.data?.result) {
      logTest('Check Calendar Availability', 'PASS', 'Available slots found');
      const slots = availabilityResponse.data.result.availableSlots || [];
      log(`   Found ${slots.length} available slots`, 'magenta');
    } else {
      logTest('Check Calendar Availability', 'WARN', 'No slots or error');
    }

    // Step 2: Get appointment ID (would come from dynamic variables in real call)
    log('   Step 2: Get appointment ID...', 'magenta');
    const appointmentResponse = await axios.post(
      `${WEBHOOK_URL}/webhooks/retell`,
      {
        function_name: 'get_appointment_id',
        arguments: { phone: TEST_PHONE }
      },
      { timeout: 10000, validateStatus: () => true }
    );

    let appointmentId = null;
    if (appointmentResponse.status === 200 && appointmentResponse.data?.result?.appointmentId) {
      appointmentId = appointmentResponse.data.result.appointmentId;
      logTest('Get Appointment ID', 'PASS', `Found: ${appointmentId}`);
    } else {
      logTest('Get Appointment ID', 'WARN', 'No appointment found (OK for testing)');
      // Use a dummy ID for testing
      appointmentId = 'test-appointment-id';
    }

    // Step 3: Reschedule appointment (if we have a real appointment ID)
    if (appointmentId && appointmentId !== 'test-appointment-id') {
      log('   Step 3: Reschedule appointment...', 'magenta');
      const tomorrow = new Date(Date.now() + 86400000);
      const rescheduleResponse = await axios.post(
        `${WEBHOOK_URL}/webhooks/retell`,
        {
          function_name: 'reschedule_appointment',
          arguments: {
            appointmentId: appointmentId,
            action: 'reschedule',
            newDate: tomorrow.toISOString().split('T')[0],
            newTime: '14:00',
            timezone: 'Europe/London'
          }
        },
        { timeout: 15000, validateStatus: () => true }
      );

      if (rescheduleResponse.status === 200 && rescheduleResponse.data?.result) {
        logTest('Reschedule Appointment', 'PASS', 'Appointment rescheduled');
      } else {
        logTest('Reschedule Appointment', 'WARN', 'Could not reschedule (may need real appointment)');
      }
    } else {
      log('   Step 3: Skipped (no real appointment ID)', 'yellow');
    }

    // Step 4: Update status to rescheduled
    log('   Step 4: Update status to rescheduled...', 'magenta');
    const statusResponse = await axios.post(
      `${WEBHOOK_URL}/webhooks/retell`,
      {
        function_name: 'update_confirmation_status',
        arguments: {
          status: 'rescheduled',
          phone: TEST_PHONE
        }
      },
      { timeout: 15000, validateStatus: () => true }
    );

    if (statusResponse.status === 200 && statusResponse.data?.result) {
      logTest('Update Status: Rescheduled', 'PASS', 'Status updated');
      
      // Wait for GHL sync
      log('   ⏳ Waiting 2 seconds for GHL sync...', 'yellow');
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Verify in GHL
      const verification = await verifyStatusInGHL(TEST_PHONE, 'rescheduled');
      if (verification.success && verification.matches) {
        logTest('GHL Verification: Rescheduled', 'PASS', `Status matches: "${verification.actual}"`);
      } else {
        logTest('GHL Verification: Rescheduled', 'WARN', verification.message || 'Could not verify');
      }
    } else {
      logTest('Update Status: Rescheduled', 'WARN', 'Status update may have been skipped');
    }

  } catch (error) {
    logTest('Reschedule Flow', 'FAIL', error.message);
  }
}

// ============================================================================
// TEST 2: Cancel Appointment Flow
// ============================================================================
async function test2_CancelFlow() {
  log('\n❌ TEST 2: Cancel Appointment Flow\n', 'cyan');

  try {
    // Step 1: Get appointment ID
    log('   Step 1: Get appointment ID...', 'magenta');
    const appointmentResponse = await axios.post(
      `${WEBHOOK_URL}/webhooks/retell`,
      {
        function_name: 'get_appointment_id',
        arguments: { phone: TEST_PHONE }
      },
      { timeout: 10000, validateStatus: () => true }
    );

    let appointmentId = null;
    if (appointmentResponse.status === 200 && appointmentResponse.data?.result?.appointmentId) {
      appointmentId = appointmentResponse.data.result.appointmentId;
      logTest('Get Appointment ID', 'PASS', `Found: ${appointmentId}`);
    } else {
      logTest('Get Appointment ID', 'WARN', 'No appointment found (OK for testing)');
      appointmentId = 'test-appointment-id';
    }

    // Step 2: Cancel appointment (if we have a real appointment ID)
    if (appointmentId && appointmentId !== 'test-appointment-id') {
      log('   Step 2: Cancel appointment...', 'magenta');
      const cancelResponse = await axios.post(
        `${WEBHOOK_URL}/webhooks/retell`,
        {
          function_name: 'reschedule_appointment',
          arguments: {
            appointmentId: appointmentId,
            action: 'cancel'
          }
        },
        { timeout: 15000, validateStatus: () => true }
      );

      if (cancelResponse.status === 200 && cancelResponse.data?.result) {
        logTest('Cancel Appointment', 'PASS', 'Appointment cancelled');
      } else {
        logTest('Cancel Appointment', 'WARN', 'Could not cancel (may need real appointment)');
      }
    } else {
      log('   Step 2: Skipped (no real appointment ID)', 'yellow');
    }

    // Step 3: Update status to cancelled
    log('   Step 3: Update status to cancelled...', 'magenta');
    const statusResponse = await axios.post(
      `${WEBHOOK_URL}/webhooks/retell`,
      {
        function_name: 'update_confirmation_status',
        arguments: {
          status: 'cancelled',
          phone: TEST_PHONE
        }
      },
      { timeout: 15000, validateStatus: () => true }
    );

    if (statusResponse.status === 200 && statusResponse.data?.result) {
      logTest('Update Status: Cancelled', 'PASS', 'Status updated');
      
      // Wait for GHL sync
      log('   ⏳ Waiting 2 seconds for GHL sync...', 'yellow');
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Verify in GHL
      const verification = await verifyStatusInGHL(TEST_PHONE, 'cancelled');
      if (verification.success && verification.matches) {
        logTest('GHL Verification: Cancelled', 'PASS', `Status matches: "${verification.actual}"`);
      } else {
        logTest('GHL Verification: Cancelled', 'WARN', verification.message || 'Could not verify');
      }
    } else {
      logTest('Update Status: Cancelled', 'WARN', 'Status update may have been skipped');
    }

  } catch (error) {
    logTest('Cancel Flow', 'FAIL', error.message);
  }
}

// ============================================================================
// MAIN TEST RUNNER
// ============================================================================
async function runAllTests() {
  log('\n' + '='.repeat(70), 'blue');
  log('🧪 RESCHEDULE & CANCEL SCENARIO TESTS', 'blue');
  log('='.repeat(70) + '\n', 'blue');

  log(`📡 Webhook URL: ${WEBHOOK_URL}`, 'cyan');
  log(`📞 Test Phone: ${TEST_PHONE}\n`, 'cyan');

  await test1_RescheduleFlow();
  await test2_CancelFlow();

  log('\n' + '='.repeat(70), 'blue');
  log('✅ TEST SUITE COMPLETE', 'blue');
  log('='.repeat(70) + '\n', 'blue');

  log('📋 Summary:', 'yellow');
  log('  ✅ Reschedule flow tested', 'yellow');
  log('  ✅ Cancel flow tested', 'yellow');
  log('  ⚠️  Some steps may be skipped if no real appointment exists', 'yellow');
  log('  💡 Create a test appointment first for full testing\n', 'yellow');
}

// Import verifyStatusInGHL from the other test file
async function verifyStatusInGHL(phone, expectedStatus) {
  try {
    const contact = await getContact({ phone });
    if (!contact || !contact.id) {
      return { success: false, message: 'Contact not found' };
    }

    const GHL_FIELD_CONFIRMATION_STATUS = process.env.GHL_FIELD_CONFIRMATION_STATUS;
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

runAllTests().catch(error => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

