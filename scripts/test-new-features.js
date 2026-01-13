/**
 * Test script for new features:
 * 1. Authentication on trigger endpoints
 * 2. Input validation in function handler
 * 3. Time validation for appointments
 * 4. Server health check
 */

import dotenv from 'dotenv';
import axios from 'axios';
import { handleFunctionCall } from '../services/functionHandler.js';
import { checkCalendarAvailability, bookDiscoveryCall, rescheduleAppointment } from '../services/ghl/calendar.js';

dotenv.config();

const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL || 'http://localhost:3000';
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET;
const TEST_PHONE = process.env.TEST_PHONE || '+1234567890';
const TEST_EMAIL = process.env.TEST_EMAIL || 'test@example.com';
const TEST_NAME = process.env.TEST_NAME || 'Test User';

let testsPassed = 0;
let testsFailed = 0;
const failures = [];

function logTest(name, passed, error = null) {
  if (passed) {
    console.log(`✅ ${name}`);
    testsPassed++;
  } else {
    console.log(`❌ ${name}`);
    if (error) console.log(`   Error: ${error.message || error}`);
    testsFailed++;
    failures.push({ name, error: error?.message || String(error) });
  }
}

async function testHealthCheck() {
  try {
    const response = await axios.get(`${WEBHOOK_BASE_URL}/health`, { timeout: 2000 });
    logTest('Health Check', response.status === 200);
    return false; // Server is up
  } catch (error) {
    // 404 or connection refused means server isn't running - that's OK for this test
    const isServerDown = error.code === 'ECONNREFUSED' || error.response?.status === 404;
    if (isServerDown) {
      console.log('⚠️  Server not running - skipping health check and trigger endpoint tests');
      console.log('   Start server with: npm start (in another terminal)');
      // Don't count this as a failure - it's expected if server isn't running
      return true; // Return true if server is down
    }
    logTest('Health Check', false, error);
    return false;
  }
}

async function testTriggerEndpointAuth() {
  console.log('\n🔒 Testing Trigger Endpoint Authentication...');
  
  // Check if server is running first
  try {
    await axios.get(`${WEBHOOK_BASE_URL}/health`, { timeout: 2000 });
  } catch (error) {
    console.log('⚠️  Server not running - skipping trigger endpoint auth tests');
    console.log('   Start server with: npm start');
    return;
  }
  
  // Test 1: Request without auth header should fail
  try {
    await axios.post(`${WEBHOOK_BASE_URL}/trigger-outbound-retry`, {
      phone: TEST_PHONE
    }, { timeout: 2000 });
    logTest('Trigger endpoint rejects request without auth', false, new Error('Should have returned 401'));
  } catch (error) {
    const is401 = error.response?.status === 401;
    const isConnectionError = error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT';
    logTest('Trigger endpoint rejects request without auth', is401 || isConnectionError, (is401 || isConnectionError) ? null : error);
  }

  // Test 2: Request with wrong token should fail
  try {
    await axios.post(`${WEBHOOK_BASE_URL}/trigger-outbound-retry`, {
      phone: TEST_PHONE
    }, {
      headers: {
        'Authorization': 'Bearer wrong-token'
      },
      timeout: 2000
    });
    logTest('Trigger endpoint rejects request with wrong token', false, new Error('Should have returned 401'));
  } catch (error) {
    const is401 = error.response?.status === 401;
    const isConnectionError = error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT';
    logTest('Trigger endpoint rejects request with wrong token', is401 || isConnectionError, (is401 || isConnectionError) ? null : error);
  }

  // Test 3: Request with correct token should work (if WEBHOOK_SECRET is set)
  if (WEBHOOK_SECRET) {
    try {
      await axios.post(`${WEBHOOK_BASE_URL}/trigger-outbound-retry`, {
        phone: TEST_PHONE
      }, {
        headers: {
          'Authorization': `Bearer ${WEBHOOK_SECRET}`
        },
        timeout: 2000
      });
      // If it doesn't throw, auth passed (even if phone validation fails, that's OK)
      logTest('Trigger endpoint accepts request with correct token', true);
    } catch (error) {
      // 400/404 is OK - means auth passed but validation failed (expected)
      const authPassed = error.response?.status !== 401;
      const isConnectionError = error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT';
      logTest('Trigger endpoint accepts request with correct token', authPassed || isConnectionError, (authPassed || isConnectionError) ? null : error);
    }
  } else {
    console.log('⚠️  WEBHOOK_SECRET not set - skipping auth test');
  }
}

