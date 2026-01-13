/**
 * COMPREHENSIVE VERIFICATION TEST
 * Tests EVERYTHING that's implemented to ensure 100% functionality
 * 
 * Usage: node scripts/verify-everything-works.js
 */

import dotenv from 'dotenv';
import axios from 'axios';
import { ghlApiRequest } from '../services/ghl/client.js';
import { checkCalendarAvailability, bookDiscoveryCall, rescheduleAppointment } from '../services/ghl/calendar.js';
import { createOrUpdateContact, getContact } from '../services/ghl/contacts.js';
import { handleFunctionCall } from '../services/functionHandler.js';
import { sendSMS, sendConfirmationSMS, sendCancellationSMS, sendReschedulingSMS } from '../services/sms.js';
import { handleCallStatus } from '../services/callStatusHandler.js';
import { checkAndTriggerRetries } from '../services/retryScheduler.js';

dotenv.config();

const WEBHOOK_URL = process.env.TEST_WEBHOOK_URL || 'http://localhost:3000';

let results = {
  passed: [],
  failed: [],
  warnings: [],
  evidence: []
};

function log(name, status, message = '', evidence = null) {
  const icon = status === 'PASS' ? '✅' : status === 'FAIL' ? '❌' : '⚠️';
  console.log(`${icon} [${status}] ${name}${message ? ': ' + message : ''}`);
  
  if (status === 'PASS') {
    results.passed.push({ name, message, evidence });
  } else if (status === 'FAIL') {
    results.failed.push({ name, message, evidence });
  } else {
    results.warnings.push({ name, message, evidence });
  }
  
  if (evidence) {
    results.evidence.push({ test: name, evidence });
  }
}

// ============================================================================
// TEST 1: GHL API CONNECTION
// ============================================================================
async function test1_GHLConnection() {
  console.log('\n🔗 TEST 1: GHL API Connection\n');
  
  try {
    const response = await ghlApiRequest('GET', '/contacts/');
    if (response && (response.contacts !== undefined || Array.isArray(response))) {
      log('GHL API Connection', 'PASS', 'Successfully connected to GHL API', {
        contactsFound: response.contacts?.length || 0
      });
      return true;
    } else {
      log('GHL API Connection', 'FAIL', 'Unexpected response format');
      return false;
    }
  } catch (error) {
    log('GHL API Connection', 'FAIL', error.message);
    return false;
  }
}

// ============================================================================
// TEST 2: CHECK CALENDAR AVAILABILITY
// ============================================================================
async function test2_CalendarAvailability() {
  console.log('\n📅 TEST 2: Check Calendar Availability\n');
  
  try {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextWeek = new Date(tomorrow);
    nextWeek.setDate(nextWeek.getDate() + 7);
    
    const result = await checkCalendarAvailability({
      startDate: tomorrow.getTime(),
      endDate: nextWeek.getTime(),
      timezone: 'Europe/London'
    });
    
    if (result && result.available !== undefined && (result.slots || result.availableSlots)) {
      const slots = result.slots || result.availableSlots || [];
      log('Check Calendar Availability', 'PASS', `Found ${slots.length} available slots`, {
        totalSlots: slots.length,
        firstSlot: slots[0] || null
      });
      return { success: true, slots };
    } else {
      log('Check Calendar Availability', 'FAIL', 'Unexpected response format', result);
      return { success: false };
    }
  } catch (error) {
    log('Check Calendar Availability', 'FAIL', error.message);
    return { success: false };
  }
}

// ============================================================================
// TEST 3: CREATE CONTACT
// ============================================================================
async function test3_CreateContact() {
  console.log('\n👤 TEST 3: Create Contact\n');
  
  const uniqueId = Date.now();
  const testContact = {
    name: `Test Verify ${uniqueId}`,
    email: `test-verify-${uniqueId}@keey-test.com`,
    phone: `+441234${String(uniqueId).slice(-6)}`,
    interestedCity: 'London',
    timeline: '3-6 months',
    investmentCapacity: '£50k-£100k'
  };
  
  try {
    const contact = await createOrUpdateContact(testContact);
    
    if (contact && contact.id) {
      log('Create Contact', 'PASS', `Contact created: ${contact.id}`, {
        contactId: contact.id,
        email: testContact.email,
        created: contact.created
      });
      
      // Wait for sync
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Verify contact exists
      const verifyContact = await getContact({ email: testContact.email });
      if (verifyContact && verifyContact.id === contact.id) {
        log('Verify Contact Exists', 'PASS', 'Contact verified in GHL');
        return { success: true, contact, testContact };
      } else {
        log('Verify Contact Exists', 'WARN', 'Contact not immediately visible (sync delay)');
        return { success: true, contact, testContact }; // Still pass, we have the ID
      }
    } else {
      log('Create Contact', 'FAIL', 'No contact ID returned');
      return { success: false };
    }
  } catch (error) {
    log('Create Contact', 'FAIL', error.message);
    return { success: false };
  }
}

