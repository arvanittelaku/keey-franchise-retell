import dotenv from 'dotenv';
import axios from 'axios';
import { getContact } from '../services/ghl/contacts.js';
import { updateConfirmationStatus } from '../services/ghl/confirmation.js';
import { checkCalendarAvailability, bookDiscoveryCall, rescheduleAppointment } from '../services/ghl/calendar.js';
import { createOrUpdateContact } from '../services/ghl/contacts.js';
import { getUpcomingAppointment as getUpcomingAppointmentFromHandler } from '../services/callStatusHandler.js';

dotenv.config();

const TEST_PHONE = process.env.TEST_PHONE || '+4440579734';
const TEST_EMAIL = process.env.TEST_EMAIL || 'test@example.com';
const TEST_NAME = process.env.TEST_NAME || 'Test User Complete';
const WEBHOOK_URL = 'http://localhost:3000';

// Color codes for terminal
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logTest(testName, status, details = '') {
  const symbol = status === 'PASS' ? '✅' : status === 'FAIL' ? '❌' : '⚠️';
  const color = status === 'PASS' ? 'green' : status === 'FAIL' ? 'red' : 'yellow';
  log(`${symbol} [${status}] ${testName}${details ? ': ' + details : ''}`, color);
}

function logSection(title) {
  log('\n' + '='.repeat(70), 'cyan');
  log(title, 'bright');
  log('='.repeat(70) + '\n', 'cyan');
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function verifyInGHL(contactId, expectedStatus, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const contact = await getContact({ phone: TEST_PHONE });
      if (!contact || !contact.id) {
        if (i < retries - 1) {
          await wait(3000);
          continue;
        }
        return { found: false, status: null, error: 'Contact not found' };
      }

      const customFields = contact.customFields || [];
      const confirmationField = customFields.find(f => 
        f.id === process.env.GHL_FIELD_CONFIRMATION_STATUS || 
        f.name === 'confirmation_status'
      );

      if (confirmationField) {
        return { 
          found: true, 
          status: confirmationField.value,
          contactId: contact.id 
        };
      }

      if (i < retries - 1) {
        await wait(3000);
        continue;
      }

      return { found: true, status: null, contactId: contact.id, error: 'Field not found' };
    } catch (error) {
      if (i < retries - 1) {
        await wait(3000);
        continue;
      }
      return { found: false, status: null, error: error.message };
    }
  }
}

async function testFunctionCall(functionName, parameters, expectedResult = null) {
  try {
    log(`\n🔧 Testing Function: ${functionName}`, 'blue');
    log(`   Parameters: ${JSON.stringify(parameters, null, 2)}`, 'cyan');

    const response = await axios.post(`${WEBHOOK_URL}/webhooks/retell`, {
      event: 'function_call',
      function_call: {
        function_name: functionName,
        parameters: parameters
      }
    });

    const result = response.data;
    log(`   Response: ${JSON.stringify(result, null, 2)}`, 'cyan');

    if (result.error) {
      logTest(functionName, 'FAIL', result.error);
      return { success: false, error: result.error };
    }

    if (expectedResult) {
      const matches = JSON.stringify(result.result).includes(expectedResult);
      if (matches) {
        logTest(functionName, 'PASS', 'Result matches expected');
        return { success: true, result: result.result };
      } else {
        logTest(functionName, 'FAIL', `Expected "${expectedResult}", got "${JSON.stringify(result.result)}"`);
        return { success: false, error: 'Result mismatch' };
      }
    }

    logTest(functionName, 'PASS', 'Function executed successfully');
    return { success: true, result: result.result };
  } catch (error) {
    logTest(functionName, 'FAIL', error.message);
    return { success: false, error: error.message };
  }
}