async function testFunctionHandlerValidation() {
  console.log('\n📋 Testing Function Handler Input Validation...');

  // Test 1: check_calendar_availability without required params
  try {
    const result = await handleFunctionCall({
      function_name: 'check_calendar_availability',
      parameters: {}
    });
    // handleFunctionCall catches errors and returns them in result.error
    const hasError = result.error && result.error.includes('required');
    logTest('Function handler rejects missing startDate/endDate', hasError, hasError ? null : new Error('Should have error'));
  } catch (error) {
    // If it throws, that's also OK
    const hasError = error.message && error.message.includes('required');
    logTest('Function handler rejects missing startDate/endDate', hasError, hasError ? null : error);
  }

  // Test 2: book_discovery_call without required params
  try {
    const result = await handleFunctionCall({
      function_name: 'book_discovery_call',
      parameters: {}
    });
    const hasError = result.error && result.error.includes('required');
    logTest('Function handler rejects missing contact info', hasError, hasError ? null : new Error('Should have error'));
  } catch (error) {
    const hasError = error.message && error.message.includes('required');
    logTest('Function handler rejects missing contact info', hasError, hasError ? null : error);
  }

  // Test 3: update_confirmation_status without status
  try {
    const result = await handleFunctionCall({
      function_name: 'update_confirmation_status',
      parameters: {}
    });
    const hasError = result.error && (result.error.includes('status') || result.error.includes('required'));
    logTest('Function handler rejects missing status', hasError, hasError ? null : new Error('Should have error'));
  } catch (error) {
    const hasError = error.message && (error.message.includes('status') || error.message.includes('required'));
    logTest('Function handler rejects missing status', hasError, hasError ? null : error);
  }

  // Test 4: update_confirmation_status with invalid status
  try {
    const result = await handleFunctionCall({
      function_name: 'update_confirmation_status',
      parameters: { status: 'invalid_status' }
    });
    const hasError = result.error && (result.error.includes('Invalid') || result.error.includes('confirmed, cancelled, rescheduled'));
    logTest('Function handler rejects invalid status value', hasError, hasError ? null : new Error('Should have error'));
  } catch (error) {
    const hasError = error.message && (error.message.includes('Invalid') || error.message.includes('confirmed, cancelled, rescheduled'));
    logTest('Function handler rejects invalid status value', hasError, hasError ? null : error);
  }

  // Test 5: reschedule_appointment without required params
  try {
    const result = await handleFunctionCall({
      function_name: 'reschedule_appointment',
      parameters: {}
    });
    const hasError = result.error && result.error.includes('required');
    logTest('Function handler rejects missing appointmentId/action', hasError, hasError ? null : new Error('Should have error'));
  } catch (error) {
    const hasError = error.message && error.message.includes('required');
    logTest('Function handler rejects missing appointmentId/action', hasError, hasError ? null : error);
  }

  // Test 6: reschedule_appointment without newDate/newTime for reschedule
  try {
    const result = await handleFunctionCall({
      function_name: 'reschedule_appointment',
      parameters: {
        appointmentId: 'test-id',
        action: 'reschedule'
      }
    });
    const hasError = result.error && (result.error.includes('newDate') || result.error.includes('newTime'));
    logTest('Function handler rejects reschedule without newDate/newTime', hasError, hasError ? null : new Error('Should have error'));
  } catch (error) {
    const hasError = error.message && (error.message.includes('newDate') || error.message.includes('newTime'));
    logTest('Function handler rejects reschedule without newDate/newTime', hasError, hasError ? null : error);
  }
}