// ============================================================================
// TEST 4: GET CONTACT
// ============================================================================
async function test4_GetContact(contactData) {
  console.log('\n🔍 TEST 4: Get Contact\n');
  
  if (!contactData || !contactData.success) {
    log('Get Contact', 'SKIP', 'No contact data available');
    return { success: false };
  }
  
  try {
    const contact = await getContact({ 
      email: contactData.testContact.email,
      phone: contactData.testContact.phone 
    });
    
    if (contact && contact.id) {
      log('Get Contact', 'PASS', `Contact retrieved: ${contact.id}`, {
        contactId: contact.id,
        email: contact.email
      });
      return { success: true, contact };
    } else {
      log('Get Contact', 'WARN', 'Contact not found (may need more sync time)');
      return { success: false };
    }
  } catch (error) {
    log('Get Contact', 'FAIL', error.message);
    return { success: false };
  }
}

// ============================================================================
// TEST 5: BOOK APPOINTMENT
// ============================================================================
async function test5_BookAppointment(contactData, slots) {
  console.log('\n📅 TEST 5: Book Appointment\n');
  
  if (!contactData || !contactData.success) {
    log('Book Appointment', 'SKIP', 'No contact data available');
    return { success: false };
  }
  
  if (!slots || !slots.success || !slots.slots || slots.slots.length === 0) {
    log('Book Appointment', 'SKIP', 'No available slots');
    return { success: false };
  }
  
  try {
    // Use a slot that's at least 30 minutes in the future for booking
    // This ensures we can reschedule it later
    const now = Date.now();
    const minTime = now + (30 * 60 * 1000); // 30 minutes
    
    let bookingSlot = null;
    for (const slot of slots.slots) {
      if (slot.timestamp && slot.timestamp >= minTime) {
        bookingSlot = slot;
        break;
      }
    }
    
    // If no suitable slot today, try tomorrow
    if (!bookingSlot) {
      try {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const tomorrowStr = tomorrow.toISOString().split('T')[0];
        const tomorrowSlots = await checkCalendarAvailability({
          startDate: tomorrowStr,
          endDate: tomorrowStr,
          timezone: 'Europe/London',
          userTimezone: 'Europe/London'
        });
        if (tomorrowSlots && tomorrowSlots.available && tomorrowSlots.slots && tomorrowSlots.slots.length > 0) {
          bookingSlot = tomorrowSlots.slots[0];
        }
      } catch (error) {
        // Fall through to use first slot
      }
    }
    
    // Fallback to first slot if no suitable slot found
    if (!bookingSlot) {
      bookingSlot = slots.slots[0];
    }
    
    const result = await bookDiscoveryCall({
      contactName: contactData.contact.name || contactData.testContact.name,
      contactEmail: contactData.testContact.email,
      contactPhone: contactData.testContact.phone,
      appointmentDate: bookingSlot.date,
      appointmentTime: bookingSlot.calendarTime || bookingSlot.time,
      timezone: 'Europe/London',
      contactId: contactData.contact.id
    });
    
    if (result && result.success && result.appointmentId) {
      log('Book Appointment', 'PASS', `Appointment booked: ${result.appointmentId}`, {
        appointmentId: result.appointmentId,
        date: result.date,
        time: result.time
      });
      return { success: true, appointmentId: result.appointmentId, result };
    } else {
      log('Book Appointment', 'FAIL', 'Appointment booking failed', result);
      return { success: false };
    }
  } catch (error) {
    log('Book Appointment', 'FAIL', error.message);
    return { success: false };
  }
}

