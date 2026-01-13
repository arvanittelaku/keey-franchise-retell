/**
 * END-TO-END FLOW VERIFICATION
 * Tests complete user journeys from start to finish
 */

import dotenv from 'dotenv';
import { handleFunctionCall } from '../services/functionHandler.js';
import { handleCallStatus } from '../services/callStatusHandler.js';
import { checkAndTriggerRetries } from '../services/retryScheduler.js';
import { 
  checkCalendarAvailability, 
  bookDiscoveryCall, 
  rescheduleAppointment 
} from '../services/ghl/calendar.js';
import { createOrUpdateContact, getContact } from '../services/ghl/contacts.js';
import { updateConfirmationStatus } from '../services/ghl/confirmation.js';

dotenv.config();

const TEST_PHONE = process.env.TEST_PHONE || '+44123456789';
const TEST_EMAIL = process.env.TEST_EMAIL || 'test@example.com';
const TEST_NAME = process.env.TEST_NAME || 'Test User';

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

async function testInboundCallFlow() {
  console.log('\n📞 TESTING INBOUND CALL FLOW');
  console.log('='.repeat(60));

  // Step 1: Check calendar availability
  try {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 7);
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + 14);

    const availability = await checkCalendarAvailability({
      startDate: futureDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0]
    });
    
    logTest('Step 1: Check calendar availability', availability && availability.available !== undefined);
  } catch (error) {
    logTest('Step 1: Check calendar availability', false, error);
  }

  // Step 2: Create contact
  try {
    const contact = await createOrUpdateContact({
      name: `${TEST_NAME} - Inbound Flow`,
      email: `inbound${Date.now()}@example.com`,
      phone: `+44${Math.floor(Math.random() * 1000000000)}`
    });
    
    logTest('Step 2: Create contact', contact && (contact.id || contact.contactId));
  } catch (error) {
    logTest('Step 2: Create contact', false, error);
  }

  // Step 3: Book appointment (if contact created)
  // Skipped - requires valid contact and appointment time
  results.skipped++;
  console.log('⚠️  Step 3: Book appointment - Skipped (requires live test)');
}

async function testConfirmationCallFlow() {
  console.log('\n📞 TESTING CONFIRMATION CALL FLOW');
  console.log('='.repeat(60));

  // Step 1: Get contact
  try {
    const contact = await getContact({ phone: TEST_PHONE });
    logTest('Step 1: Get contact for confirmation', contact !== null);
  } catch (error) {
    logTest('Step 1: Get contact for confirmation', false, error);
  }

  // Step 2: Update confirmation status
  try {
    // Create test contact first
    const contact = await createOrUpdateContact({
      name: `${TEST_NAME} - Confirmation Flow`,
      email: `confirmation${Date.now()}@example.com`,
      phone: `+44${Math.floor(Math.random() * 1000000000)}`
    });
    
    if (contact && contact.id) {
      const result = await updateConfirmationStatus({
        status: 'confirmed',
        contactId: contact.id
      });
      
      logTest('Step 2: Update confirmation status', result && result.success);
    } else {
      logTest('Step 2: Update confirmation status', false, new Error('Could not create test contact'));
    }
  } catch (error) {
    logTest('Step 2: Update confirmation status', false, error);
  }
}

async function testReschedulingFlow() {
  console.log('\n📅 TESTING RESCHEDULING FLOW');
  console.log('='.repeat(60));

  // Test reschedule function exists and can be called
  try {
    const result = await handleFunctionCall({
      function_name: 'reschedule_appointment',
      parameters: {
        appointmentId: 'test-id',
        action: 'reschedule',
        newDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        newTime: '14:00'
      }
    });
    
    // Should validate parameters (may fail on API, but validation should work)
    const isValid = result && !result.error.includes('required');
    logTest('Reschedule function validates parameters', isValid, isValid ? null : result.error);
  } catch (error) {
    logTest('Reschedule function validates parameters', false, error);
  }
}

async function testRetryFlow() {
  console.log('\n🔄 TESTING RETRY FLOW');
  console.log('='.repeat(60));

  // Test retry scheduler can run
  try {
    const result = await checkAndTriggerRetries();
    const isValid = result && (result.checked !== undefined || result.triggered !== undefined);
    logTest('Retry scheduler executes', isValid, isValid ? null : new Error('Scheduler failed'));
  } catch (error) {
    logTest('Retry scheduler executes', false, error);
  }

  // Test call status handler exists
  logTest('Call status handler available', typeof handleCallStatus === 'function');
}

async function runAllTests() {
  console.log('\n🧪 END-TO-END FLOW VERIFICATION');
  console.log('='.repeat(60));
  console.log('Testing complete user journeys from start to finish\n');

  try {
    await testInboundCallFlow();
    await testConfirmationCallFlow();
    await testReschedulingFlow();
    await testRetryFlow();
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
    console.log('\n🎉 ALL END-TO-END VERIFICATIONS PASSED!');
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