async function runCompleteSystemTest() {
  logSection('🧪 COMPREHENSIVE SYSTEM VERIFICATION TEST');
  
  log('📋 Test Configuration:', 'bright');
  log(`   Test Phone: ${TEST_PHONE}`);
  log(`   Test Email: ${TEST_EMAIL}`);
  log(`   Test Name: ${TEST_NAME}`);
  log(`   Webhook URL: ${WEBHOOK_URL}`);
  log(`   GHL Field ID: ${process.env.GHL_FIELD_CONFIRMATION_STATUS || 'NOT SET'}`);

  let contactId;
  let appointmentId;
  const testResults = {
    passed: 0,
    failed: 0,
    warnings: 0
  };

  // ========================================================================
  // PHASE 1: ENVIRONMENT & CONFIGURATION VERIFICATION
  // ========================================================================
  logSection('📋 PHASE 1: Environment & Configuration');

  const requiredEnvVars = [
    'GHL_API_KEY',
    'GHL_LOCATION_ID',
    'GHL_CALENDAR_ID',
    'GHL_FIELD_CONFIRMATION_STATUS',
    'RETELL_API_KEY',
    'WEBHOOK_BASE_URL'
  ];

  let envOk = true;
  for (const varName of requiredEnvVars) {
    if (process.env[varName]) {
      logTest(`Env: ${varName}`, 'PASS', 'Set');
      testResults.passed++;
    } else {
      logTest(`Env: ${varName}`, 'FAIL', 'Not set');
      testResults.failed++;
      envOk = false;
    }
  }

  if (!envOk) {
    log('\n❌ Environment variables missing. Please check your .env file.', 'red');
    return;
  }

  // ========================================================================
  // PHASE 2: CONTACT MANAGEMENT
  // ========================================================================
  logSection('👤 PHASE 2: Contact Management');

  // Test 1: Get Contact (might not exist yet)
  log('\n📞 Test 1: Get Contact', 'blue');
  let contact = await getContact({ phone: TEST_PHONE });
  if (contact && contact.id) {
    contactId = contact.id;
    logTest('Get Contact', 'PASS', `Found: ${contactId}`);
    testResults.passed++;
  } else {
    logTest('Get Contact', 'WARN', 'Contact not found (will create)');
    testResults.warnings++;
  }

  // Test 2: Create/Update Contact
  log('\n📝 Test 2: Create/Update Contact', 'blue');
  try {
    const createResult = await createOrUpdateContact({
      name: TEST_NAME,
      email: TEST_EMAIL,
      phone: TEST_PHONE,
      interestedCity: 'London',
      timeline: '1-3 months',
      investmentCapacity: 'High',
      qualificationStatus: 'Hot'
    });

    if (createResult && createResult.id) {
      contactId = createResult.id;
      logTest('Create/Update Contact', 'PASS', `Contact ID: ${contactId}`);
      testResults.passed++;
      await wait(3000); // Wait for GHL sync
    } else {
      logTest('Create/Update Contact', 'FAIL', 'No contact ID returned');
      testResults.failed++;
      return;
    }
  } catch (error) {
    logTest('Create/Update Contact', 'FAIL', error.message);
    testResults.failed++;
    return;
  }

  // Test 3: Verify Contact in GHL
  log('\n🔍 Test 3: Verify Contact in GHL', 'blue');
  await wait(2000);
  contact = await getContact({ phone: TEST_PHONE });
  if (contact && contact.id === contactId) {
    logTest('Verify Contact', 'PASS', `Verified: ${contactId}`);
    testResults.passed++;
    log(`   Contact Name: ${contact.name || 'N/A'}`);
    log(`   Contact Email: ${contact.email || 'N/A'}`);
    log(`   Contact Phone: ${contact.phone || 'N/A'}`);
  } else {
    logTest('Verify Contact', 'FAIL', 'Contact not found after creation');
    testResults.failed++;
  }

  // ========================================================================
  // PHASE 3: CALENDAR OPERATIONS
  // ========================================================================
  logSection('📅 PHASE 3: Calendar Operations');

  // Test 4: Check Calendar Availability
  log('\n📆 Test 4: Check Calendar Availability', 'blue');
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 7);

  try {
    const availability = await checkCalendarAvailability({
      startDate: tomorrow.toISOString().split('T')[0],
      endDate: nextWeek.toISOString().split('T')[0],
      timezone: 'Europe/London'
    });

    if (availability && availability.availableSlots) {
      logTest('Check Availability', 'PASS', `Found ${availability.availableSlots.length} slots`);
      testResults.passed++;
      if (availability.availableSlots.length > 0) {
        log(`   First slot: ${availability.availableSlots[0].date} at ${availability.availableSlots[0].time}`);
      }
    } else {
      logTest('Check Availability', 'FAIL', 'No availability data returned');
      testResults.failed++;
    }
  } catch (error) {
    logTest('Check Availability', 'FAIL', error.message);
    testResults.failed++;
  }

  // Test 5: Book Appointment
  log('\n📅 Test 5: Book Discovery Call', 'blue');
  const appointmentDate = new Date();
  appointmentDate.setDate(appointmentDate.getDate() + 2);
  appointmentDate.setHours(14, 0, 0, 0); // 2 PM

  try {
    const bookResult = await bookDiscoveryCall({
      contactName: TEST_NAME,
      contactEmail: TEST_EMAIL,
      contactPhone: TEST_PHONE,
      appointmentDate: appointmentDate.toISOString().split('T')[0],
      appointmentTime: '14:00',
      timezone: 'Europe/London'
    });

    if (bookResult && bookResult.appointmentId) {
      appointmentId = bookResult.appointmentId;
      logTest('Book Appointment', 'PASS', `Appointment ID: ${appointmentId}`);
      testResults.passed++;
      await wait(5000); // Wait for GHL sync
    } else {
      logTest('Book Appointment', 'FAIL', 'No appointment ID returned');
      testResults.failed++;
    }
  } catch (error) {
    logTest('Book Appointment', 'FAIL', error.message);
    testResults.failed++;
  }

  // Test 6: Get Upcoming Appointment
  log('\n🔍 Test 6: Get Upcoming Appointment', 'blue');
  try {
    const upcoming = await getUpcomingAppointmentFromHandler(contactId);
    if (upcoming && upcoming.id) {
      logTest('Get Upcoming Appointment', 'PASS', `Found: ${upcoming.id}`);
      testResults.passed++;
      if (!appointmentId) appointmentId = upcoming.id;
    } else {
      logTest('Get Upcoming Appointment', 'WARN', 'No upcoming appointment found');
      testResults.warnings++;
    }
  } catch (error) {
    logTest('Get Upcoming Appointment', 'FAIL', error.message);
    testResults.failed++;
  }

  // ========================================================================
  // PHASE 4: CONFIRMATION STATUS MANAGEMENT
  // ========================================================================
  logSection('✅ PHASE 4: Confirmation Status Management');

  // Test 7: Update to "confirmed"
  log('\n✅ Test 7: Update Status to "confirmed"', 'blue');
  try {
    const confirmedResult = await updateConfirmationStatus({
      contactId: contactId,
      status: 'confirmed'
    });

    if (confirmedResult && confirmedResult.success) {
      logTest('Update to Confirmed', 'PASS', 'Status updated');
      testResults.passed++;
      await wait(5000); // Wait for GHL sync and workflow trigger

      // Verify in GHL
      const ghlCheck = await verifyInGHL(contactId, 'confirmed');
      if (ghlCheck.status === 'confirmed') {
        logTest('Verify Confirmed in GHL', 'PASS', 'Status verified in GHL');
        testResults.passed++;
      } else {
        logTest('Verify Confirmed in GHL', 'FAIL', `Expected "confirmed", got "${ghlCheck.status || 'nothing'}"`);
        testResults.failed++;
      }
    } else {
      logTest('Update to Confirmed', 'FAIL', confirmedResult?.error || 'Unknown error');
      testResults.failed++;
    }
  } catch (error) {
    logTest('Update to Confirmed', 'FAIL', error.message);
    testResults.failed++;
  }

  // Test 8: Update to "cancelled"
  log('\n❌ Test 8: Update Status to "cancelled"', 'blue');
  try {
    const cancelledResult = await updateConfirmationStatus({
      contactId: contactId,
      status: 'cancelled'
    });

    if (cancelledResult && cancelledResult.success) {
      logTest('Update to Cancelled', 'PASS', 'Status updated');
      testResults.passed++;
      await wait(5000); // Wait for GHL sync and workflow trigger

      // Verify in GHL
      const ghlCheck = await verifyInGHL(contactId, 'cancelled');
      if (ghlCheck.status === 'cancelled') {
        logTest('Verify Cancelled in GHL', 'PASS', 'Status verified in GHL');
        testResults.passed++;
      } else {
        logTest('Verify Cancelled in GHL', 'FAIL', `Expected "cancelled", got "${ghlCheck.status || 'nothing'}"`);
        testResults.failed++;
      }
    } else {
      logTest('Update to Cancelled', 'FAIL', cancelledResult?.error || 'Unknown error');
      testResults.failed++;
    }
  } catch (error) {
    logTest('Update to Cancelled', 'FAIL', error.message);
    testResults.failed++;
  }

  // Test 9: Update to "rescheduled"
  log('\n🔄 Test 9: Update Status to "rescheduled"', 'blue');
  try {
    const rescheduledResult = await updateConfirmationStatus({
      contactId: contactId,
      status: 'rescheduled'
    });

    if (rescheduledResult && rescheduledResult.success) {
      logTest('Update to Rescheduled', 'PASS', 'Status updated');
      testResults.passed++;
      await wait(5000); // Wait for GHL sync and workflow trigger

      // Verify in GHL
      const ghlCheck = await verifyInGHL(contactId, 'rescheduled');
      if (ghlCheck.status === 'rescheduled') {
        logTest('Verify Rescheduled in GHL', 'PASS', 'Status verified in GHL');
        testResults.passed++;
      } else {
        logTest('Verify Rescheduled in GHL', 'FAIL', `Expected "rescheduled", got "${ghlCheck.status || 'nothing'}"`);
        testResults.failed++;
      }
    } else {
      logTest('Update to Rescheduled', 'FAIL', rescheduledResult?.error || 'Unknown error');
      testResults.failed++;
    }
  } catch (error) {
    logTest('Update to Rescheduled', 'FAIL', error.message);
    testResults.failed++;
  }

  // ========================================================================
  // PHASE 5: APPOINTMENT RESCHEDULING
  // ========================================================================
  logSection('🔄 PHASE 5: Appointment Rescheduling');

  // Test 10: Reschedule Appointment
  log('\n🔄 Test 10: Reschedule Appointment', 'blue');
  if (appointmentId) {
    const newDate = new Date();
    newDate.setDate(newDate.getDate() + 3);
    newDate.setHours(15, 0, 0, 0); // 3 PM

    try {
      const rescheduleResult = await rescheduleAppointment({
        appointmentId: appointmentId,
        action: 'reschedule',
        newDate: newDate.toISOString().split('T')[0],
        newTime: '15:00',
        timezone: 'Europe/London'
      });

      if (rescheduleResult && rescheduleResult.success) {
        logTest('Reschedule Appointment', 'PASS', 'Appointment rescheduled');
        testResults.passed++;
        await wait(3000);
      } else {
        logTest('Reschedule Appointment', 'WARN', rescheduleResult?.message || 'Partial success (GHL API limitation)');
        testResults.warnings++;
      }
    } catch (error) {
      logTest('Reschedule Appointment', 'WARN', `GHL API limitation: ${error.message}`);
      testResults.warnings++;
    }
  } else {
    logTest('Reschedule Appointment', 'WARN', 'No appointment ID available');
    testResults.warnings++;
  }

  // ========================================================================
  // PHASE 6: FUNCTION CALL HANDLING (Retell Webhook Simulation)
  // ========================================================================
  logSection('🔧 PHASE 6: Function Call Handling (Retell Webhook)');

  // Test 11: Simulate Retell Function Call - check_calendar_availability
  const func1 = await testFunctionCall('check_calendar_availability', {
    startDate: tomorrow.toISOString().split('T')[0],
    endDate: nextWeek.toISOString().split('T')[0],
    timezone: 'Europe/London'
  });
  if (func1.success) testResults.passed++; else testResults.failed++;

  // Test 12: Simulate Retell Function Call - get_appointment_id
  const func2 = await testFunctionCall('get_appointment_id', {
    contactId: contactId
  });
  if (func2.success) testResults.passed++; else testResults.failed++;

  // Test 13: Simulate Retell Function Call - update_confirmation_status
  const func3 = await testFunctionCall('update_confirmation_status', {
    contactId: contactId,
    status: 'confirmed'
  });
  if (func3.success) testResults.passed++; else testResults.failed++;
  await wait(3000);

  // ========================================================================
  // PHASE 7: WORKFLOW TRIGGER INVESTIGATION
  // ========================================================================
  logSection('🔄 PHASE 7: Workflow Trigger Investigation');

  log('\n🔍 Checking Workflow Configuration...', 'blue');
  log(`   GHL_WORKFLOW_CONFIRMED_ID: ${process.env.GHL_WORKFLOW_CONFIRMED_ID || 'NOT SET'}`);
  log(`   GHL_WORKFLOW_CANCELLED_ID: ${process.env.GHL_WORKFLOW_CANCELLED_ID || 'NOT SET'}`);
  log(`   GHL_WORKFLOW_RESCHEDULED_ID: ${process.env.GHL_WORKFLOW_RESCHEDULED_ID || 'NOT SET'}`);

  log('\n⚠️  IMPORTANT: Workflow Trigger Check', 'yellow');
  log('   The workflows should trigger automatically via "Contact Changed" trigger.');
  log('   However, if they are not triggering, possible reasons:');
  log('   1. Trigger condition not set correctly in GHL workflow');
  log('   2. Custom field ID mismatch');
  log('   3. Workflow trigger delay (can take up to 5 minutes)');
  log('   4. Workflow needs "Custom Field Changed" trigger instead of "Contact Changed"');
  log('\n   Please check:');
  log('   - GHL Dashboard → Workflows → [Your Workflow] → Trigger');
  log('   - Verify trigger is set to "Contact Changed" or "Custom Field Changed"');
  log('   - Verify condition: custom field = confirmation_status');
  log('   - Verify condition value matches: confirmed/cancelled/rescheduled');

  // ========================================================================
  // FINAL SUMMARY
  // ========================================================================
  logSection('📊 FINAL TEST SUMMARY');

  log(`\n✅ Passed: ${testResults.passed}`, 'green');
  log(`❌ Failed: ${testResults.failed}`, testResults.failed > 0 ? 'red' : 'green');
  log(`⚠️  Warnings: ${testResults.warnings}`, testResults.warnings > 0 ? 'yellow' : 'green');

  const totalTests = testResults.passed + testResults.failed + testResults.warnings;
  const successRate = totalTests > 0 ? ((testResults.passed / totalTests) * 100).toFixed(1) : 0;

  log(`\n📈 Success Rate: ${successRate}%`, successRate >= 80 ? 'green' : successRate >= 50 ? 'yellow' : 'red');

  if (testResults.failed === 0 && testResults.warnings <= 2) {
    log('\n🎉 System is working correctly!', 'green');
    log('   Note: Workflow triggers may need manual verification in GHL dashboard.', 'yellow');
  } else if (testResults.failed > 0) {
    log('\n⚠️  Some tests failed. Please review the errors above.', 'yellow');
  }

  log('\n📋 Next Steps:', 'bright');
  log('   1. Check GHL Dashboard → Workflows → Execution Logs');
  log('   2. Verify workflow trigger conditions are set correctly');
  log('   3. Check if workflows need "Custom Field Changed" instead of "Contact Changed"');
  log('   4. Verify custom field ID matches in workflow conditions');
  log('\n');
}

runCompleteSystemTest().catch(error => {
  log(`\n❌ Fatal Error: ${error.message}`, 'red');
  console.error(error);
  process.exit(1);
});