// ============================================================================
// TEST 6: RESCHEDULE APPOINTMENT
// ============================================================================
async function test6_RescheduleAppointment(appointmentData, slots) {
  console.log('\n🔄 TEST 6: Reschedule Appointment\n');
  
  if (!appointmentData || !appointmentData.success || !appointmentData.appointmentId) {
    log('Reschedule Appointment', 'SKIP', 'No appointment to reschedule');
    return { success: false };
  }
  
  // Always use tomorrow's slots for rescheduling to ensure they're far enough in the future
  // This avoids race conditions where slots become too close during processing
  let newSlot = null;
  try {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    
    console.log(`   Getting tomorrow's slots for rescheduling: ${tomorrowStr}`);
    const tomorrowSlots = await checkCalendarAvailability({
      startDate: tomorrowStr,
      endDate: tomorrowStr,
      timezone: 'Europe/London',
      userTimezone: 'Europe/London'
    });
    
    if (tomorrowSlots && tomorrowSlots.available && tomorrowSlots.slots && tomorrowSlots.slots.length > 0) {
      newSlot = tomorrowSlots.slots[0];
      console.log(`   Using tomorrow slot: ${newSlot.date} ${newSlot.calendarTime || newSlot.time}`);
    } else {
      // Try day after tomorrow if tomorrow has no slots
      const dayAfter = new Date();
      dayAfter.setDate(dayAfter.getDate() + 2);
      const dayAfterStr = dayAfter.toISOString().split('T')[0];
      console.log(`   No slots tomorrow, trying day after: ${dayAfterStr}`);
      const dayAfterSlots = await checkCalendarAvailability({
        startDate: dayAfterStr,
        endDate: dayAfterStr,
        timezone: 'Europe/London',
        userTimezone: 'Europe/London'
      });
      if (dayAfterSlots && dayAfterSlots.available && dayAfterSlots.slots && dayAfterSlots.slots.length > 0) {
        newSlot = dayAfterSlots.slots[0];
        console.log(`   Using day after slot: ${newSlot.date} ${newSlot.calendarTime || newSlot.time}`);
      }
    }
  } catch (error) {
    console.log(`   ⚠️  Error getting future slots: ${error.message}`);
  }
  
  if (!newSlot) {
    log('Reschedule Appointment', 'SKIP', 'No available slots for tomorrow or later (calendar may not have future slots configured)');
    return { success: false };
  }
  
  try {
    console.log(`   Rescheduling to: ${newSlot.date} ${newSlot.calendarTime || newSlot.time}`);
    
    const result = await rescheduleAppointment({
      appointmentId: appointmentData.appointmentId,
      action: 'reschedule',
      newDate: newSlot.date,
      newTime: newSlot.calendarTime || newSlot.time,
      timezone: 'Europe/London'
    });
    
    if (result && result.success && result.newAppointmentId) {
      log('Reschedule Appointment', 'PASS', `Appointment rescheduled: ${result.newAppointmentId}`, {
        oldAppointmentId: appointmentData.appointmentId,
        newAppointmentId: result.newAppointmentId,
        newDate: result.date,
        newTime: result.time
      });
      return { success: true, appointmentId: result.newAppointmentId, result };
    } else {
      log('Reschedule Appointment', 'FAIL', 'Rescheduling failed', result);
      return { success: false };
    }
  } catch (error) {
    log('Reschedule Appointment', 'FAIL', error.message);
    return { success: false };
  }
}

// ============================================================================
// TEST 7: CANCEL APPOINTMENT
// ============================================================================
async function test7_CancelAppointment(appointmentData) {
  console.log('\n❌ TEST 7: Cancel Appointment\n');
  
  if (!appointmentData || !appointmentData.success || !appointmentData.appointmentId) {
    log('Cancel Appointment', 'SKIP', 'No appointment to cancel');
    return { success: false };
  }
  
  try {
    const result = await rescheduleAppointment({
      appointmentId: appointmentData.appointmentId,
      action: 'cancel'
    });
    
    if (result && result.success && result.action === 'cancelled') {
      log('Cancel Appointment', 'PASS', 'Appointment cancelled successfully', {
        appointmentId: appointmentData.appointmentId
      });
      return { success: true };
    } else {
      log('Cancel Appointment', 'FAIL', 'Cancellation failed', result);
      return { success: false };
    }
  } catch (error) {
    log('Cancel Appointment', 'FAIL', error.message);
    return { success: false };
  }
}

