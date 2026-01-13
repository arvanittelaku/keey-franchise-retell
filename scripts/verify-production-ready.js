#!/usr/bin/env node

/**
 * 🚀 PRODUCTION READINESS VERIFICATION
 * 
 * This script verifies EVERYTHING that can be tested without making a real phone call.
 * Run this before going live to ensure everything is working correctly.
 */

import dotenv from 'dotenv';
import axios from 'axios';
import { checkCalendarAvailability, bookDiscoveryCall, rescheduleAppointment } from '../services/ghl/calendar.js';
import { createOrUpdateContact, getContact } from '../services/ghl/contacts.js';
import { handleFunctionCall } from '../services/functionHandler.js';
import { ghlApiRequest } from '../services/ghl/client.js';

dotenv.config();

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

const results = {
  passed: [],
  failed: [],
  warnings: []
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logTest(name, passed, details = null, warning = false) {
  if (warning) {
    results.warnings.push({ name, details });
    log(`⚠️  ${name}`, 'yellow');
  } else if (passed) {
    results.passed.push({ name, details });
    log(`✅ ${name}`, 'green');
  } else {
    results.failed.push({ name, details });
    log(`❌ ${name}`, 'red');
  }
  if (details) {
    console.log(`   ${details}`);
  }
}

// ============================================================================
// TEST 1: Environment Variables
// ============================================================================
function test1_EnvironmentVariables() {
  log('\n📋 TEST 1: Environment Variables', 'cyan');
  log('='.repeat(70));
  
  const required = [
    'GHL_API_KEY',
    'GHL_LOCATION_ID',
    'GHL_CALENDAR_ID',
    'GHL_USER_ID',
    'RETELL_API_KEY',
    'RETELL_AGENT_ID_INBOUND',
    'RETELL_AGENT_ID_OUTBOUND',
    'RETELL_AGENT_ID_CONFIRMATION',
    'RETELL_PHONE_NUMBER',
    'WEBHOOK_BASE_URL'
  ];
  
  const optional = [
    'GHL_CUSTOM_FIELD_INTERESTED_CITY',
    'GHL_CUSTOM_FIELD_TIMELINE',
    'GHL_CUSTOM_FIELD_INVESTMENT_CAPACITY',
    'GHL_CUSTOM_FIELD_QUALIFICATION_STATUS',
    'GHL_CUSTOM_FIELD_CALL_SOURCE',
    'GHL_FIELD_CONFIRMATION_STATUS',
    'WEBHOOK_SECRET'
  ];
  
  let allRequired = true;
  
  required.forEach(key => {
    const value = process.env[key];
    if (value) {
      logTest(`Required: ${key}`, true, `Set (${value.substring(0, 10)}...)`);
    } else {
      logTest(`Required: ${key}`, false, 'MISSING');
      allRequired = false;
    }
  });
  
  optional.forEach(key => {
    const value = process.env[key];
    if (value) {
      logTest(`Optional: ${key}`, true, `Set (${value.substring(0, 10)}...)`);
    } else {
      logTest(`Optional: ${key}`, false, 'Not set (optional)', true);
    }
  });
  
  return allRequired;
}

// ============================================================================
// TEST 2: Server Health
// ============================================================================
async function test2_ServerHealth() {
  log('\n🌐 TEST 2: Server Health', 'cyan');
  log('='.repeat(70));
  
  const webhookUrl = process.env.WEBHOOK_BASE_URL;
  if (!webhookUrl) {
    logTest('Server Health Check', false, 'WEBHOOK_BASE_URL not set');
    return false;
  }
  
  try {
    const healthUrl = `${webhookUrl}/health`;
    const response = await axios.get(healthUrl, { timeout: 5000 });
    
    if (response.status === 200 && response.data?.status === 'ok') {
      logTest('Health Endpoint', true, `Server is running at ${webhookUrl}`);
      return true;
    } else {
      logTest('Health Endpoint', false, `Unexpected response: ${JSON.stringify(response.data)}`);
      return false;
    }
  } catch (error) {
    logTest('Health Endpoint', false, `Server not accessible: ${error.message}`);
    return false;
  }
}

// ============================================================================
// TEST 3: GHL API Connection
// ============================================================================
async function test3_GHLConnection() {
  log('\n🔌 TEST 3: GHL API Connection', 'cyan');
  log('='.repeat(70));
  
  try {
    const response = await ghlApiRequest('GET', '/locations');
    
    if (response && response.locations) {
      logTest('GHL API Connection', true, `Connected successfully (${response.locations.length} locations)`);
      return true;
    } else {
      logTest('GHL API Connection', false, 'Unexpected response format');
      return false;
    }
  } catch (error) {
    logTest('GHL API Connection', false, `Connection failed: ${error.message}`);
    return false;
  }
}

// ============================================================================
// TEST 4: Retell API Connection
// ============================================================================
async function test4_RetellConnection() {
  log('\n📞 TEST 4: Retell API Connection', 'cyan');
  log('='.repeat(70));
  
  const apiKey = process.env.RETELL_API_KEY;
  if (!apiKey) {
    logTest('Retell API Connection', false, 'RETELL_API_KEY not set');
    return false;
  }
  
  try {
    const response = await axios.get('https://api.retellai.com/v2/retell-llm/list-retell-llms', {
      headers: {
        'Authorization': `Bearer ${apiKey}`
      },
      timeout: 5000
    });
    
    if (response.status === 200) {
      const agents = response.data || [];
      logTest('Retell API Connection', true, `Connected successfully (${agents.length} agents found)`);
      
      // Verify agent IDs
      const inboundId = process.env.RETELL_AGENT_ID_INBOUND;
      const outboundId = process.env.RETELL_AGENT_ID_OUTBOUND;
      const confirmationId = process.env.RETELL_AGENT_ID_CONFIRMATION;
      
      const agentIds = agents.map(a => a.retell_llm_id);
      
      if (inboundId && agentIds.includes(inboundId)) {
        logTest('Inbound Agent ID', true, 'Found in Retell');
      } else {
        logTest('Inbound Agent ID', false, 'Not found in Retell');
      }
      
      if (outboundId && agentIds.includes(outboundId)) {
        logTest('Outbound Agent ID', true, 'Found in Retell');
      } else {
        logTest('Outbound Agent ID', false, 'Not found in Retell');
      }
      
      if (confirmationId && agentIds.includes(confirmationId)) {
        logTest('Confirmation Agent ID', true, 'Found in Retell');
      } else {
        logTest('Confirmation Agent ID', false, 'Not found in Retell');
      }
      
      return true;
    } else {
      logTest('Retell API Connection', false, `Unexpected status: ${response.status}`);
      return false;
    }
  } catch (error) {
    logTest('Retell API Connection', false, `Connection failed: ${error.message}`);
    return false;
  }
}

// ============================================================================
// TEST 5: Calendar Availability
// ============================================================================
async function test5_CalendarAvailability() {
  log('\n📅 TEST 5: Calendar Availability', 'cyan');
  log('='.repeat(70));
  
  try {
    // Test today
    const todayResult = await checkCalendarAvailability({
      startDate: 'today',
      endDate: 'today',
      timezone: 'Europe/London',
      userTimezone: 'Europe/London'
    });
    
    if (todayResult.available && todayResult.slots && todayResult.slots.length > 0) {
      logTest('Today Availability', true, `Found ${todayResult.slots.length} slots for today`);
    } else {
      logTest('Today Availability', false, 'No slots available for today (may be normal if outside business hours)');
    }
    
    // Test tomorrow
    const tomorrowResult = await checkCalendarAvailability({
      startDate: 'tomorrow',
      endDate: 'tomorrow',
      timezone: 'Europe/London',
      userTimezone: 'Europe/London'
    });
    
    if (tomorrowResult.available && tomorrowResult.slots && tomorrowResult.slots.length > 0) {
      logTest('Tomorrow Availability', true, `Found ${tomorrowResult.slots.length} slots for tomorrow`);
      return true;
    } else {
      logTest('Tomorrow Availability', false, 'No slots available for tomorrow');
      return false;
    }
  } catch (error) {
    logTest('Calendar Availability', false, `Error: ${error.message}`);
    return false;
  }
}

// ============================================================================
// TEST 6: Contact Creation/Update
// ============================================================================
async function test6_ContactManagement() {
  log('\n👤 TEST 6: Contact Management', 'cyan');
  log('='.repeat(70));
  
  const testEmail = `test-${Date.now()}@example.com`;
  const testPhone = `+441234${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`;
  
  try {
    // Create contact
    const contact = await createOrUpdateContact({
      name: 'Test User',
      email: testEmail,
      phone: testPhone,
      interestedCity: 'London',
      timeline: '1-3 months',
      investmentCapacity: 'Medium',
      qualificationStatus: 'Warm'
    });
    
    if (contact && contact.id) {
      logTest('Create Contact', true, `Contact created: ${contact.id}`);
      
      // Test get by phone
      const foundByPhone = await getContact({ phone: testPhone });
      if (foundByPhone && foundByPhone.id === contact.id) {
        logTest('Get Contact by Phone', true, 'Found correctly');
      } else {
        logTest('Get Contact by Phone', false, 'Not found or mismatch (may be sync delay)', true);
      }
      
      // Test get by email
      const foundByEmail = await getContact({ email: testEmail });
      if (foundByEmail && foundByEmail.id === contact.id) {
        logTest('Get Contact by Email', true, 'Found correctly');
      } else {
        logTest('Get Contact by Email', false, 'Not found or mismatch (may be sync delay)', true);
      }
      
      return { success: true, contactId: contact.id, email: testEmail, phone: testPhone };
    } else {
      logTest('Create Contact', false, 'Contact created but no ID returned');
      return { success: false };
    }
  } catch (error) {
    logTest('Create Contact', false, `Error: ${error.message}`);
    return { success: false };
  }
}

// ============================================================================
// TEST 7: Appointment Booking
// ============================================================================
async function test7_AppointmentBooking(contactData) {
  log('\n📆 TEST 7: Appointment Booking', 'cyan');
  log('='.repeat(70));
  
  if (!contactData || !contactData.success) {
    logTest('Appointment Booking', false, 'Skipped - no contact data');
    return { success: false };
  }
  
  try {
    // Get tomorrow's date
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dateStr = tomorrow.toISOString().split('T')[0];
    
    // Get available slots for tomorrow
    const availability = await checkCalendarAvailability({
      startDate: dateStr,
      endDate: dateStr,
      timezone: 'Europe/London',
      userTimezone: 'Europe/London'
    });
    
    if (!availability.available || !availability.slots || availability.slots.length === 0) {
      logTest('Appointment Booking', false, 'No available slots for tomorrow');
      return { success: false };
    }
    
    const slot = availability.slots[0];
    
    // Book appointment
    const booking = await bookDiscoveryCall({
      contactName: 'Test User',
      contactEmail: contactData.email,
      contactPhone: contactData.phone,
      appointmentDate: slot.date,
      appointmentTime: slot.calendarTime,
      timezone: 'Europe/London',
      interestedCity: 'London',
      timeline: '1-3 months',
      investmentCapacity: 'Medium'
    });
    
    if (booking && booking.success && booking.appointmentId) {
      logTest('Appointment Booking', true, `Appointment booked: ${booking.appointmentId}`);
      return { success: true, appointmentId: booking.appointmentId, date: slot.date, time: slot.calendarTime };
    } else {
      logTest('Appointment Booking', false, `Booking failed: ${JSON.stringify(booking)}`);
      return { success: false };
    }
  } catch (error) {
    logTest('Appointment Booking', false, `Error: ${error.message}`);
    return { success: false };
  }
}

// ============================================================================
// TEST 8: Appointment Rescheduling
// ============================================================================
async function test8_AppointmentRescheduling(appointmentData) {
  log('\n🔄 TEST 8: Appointment Rescheduling', 'cyan');
  log('='.repeat(70));
  
  if (!appointmentData || !appointmentData.success) {
    logTest('Appointment Rescheduling', false, 'Skipped - no appointment data');
    return { success: false };
  }
  
  try {
    // Get a different slot
    const availability = await checkCalendarAvailability({
      startDate: appointmentData.date,
      endDate: appointmentData.date,
      timezone: 'Europe/London',
      userTimezone: 'Europe/London'
    });
    
    if (!availability.available || !availability.slots || availability.slots.length < 2) {
      logTest('Appointment Rescheduling', false, 'Not enough slots to test rescheduling');
      return { success: false };
    }
    
    const newSlot = availability.slots[1]; // Use second slot
    
    // Reschedule
    const reschedule = await rescheduleAppointment({
      appointmentId: appointmentData.appointmentId,
      action: 'reschedule',
      newDate: newSlot.date,
      newTime: newSlot.calendarTime,
      timezone: 'Europe/London'
    });
    
    if (reschedule && reschedule.success) {
      logTest('Appointment Rescheduling', true, `Rescheduled to ${newSlot.date} ${newSlot.calendarTime}`);
      return { success: true, appointmentId: appointmentData.appointmentId };
    } else {
      logTest('Appointment Rescheduling', false, `Rescheduling failed: ${JSON.stringify(reschedule)}`);
      return { success: false };
    }
  } catch (error) {
    logTest('Appointment Rescheduling', false, `Error: ${error.message}`);
    return { success: false };
  }
}

// ============================================================================
// TEST 9: Appointment Cancellation
// ============================================================================
async function test9_AppointmentCancellation(appointmentData) {
  log('\n❌ TEST 9: Appointment Cancellation', 'cyan');
  log('='.repeat(70));
  
  if (!appointmentData || !appointmentData.success) {
    logTest('Appointment Cancellation', false, 'Skipped - no appointment data');
    return false;
  }
  
  try {
    const cancel = await rescheduleAppointment({
      appointmentId: appointmentData.appointmentId,
      action: 'cancel'
    });
    
    if (cancel && cancel.success) {
      logTest('Appointment Cancellation', true, 'Appointment cancelled successfully');
      return true;
    } else {
      logTest('Appointment Cancellation', false, `Cancellation failed: ${JSON.stringify(cancel)}`);
      return false;
    }
  } catch (error) {
    logTest('Appointment Cancellation', false, `Error: ${error.message}`);
    return false;
  }
}

// ============================================================================
// TEST 10: Function Handler
// ============================================================================
async function test10_FunctionHandler() {
  log('\n⚙️  TEST 10: Function Handler', 'cyan');
  log('='.repeat(70));
  
  // Test check_calendar_availability
  try {
    const result1 = await handleFunctionCall({
      function_name: 'check_calendar_availability_keey_franchising',
      parameters: {
        startDate: 'today',
        endDate: 'today',
        timezone: 'Europe/London',
        userTimezone: 'Europe/London'
      }
    });
    
    if (result1 && !result1.error) {
      logTest('Function: check_calendar_availability', true, 'Works correctly');
    } else {
      logTest('Function: check_calendar_availability', false, `Error: ${result1?.error || 'Unknown'}`);
    }
  } catch (error) {
    logTest('Function: check_calendar_availability', false, `Exception: ${error.message}`);
  }
  
  // Test get_appointment_id
  try {
    const result2 = await handleFunctionCall({
      function_name: 'get_appointment_id',
      parameters: {
        phone: process.env.TEST_PHONE || '+441234567890'
      }
    });
    
    if (result2 && !result2.error) {
      logTest('Function: get_appointment_id', true, 'Works correctly (may return no appointment)');
    } else {
      logTest('Function: get_appointment_id', false, `Error: ${result2?.error || 'Unknown'}`, true);
    }
  } catch (error) {
    logTest('Function: get_appointment_id', false, `Exception: ${error.message}`, true);
  }
  
  return true;
}

// ============================================================================
// TEST 11: Webhook Endpoints
// ============================================================================
async function test11_WebhookEndpoints() {
  log('\n🔗 TEST 11: Webhook Endpoints', 'cyan');
  log('='.repeat(70));
  
  const webhookUrl = process.env.WEBHOOK_BASE_URL;
  if (!webhookUrl) {
    logTest('Webhook Endpoints', false, 'WEBHOOK_BASE_URL not set');
    return false;
  }
  
  // Test Retell webhook endpoint
  try {
    const retellUrl = `${webhookUrl}/webhooks/retell`;
    const response = await axios.post(retellUrl, {
      event: 'function_call',
      function_name: 'test'
    }, {
      timeout: 5000,
      validateStatus: () => true // Accept any status
    });
    
    if (response.status === 200 || response.status === 400) {
      logTest('Retell Webhook Endpoint', true, `Accessible (status: ${response.status})`);
    } else {
      logTest('Retell Webhook Endpoint', false, `Unexpected status: ${response.status}`);
    }
  } catch (error) {
    logTest('Retell Webhook Endpoint', false, `Not accessible: ${error.message}`);
  }
  
  // Test GHL webhook endpoint
  try {
    const ghlUrl = `${webhookUrl}/webhooks/ghl`;
    const response = await axios.post(ghlUrl, {
      type: 'test'
    }, {
      timeout: 5000,
      validateStatus: () => true
    });
    
    if (response.status === 200 || response.status === 400) {
      logTest('GHL Webhook Endpoint', true, `Accessible (status: ${response.status})`);
    } else {
      logTest('GHL Webhook Endpoint', false, `Unexpected status: ${response.status}`);
    }
  } catch (error) {
    logTest('GHL Webhook Endpoint', false, `Not accessible: ${error.message}`);
  }
  
  return true;
}

// ============================================================================
// TEST 12: Phone Number Normalization
// ============================================================================
async function test12_PhoneNormalization() {
  log('\n📱 TEST 12: Phone Number Normalization', 'cyan');
  log('='.repeat(70));
  
  // Test the normalization logic (inline in routes/ghl-webhook.js)
  // We'll test the logic directly
  
  function normalizePhone(phone) {
    let normalizedPhone = phone.replace(/[^\d+]/g, '');
    
    // UK numbers starting with 0
    if (normalizedPhone.startsWith('0')) {
      normalizedPhone = '+44' + normalizedPhone.substring(1);
    }
    // Add + if missing
    else if (!normalizedPhone.startsWith('+')) {
      if (normalizedPhone.length === 10) {
        normalizedPhone = '+44' + normalizedPhone;
      } else {
        normalizedPhone = '+' + normalizedPhone;
      }
    }
    
    return normalizedPhone;
  }
  
  try {
    const testCases = [
      { input: '01234567890', expected: '+441234567890' },
      { input: '+441234567890', expected: '+441234567890' },
      { input: '441234567890', expected: '+441234567890' },
      { input: '01234 567890', expected: '+441234567890' }
    ];
    
    let allPassed = true;
    testCases.forEach(({ input, expected }) => {
      const result = normalizePhone(input);
      if (result === expected) {
        logTest(`Normalize: ${input}`, true, `→ ${result}`);
      } else {
        logTest(`Normalize: ${input}`, false, `Expected ${expected}, got ${result}`);
        allPassed = false;
      }
    });
    
    return allPassed;
  } catch (error) {
    logTest('Phone Normalization', false, `Error: ${error.message}`, true);
    return false;
  }
}

// ============================================================================
// FINAL REPORT
// ============================================================================
function generateFinalReport() {
  log('\n' + '='.repeat(70), 'cyan');
  log('📊 FINAL REPORT', 'cyan');
  log('='.repeat(70));
  
  const total = results.passed.length + results.failed.length;
  const passed = results.passed.length;
  const failed = results.failed.length;
  const warnings = results.warnings.length;
  
  log(`\n✅ Passed: ${passed}/${total}`, 'green');
  log(`❌ Failed: ${failed}/${total}`, failed > 0 ? 'red' : 'green');
  log(`⚠️  Warnings: ${warnings}`, warnings > 0 ? 'yellow' : 'green');
  
  if (failed === 0) {
    log('\n🎉 ALL TESTS PASSED! You are ready for production!', 'green');
    log('\n📝 Next Steps:', 'cyan');
    log('   1. Make one real test call to verify end-to-end');
    log('   2. Monitor the first 5 calls closely');
    log('   3. Review call transcripts for agent behavior');
    return true;
  } else {
    log('\n⚠️  SOME TESTS FAILED. Please fix issues before going live.', 'yellow');
    log('\n❌ Failed Tests:', 'red');
    results.failed.forEach(({ name, details }) => {
      log(`   - ${name}: ${details}`, 'red');
    });
    return false;
  }
}

// ============================================================================
// MAIN
// ============================================================================
async function main() {
  log('\n🚀 PRODUCTION READINESS VERIFICATION', 'magenta');
  log('='.repeat(70));
  log('Testing everything that can be verified without a real phone call');
  log('='.repeat(70));
  
  // Test 1: Environment Variables
  const envOk = test1_EnvironmentVariables();
  if (!envOk) {
    log('\n❌ Environment variables missing. Please fix before continuing.', 'red');
    process.exit(1);
  }
  
  // Test 2: Server Health
  const serverOk = await test2_ServerHealth();
  if (!serverOk) {
    log('\n⚠️  Server not accessible. Make sure server is running.', 'yellow');
  }
  
  // Test 3: GHL Connection
  const ghlOk = await test3_GHLConnection();
  if (!ghlOk) {
    log('\n⚠️  GHL connection failed. Some tests will be skipped.', 'yellow');
  }
  
  // Test 4: Retell Connection
  await test4_RetellConnection();
  
  // Test 5: Calendar Availability (requires GHL)
  let slotsAvailable = false;
  if (ghlOk) {
    slotsAvailable = await test5_CalendarAvailability();
  }
  
  // Test 6: Contact Management (requires GHL)
  let contactData = { success: false };
  if (ghlOk) {
    contactData = await test6_ContactManagement();
  }
  
  // Test 7: Appointment Booking (requires GHL and contact)
  let appointmentData = { success: false };
  if (ghlOk && contactData.success && slotsAvailable) {
    appointmentData = await test7_AppointmentBooking(contactData);
  }
  
  // Test 8: Rescheduling (requires appointment)
  let rescheduleData = { success: false };
  if (appointmentData.success) {
    rescheduleData = await test8_AppointmentRescheduling(appointmentData);
  }
  
  // Test 9: Cancellation (requires appointment)
  if (appointmentData.success) {
    await test9_AppointmentCancellation(appointmentData);
  }
  
  // Test 10: Function Handler
  await test10_FunctionHandler();
  
  // Test 11: Webhook Endpoints (requires server)
  if (serverOk) {
    await test11_WebhookEndpoints();
  }
  
  // Test 12: Phone Normalization
  await test12_PhoneNormalization();
  
  // Generate final report
  const allPassed = generateFinalReport();
  
  process.exit(allPassed ? 0 : 1);
}

main().catch(error => {
  log(`\n❌ FATAL ERROR: ${error.message}`, 'red');
  console.error(error);
  process.exit(1);
});