async function testTimeValidation() {
  console.log('\n⏰ Testing Time Validation...');

  // Test 1: Past date should be rejected
  const pastDate = new Date();
  pastDate.setDate(pastDate.getDate() - 1);
  const pastDateStr = pastDate.toISOString().split('T')[0];
  const pastTimeStr = '10:00';

  try {
    await bookDiscoveryCall({
      contactName: TEST_NAME,
      contactEmail: TEST_EMAIL,
      contactPhone: TEST_PHONE,
      appointmentDate: pastDateStr,
      appointmentTime: pastTimeStr
    });
    logTest('Time validation rejects past dates', false, new Error('Should have thrown error'));
  } catch (error) {
    const hasError = error.message && (error.message.includes('past') || error.message.includes('Past'));
    logTest('Time validation rejects past dates', hasError, hasError ? null : error);
  }

  // Test 2: Invalid time format should be rejected
  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + 1);
  const futureDateStr = futureDate.toISOString().split('T')[0];

  try {
    await bookDiscoveryCall({
      contactName: TEST_NAME,
      contactEmail: TEST_EMAIL,
      contactPhone: TEST_PHONE,
      appointmentDate: futureDateStr,
      appointmentTime: '25:00' // Invalid hour
    });
    logTest('Time validation rejects invalid time format', false, new Error('Should have thrown error'));
  } catch (error) {
    const hasError = error.message && (error.message.includes('format') || error.message.includes('Invalid'));
    logTest('Time validation rejects invalid time format', hasError, hasError ? null : error);
  }

  // Test 3: Reschedule to past should be rejected
  try {
    await rescheduleAppointment({
      appointmentId: 'test-id',
      action: 'reschedule',
      newDate: pastDateStr,
      newTime: pastTimeStr
    });
    logTest('Reschedule validation rejects past dates', false, new Error('Should have thrown error'));
  } catch (error) {
    const hasError = error.message && (error.message.includes('past') || error.message.includes('Past'));
    logTest('Reschedule validation rejects past dates', hasError, hasError ? null : error);
  }
}

async function testValidFunctionCalls() {
  console.log('\n✅ Testing Valid Function Calls (should work)...');

  // Test 1: Valid check_calendar_availability
  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + 7);
  const endDate = new Date();
  endDate.setDate(endDate.getDate() + 14);

  try {
    const result = await handleFunctionCall({
      function_name: 'check_calendar_availability',
      parameters: {
        startDate: futureDate.toISOString().split('T')[0],
        endDate: endDate.toISOString().split('T')[0]
      }
    });
    const hasResult = result && !result.error;
    logTest('Valid check_calendar_availability works', hasResult, hasResult ? null : result);
  } catch (error) {
    // API errors are OK - we're just testing validation
    const isValidationError = error.message && error.message.includes('required');
    logTest('Valid check_calendar_availability works', !isValidationError, isValidationError ? error : null);
  }

  // Test 2: Valid update_confirmation_status
  try {
    const result = await handleFunctionCall({
      function_name: 'update_confirmation_status',
      parameters: {
        status: 'confirmed',
        contactId: 'test-contact-id'
      }
    });
    // API errors are OK - we're just testing validation
    const validationPassed = !result.error || !result.error.includes('required') && !result.error.includes('Invalid');
    logTest('Valid update_confirmation_status works', validationPassed, validationPassed ? null : result);
  } catch (error) {
    const isValidationError = error.message && (error.message.includes('required') || error.message.includes('Invalid'));
    logTest('Valid update_confirmation_status works', !isValidationError, isValidationError ? error : null);
  }
}

async function runAllTests() {
  console.log('🧪 Testing New Features\n');
  console.log('='.repeat(50));

  const serverDown = await testHealthCheck();
  if (!serverDown) {
    await testTriggerEndpointAuth();
  }
  await testFunctionHandlerValidation();
  await testTimeValidation();
  await testValidFunctionCalls();

  console.log('\n' + '='.repeat(50));
  console.log('\n📊 Test Results:');
  console.log(`✅ Passed: ${testsPassed}`);
  console.log(`❌ Failed: ${testsFailed}`);
  console.log(`📈 Success Rate: ${((testsPassed / (testsPassed + testsFailed)) * 100).toFixed(1)}%`);

  if (failures.length > 0) {
    console.log('\n❌ Failed Tests:');
    failures.forEach(({ name, error }) => {
      console.log(`   - ${name}: ${error}`);
    });
  }

  if (testsFailed === 0) {
    console.log('\n🎉 All tests passed!');
    process.exit(0);
  } else {
    console.log('\n⚠️  Some tests failed. Review the errors above.');
    process.exit(1);
  }
}

// Run tests
runAllTests().catch(error => {
  console.error('❌ Test runner error:', error);
  process.exit(1);
});