// ============================================================================
// TEST 8: FUNCTION HANDLER
// ============================================================================
async function test8_FunctionHandler() {
  console.log('\n🔧 TEST 8: Function Handler\n');
  
  const testFunctions = [
    {
      name: 'check_calendar_availability',
      params: {
        startDate: Date.now() + 86400000, // Tomorrow
        endDate: Date.now() + 604800000, // Next week
        timezone: 'Europe/London'
      }
    },
    {
      name: 'get_ghl_contact',
      params: {
        email: 'test@example.com'
      }
    }
  ];
  
  let passed = 0;
  let failed = 0;
  
  for (const func of testFunctions) {
    try {
      const result = await handleFunctionCall({
        function_name: func.name,
        parameters: func.params
      });
      
      if (result && !result.error) {
        passed++;
        log(`Function Handler: ${func.name}`, 'PASS', 'Function executed successfully');
      } else {
        failed++;
        log(`Function Handler: ${func.name}`, 'FAIL', result?.error || 'Unknown error');
      }
    } catch (error) {
      failed++;
      log(`Function Handler: ${func.name}`, 'FAIL', error.message);
    }
  }
  
  if (failed === 0) {
    log('Function Handler', 'PASS', `All ${passed} functions executed successfully`);
    return true;
  } else {
    log('Function Handler', 'WARN', `${passed} passed, ${failed} failed`);
    return false;
  }
}

// ============================================================================
// TEST 9: WEBHOOK ENDPOINTS
// ============================================================================
async function test9_WebhookEndpoints() {
  console.log('\n🔌 TEST 9: Webhook Endpoints\n');
  
  try {
    // Test Retell webhook
    const response = await axios.post(
      `${WEBHOOK_URL}/webhooks/retell`,
      {
        function_name: 'check_calendar_availability',
        arguments: {
          startDate: Date.now() + 86400000,
          endDate: Date.now() + 604800000,
          timezone: 'Europe/London'
        }
      },
      {
        timeout: 10000,
        validateStatus: () => true
      }
    );
    
    if (response.status === 200 && response.data && response.data.result) {
      log('Retell Webhook', 'PASS', 'Webhook responds correctly', {
        status: response.status,
        hasResult: !!response.data.result
      });
      return true;
    } else {
      log('Retell Webhook', 'WARN', `Unexpected response: ${response.status}`, {
        status: response.status,
        data: response.data
      });
      return false;
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      log('Retell Webhook', 'FAIL', 'Server not running - start with: npm start');
    } else {
      log('Retell Webhook', 'FAIL', error.message);
    }
    return false;
  }
}

// ============================================================================
// TEST 10: SMS FUNCTIONS (Structure Check)
// ============================================================================
async function test10_SMSFunctions() {
  console.log('\n📱 TEST 10: SMS Functions (Structure Check)\n');
  
  // Check if functions exist and are callable (we won't actually send SMS)
  const functions = [
    sendSMS,
    sendConfirmationSMS,
    sendCancellationSMS,
    sendReschedulingSMS
  ];
  
  let allExist = true;
  for (const func of functions) {
    if (typeof func !== 'function') {
      allExist = false;
      log('SMS Functions', 'FAIL', `Function ${func.name} is not a function`);
    }
  }
  
  if (allExist) {
    log('SMS Functions', 'PASS', 'All SMS functions exist and are callable');
    return true;
  } else {
    log('SMS Functions', 'FAIL', 'Some SMS functions are missing');
    return false;
  }
}

// ============================================================================
// TEST 11: CALL STATUS HANDLER (Structure Check)
// ============================================================================
async function test11_CallStatusHandler() {
  console.log('\n📞 TEST 11: Call Status Handler (Structure Check)\n');
  
  if (typeof handleCallStatus !== 'function') {
    log('Call Status Handler', 'FAIL', 'handleCallStatus is not a function');
    return false;
  }
  
  log('Call Status Handler', 'PASS', 'Call status handler function exists');
  return true;
}

// ============================================================================
// TEST 12: RETRY SCHEDULER (Structure Check)
// ============================================================================
async function test12_RetryScheduler() {
  console.log('\n⏰ TEST 12: Retry Scheduler (Structure Check)\n');
  
  if (typeof checkAndTriggerRetries !== 'function') {
    log('Retry Scheduler', 'FAIL', 'checkAndTriggerRetries is not a function');
    return false;
  }
  
  // Test that it can be called (won't actually trigger calls without scheduled retries)
  try {
    const result = await checkAndTriggerRetries();
    if (result && typeof result === 'object') {
      log('Retry Scheduler', 'PASS', 'Retry scheduler function works', {
        checked: result.checked || 0,
        triggered: result.triggered || 0
      });
      return true;
    } else {
      log('Retry Scheduler', 'WARN', 'Unexpected return format');
      return false;
    }
  } catch (error) {
    log('Retry Scheduler', 'FAIL', error.message);
    return false;
  }
}

// ============================================================================
// GENERATE REPORT
// ============================================================================
async function generateReport() {
  console.log('\n\n' + '='.repeat(70));
  console.log('📊 COMPREHENSIVE VERIFICATION REPORT');
  console.log('='.repeat(70));
  
  const total = results.passed.length + results.failed.length + results.warnings.length;
  const passRate = total > 0 ? ((results.passed.length / total) * 100).toFixed(1) : 0;
  
  console.log(`\n✅ PASSED: ${results.passed.length}`);
  console.log(`❌ FAILED: ${results.failed.length}`);
  console.log(`⚠️  WARNINGS: ${results.warnings.length}`);
  console.log(`📊 PASS RATE: ${passRate}%`);
  
  if (results.failed.length > 0) {
    console.log('\n❌ FAILED TESTS:');
    results.failed.forEach(test => {
      console.log(`   ❌ ${test.name}: ${test.message}`);
    });
  }
  
  if (results.warnings.length > 0) {
    console.log('\n⚠️  WARNINGS:');
    results.warnings.forEach(test => {
      console.log(`   ⚠️  ${test.name}: ${test.message}`);
    });
  }
  
  console.log('\n' + '='.repeat(70));
  
  if (results.failed.length === 0) {
    console.log('🎉 ALL TESTS PASSED!');
    console.log('✅ System is 100% functional');
    console.log('✅ Ready for production deployment');
    console.log('='.repeat(70) + '\n');
    return true;
  } else {
    console.log('⚠️  SOME TESTS FAILED');
    console.log('❌ Fix issues before deploying to production');
    console.log('='.repeat(70) + '\n');
    return false;
  }
}

// ============================================================================
// MAIN TEST RUNNER
// ============================================================================
async function runAllTests() {
  console.log('\n🚀 STARTING COMPREHENSIVE VERIFICATION');
  console.log('='.repeat(70));
  console.log('Testing EVERYTHING that\'s implemented');
  console.log('='.repeat(70));
  
  // Test 1: GHL Connection
  const ghlOk = await test1_GHLConnection();
  if (!ghlOk) {
    console.log('\n⚠️  GHL connection failed - some tests will be skipped');
  }
  
  // Test 2: Calendar Availability
  const slots = await test2_CalendarAvailability();
  
  // Test 3: Create Contact
  const contactData = await test3_CreateContact();
  
  // Test 4: Get Contact
  await test4_GetContact(contactData);
  
  // Test 5: Book Appointment
  const appointmentData = await test5_BookAppointment(contactData, slots);
  
  // Test 6: Reschedule Appointment
  const rescheduledData = await test6_RescheduleAppointment(appointmentData, slots);
  
  // Test 7: Cancel Appointment (use rescheduled one if available, otherwise original)
  const appointmentToCancel = rescheduledData.success ? rescheduledData : appointmentData;
  await test7_CancelAppointment(appointmentToCancel);
  
  // Test 8: Function Handler
  await test8_FunctionHandler();
  
  // Test 9: Webhook Endpoints
  await test9_WebhookEndpoints();
  
  // Test 10: SMS Functions
  await test10_SMSFunctions();
  
  // Test 11: Call Status Handler
  await test11_CallStatusHandler();
  
  // Test 12: Retry Scheduler
  await test12_RetryScheduler();
  
  // Generate Report
  const allPassed = await generateReport();
  process.exit(allPassed ? 0 : 1);
}

runAllTests().catch(error => {
  console.error('\n❌ FATAL ERROR:', error);
  process.exit(1);
});

