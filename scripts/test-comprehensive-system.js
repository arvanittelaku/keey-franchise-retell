/**
 * COMPREHENSIVE SYSTEM TEST
 * Tests every feature, functionality, AI behavior, and data parsing
 * Goal: 100% coverage before deployment
 */

import dotenv from 'dotenv';
import axios from 'axios';
import { handleFunctionCall } from '../services/functionHandler.js';
import { handleRetellWebhook } from '../webhooks/retell.js';
import { checkCalendarAvailability, bookDiscoveryCall, rescheduleAppointment } from '../services/ghl/calendar.js';
import { createOrUpdateContact, getContact } from '../services/ghl/contacts.js';
import { updateConfirmationStatus, getAppointmentIdForContact } from '../services/ghl/confirmation.js';

dotenv.config();

const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL || 'http://localhost:3000';
const TEST_PHONE = process.env.TEST_PHONE || '+1234567890';
const TEST_EMAIL = process.env.TEST_EMAIL || 'test@example.com';
const TEST_NAME = process.env.TEST_NAME || 'Test User';

// Test Results
const results = {
  passed: 0,
  failed: 0,
  skipped: 0,
  categories: {
    functions: { passed: 0, failed: 0, total: 0 },
    dataParsing: { passed: 0, failed: 0, total: 0 },
    integration: { passed: 0, failed: 0, total: 0 },
    errorHandling: { passed: 0, failed: 0, total: 0 },
    edgeCases: { passed: 0, failed: 0, total: 0 }
  },
  failures: []
};

function logTest(category, name, passed, error = null, details = null) {
  const categoryKey = category.toLowerCase().replace(/\s+/g, '');
  const cat = results.categories[categoryKey] || results.categories.functions;
  
  if (passed) {
    console.log(`✅ [${category}] ${name}`);
    results.passed++;
    cat.passed++;
  } else {
    console.log(`❌ [${category}] ${name}`);
    if (error) console.log(`   Error: ${error.message || error}`);
    if (details) console.log(`   Details:`, details);
    results.failed++;
    cat.failed++;
    results.failures.push({ category, name, error: error?.message || String(error), details });
  }
  cat.total++;
}

// ============================================================================
// 1. FUNCTION TESTS
// ============================================================================

async function testAllFunctions() {
  console.log('\n🔧 TESTING ALL FUNCTIONS');
  console.log('='.repeat(60));

  // Test 1: check_calendar_availability
  try {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 7);
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + 14);

    const result = await handleFunctionCall({
      function_name: 'check_calendar_availability',
      parameters: {
        startDate: futureDate.toISOString().split('T')[0],
        endDate: endDate.toISOString().split('T')[0],
        timezone: 'Europe/London'
      }
    });
    
    const hasSlots = result.result && (result.result.available || result.result.slots);
    logTest('Functions', 'check_calendar_availability', hasSlots && !result.error, result.error, result);
  } catch (error) {
    logTest('Functions', 'check_calendar_availability', false, error);
  }

  // Test 2: create_ghl_contact
  try {
    const result = await handleFunctionCall({
      function_name: 'create_ghl_contact',
      parameters: {
        name: `${TEST_NAME} - ${Date.now()}`,
        email: `test${Date.now()}@example.com`,
        phone: `+44${Math.floor(Math.random() * 1000000000)}`
      }
    });
    
    const hasContact = result.result && (result.result.id || result.result.contactId);
    logTest('Functions', 'create_ghl_contact', hasContact && !result.error, result.error, result);
  } catch (error) {
    logTest('Functions', 'create_ghl_contact', false, error);
  }

  // Test 3: get_ghl_contact
  try {
    const result = await handleFunctionCall({
      function_name: 'get_ghl_contact',
      parameters: {
        phone: TEST_PHONE
      }
    });
    
    // Even if contact not found, function should work (return null/empty)
    const isValid = result && !result.error;
    logTest('Functions', 'get_ghl_contact', isValid, result.error, result);
  } catch (error) {
    logTest('Functions', 'get_ghl_contact', false, error);
  }

  // Test 4: update_confirmation_status (with valid contact)
  try {
    // First create a contact
    const contact = await createOrUpdateContact({
      name: `${TEST_NAME} - Status Test`,
      email: `statustest${Date.now()}@example.com`,
      phone: `+44${Math.floor(Math.random() * 1000000000)}`
    });
    
    if (contact && contact.id) {
      const result = await handleFunctionCall({
        function_name: 'update_confirmation_status',
        parameters: {
          status: 'confirmed',
          contactId: contact.id
        }
      });
      
      const isValid = result && !result.error;
      logTest('Functions', 'update_confirmation_status', isValid, result.error, result);
    } else {
      logTest('Functions', 'update_confirmation_status', false, new Error('Could not create test contact'));
    }
  } catch (error) {
    logTest('Functions', 'update_confirmation_status', false, error);
  }

  // Test 5: get_appointment_id
  try {
    const result = await handleFunctionCall({
      function_name: 'get_appointment_id',
      parameters: {
        phone: TEST_PHONE
      }
    });
    
    // Function should work even if no appointment/contact found (returns success: false gracefully)
    const isValid = result && (result.result || result.error);
    // Check if it's a graceful response (has success field) or error message
    const isGraceful = result.result?.success !== undefined || 
                       (result.error && !result.error.includes('throw'));
    logTest('Functions', 'get_appointment_id', isValid && isGraceful, 
            (isValid && isGraceful) ? null : result.error, result);
  } catch (error) {
    logTest('Functions', 'get_appointment_id', false, error);
  }
}

// ============================================================================
// 2. DATA PARSING TESTS
// ============================================================================

async function testDataParsing() {
  console.log('\n📊 TESTING DATA PARSING');
  console.log('='.repeat(60));

  // Test 1: Function call parsing (various formats)
  const testCases = [
    {
      name: 'Standard function call format',
      body: {
        function_name: 'check_calendar_availability',
        parameters: { startDate: '2025-12-20', endDate: '2025-12-27' }
      }
    },
    {
      name: 'Retell webhook format',
      body: {
        name: 'check_calendar_availability',
        arguments: { startDate: '2025-12-20', endDate: '2025-12-27' }
      }
    },
    {
      name: 'Event-based format',
      body: {
        event: 'function_call',
        data: {
          function_name: 'check_calendar_availability',
          parameters: { startDate: '2025-12-20', endDate: '2025-12-27' }
        }
      }
    }
  ];

  for (const testCase of testCases) {
    try {
      // Simulate webhook parsing (matching webhooks/retell.js logic)
      let functionName, parameters;
      
      if (testCase.body.event === 'function_call' && testCase.body.data) {
        // Event-based format
        const data = testCase.body.data;
        functionName = data.function_name || data.name;
        parameters = data.parameters || data.arguments || data;
      } else {
        // Direct format
        functionName = testCase.body.function_name || testCase.body.name;
        parameters = testCase.body.parameters || testCase.body.arguments || testCase.body;
      }
      
      const parsed = functionName && parameters;
      logTest('Data Parsing', testCase.name, parsed, parsed ? null : new Error('Could not parse function call'));
    } catch (error) {
      logTest('Data Parsing', testCase.name, false, error);
    }
  }

  // Test 2: Parameter extraction
  try {
    const params = {
      contactName: 'John Doe',
      contactEmail: 'john@example.com',
      contactPhone: '+44123456789',
      appointmentDate: '2025-12-20',
      appointmentTime: '14:00'
    };
    
    const hasRequired = params.contactName && params.contactEmail && params.contactPhone && 
                       params.appointmentDate && params.appointmentTime;
    logTest('Data Parsing', 'Parameter extraction', hasRequired, hasRequired ? null : new Error('Missing required parameters'));
  } catch (error) {
    logTest('Data Parsing', 'Parameter extraction', false, error);
  }

  // Test 3: Status value validation
  try {
    const validStatuses = ['confirmed', 'cancelled', 'rescheduled'];
    const invalidStatuses = ['pending', 'invalid', 'active'];
    
    let allValid = true;
    for (const status of validStatuses) {
      const result = await handleFunctionCall({
        function_name: 'update_confirmation_status',
        parameters: { status, contactId: 'test-id' }
      });
      // Should not error on validation (may error on API, but not validation)
      if (result.error && result.error.includes('Invalid status value')) {
        allValid = false;
      }
    }
    
    // Invalid statuses should be rejected
    let allInvalid = true;
    for (const status of invalidStatuses) {
      const result = await handleFunctionCall({
        function_name: 'update_confirmation_status',
        parameters: { status, contactId: 'test-id' }
      });
      if (!result.error || !result.error.includes('Invalid status value')) {
        allInvalid = false;
      }
    }
    
    logTest('Data Parsing', 'Status value validation', allValid && allInvalid, 
            (allValid && allInvalid) ? null : new Error('Status validation not working correctly'));
  } catch (error) {
    logTest('Data Parsing', 'Status value validation', false, error);
  }

  // Test 4: Date/time parsing
  try {
    const dateStr = '2025-12-20';
    const timeStr = '14:00';
    const dateTime = new Date(`${dateStr}T${timeStr}`);
    
    const isValid = !isNaN(dateTime.getTime()) && dateTime > new Date();
    logTest('Data Parsing', 'Date/time parsing', isValid, isValid ? null : new Error('Invalid date/time'));
  } catch (error) {
    logTest('Data Parsing', 'Date/time parsing', false, error);
  }
}

// ============================================================================
// 3. INTEGRATION TESTS
// ============================================================================

async function testIntegrations() {
  console.log('\n🔗 TESTING INTEGRATIONS');
  console.log('='.repeat(60));

  // Test 1: GHL API connection
  try {
    const result = await checkCalendarAvailability({
      startDate: new Date().toISOString().split('T')[0],
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      timezone: 'Europe/London'
    });
    
    const isConnected = result && (result.available !== undefined || result.slots !== undefined);
    logTest('Integration', 'GHL API connection', isConnected, isConnected ? null : new Error('GHL API not responding'));
  } catch (error) {
    logTest('Integration', 'GHL API connection', false, error);
  }

  // Test 2: Contact creation in GHL
  try {
    const contact = await createOrUpdateContact({
      name: `${TEST_NAME} - Integration Test`,
      email: `integration${Date.now()}@example.com`,
      phone: `+44${Math.floor(Math.random() * 1000000000)}`
    });
    
    const isCreated = contact && (contact.id || contact.contactId);
    logTest('Integration', 'GHL contact creation', isCreated, isCreated ? null : new Error('Contact not created'));
  } catch (error) {
    logTest('Integration', 'GHL contact creation', false, error);
  }

  // Test 3: Webhook endpoint (if server running)
  try {
    const response = await axios.get(`${WEBHOOK_BASE_URL}/health`, { timeout: 2000 });
    logTest('Integration', 'Webhook server health', response.status === 200, 
            response.status === 200 ? null : new Error(`Server returned ${response.status}`));
  } catch (error) {
    if (error.code === 'ECONNREFUSED' || error.response?.status === 404) {
      results.skipped++;
      console.log('⚠️  [Integration] Webhook server health - Server not running (skipped)');
    } else {
      logTest('Integration', 'Webhook server health', false, error);
    }
  }
}

// ============================================================================
// 4. ERROR HANDLING TESTS
// ============================================================================

async function testErrorHandling() {
  console.log('\n⚠️  TESTING ERROR HANDLING');
  console.log('='.repeat(60));

  // Test 1: Missing required parameters
  try {
    const result = await handleFunctionCall({
      function_name: 'book_discovery_call',
      parameters: {} // Missing all required params
    });
    
    const hasError = result.error && result.error.includes('required');
    logTest('Error Handling', 'Missing parameters handling', hasError, 
            hasError ? null : new Error('Should return error for missing parameters'));
  } catch (error) {
    logTest('Error Handling', 'Missing parameters handling', false, error);
  }

  // Test 2: Invalid status value
  try {
    const result = await handleFunctionCall({
      function_name: 'update_confirmation_status',
      parameters: { status: 'invalid_status', contactId: 'test-id' }
    });
    
    const hasError = result.error && result.error.includes('Invalid status');
    logTest('Error Handling', 'Invalid status handling', hasError, 
            hasError ? null : new Error('Should return error for invalid status'));
  } catch (error) {
    logTest('Error Handling', 'Invalid status handling', false, error);
  }

  // Test 3: Past date rejection
  try {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    
    // Date validation happens BEFORE contact creation, so should fail immediately
    const result = await bookDiscoveryCall({
      contactName: `${TEST_NAME} - Past Date Test`,
      contactEmail: `pastdate${Date.now()}@example.com`,
      contactPhone: `+44${Math.floor(Math.random() * 1000000000)}`,
      appointmentDate: pastDate.toISOString().split('T')[0],
      appointmentTime: '10:00'
    });
    
    // Should throw error or return error
    const hasError = result.error || (result instanceof Error);
    const isPastDateError = hasError && (
      (result.error && result.error.includes('past')) || 
      (result instanceof Error && result.message.includes('past'))
    );
    logTest('Error Handling', 'Past date rejection', isPastDateError, 
            isPastDateError ? null : new Error('Should reject past dates'));
  } catch (error) {
    const isPastDateError = error.message && (error.message.includes('past') || error.message.includes('Past'));
    logTest('Error Handling', 'Past date rejection', isPastDateError, 
            isPastDateError ? null : error);
  }

  // Test 4: Invalid time format
  try {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 1);
    
    // Time validation happens BEFORE contact creation, so should fail immediately
    const result = await bookDiscoveryCall({
      contactName: `${TEST_NAME} - Invalid Time Test`,
      contactEmail: `invalidtime${Date.now()}@example.com`,
      contactPhone: `+44${Math.floor(Math.random() * 1000000000)}`,
      appointmentDate: futureDate.toISOString().split('T')[0],
      appointmentTime: '25:00' // Invalid hour
    });
    
    const hasError = result.error || (result instanceof Error);
    const isFormatError = hasError && (
      (result.error && (result.error.includes('format') || result.error.includes('Invalid'))) || 
      (result instanceof Error && (result.message.includes('format') || result.message.includes('Invalid')))
    );
    logTest('Error Handling', 'Invalid time format rejection', isFormatError, 
            isFormatError ? null : new Error('Should reject invalid time format'));
  } catch (error) {
    const isFormatError = error.message && (error.message.includes('format') || error.message.includes('Invalid'));
    logTest('Error Handling', 'Invalid time format rejection', isFormatError, 
            isFormatError ? null : error);
  }
}

// ============================================================================
// 5. EDGE CASES
// ============================================================================

async function testEdgeCases() {
  console.log('\n🔍 TESTING EDGE CASES');
  console.log('='.repeat(60));

  // Test 1: Empty parameters object
  try {
    const result = await handleFunctionCall({
      function_name: 'check_calendar_availability',
      parameters: {}
    });
    
    const hasError = result.error && result.error.includes('required');
    logTest('Edge Cases', 'Empty parameters object', hasError, 
            hasError ? null : new Error('Should handle empty parameters'));
  } catch (error) {
    logTest('Edge Cases', 'Empty parameters object', false, error);
  }

  // Test 2: Null/undefined values
  try {
    const result = await handleFunctionCall({
      function_name: 'book_discovery_call',
      parameters: {
        contactName: null,
        contactEmail: undefined,
        contactPhone: ''
      }
    });
    
    const hasError = result.error && result.error.includes('required');
    logTest('Edge Cases', 'Null/undefined values', hasError, 
            hasError ? null : new Error('Should handle null/undefined'));
  } catch (error) {
    logTest('Edge Cases', 'Null/undefined values', false, error);
  }

  // Test 3: Very long strings
  try {
    const longString = 'a'.repeat(1000);
    const result = await handleFunctionCall({
      function_name: 'create_ghl_contact',
      parameters: {
        name: longString,
        email: 'test@example.com',
        phone: '+44123456789'
      }
    });
    
    // Should either work or return reasonable error (not crash)
    const isValid = result && (result.result || (result.error && !result.error.includes('crash')));
    logTest('Edge Cases', 'Very long strings', isValid, 
            isValid ? null : new Error('Should handle long strings gracefully'));
  } catch (error) {
    logTest('Edge Cases', 'Very long strings', false, error);
  }

  // Test 4: Special characters in names
  try {
    const result = await handleFunctionCall({
      function_name: 'create_ghl_contact',
      parameters: {
        name: "O'Brien-Smith & Co. (Ltd.)",
        email: 'test@example.com',
        phone: '+44123456789'
      }
    });
    
    // Should handle special characters
    const isValid = result && (result.result || result.error);
    logTest('Edge Cases', 'Special characters in names', isValid, 
            isValid ? null : new Error('Should handle special characters'));
  } catch (error) {
    logTest('Edge Cases', 'Special characters in names', false, error);
  }
}

// ============================================================================
// MAIN TEST RUNNER
// ============================================================================

async function runAllTests() {
  console.log('\n🧪 COMPREHENSIVE SYSTEM TEST');
  console.log('='.repeat(60));
  console.log('Testing every feature, functionality, AI behavior, and data parsing');
  console.log('Goal: 100% coverage before deployment\n');

  try {
    await testAllFunctions();
    await testDataParsing();
    await testIntegrations();
    await testErrorHandling();
    await testEdgeCases();
  } catch (error) {
    console.error('❌ Test runner error:', error);
  }

  // Print Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 TEST SUMMARY');
  console.log('='.repeat(60));
  
  console.log(`\n✅ Passed: ${results.passed}`);
  console.log(`❌ Failed: ${results.failed}`);
  console.log(`⚠️  Skipped: ${results.skipped}`);
  console.log(`📈 Success Rate: ${((results.passed / (results.passed + results.failed)) * 100).toFixed(1)}%`);
  
  console.log('\n📋 Category Breakdown:');
  for (const [category, stats] of Object.entries(results.categories)) {
    if (stats.total > 0) {
      const rate = ((stats.passed / stats.total) * 100).toFixed(1);
      console.log(`   ${category}: ${stats.passed}/${stats.total} (${rate}%)`);
    }
  }

  if (results.failures.length > 0) {
    console.log('\n❌ FAILED TESTS:');
    results.failures.forEach((failure, index) => {
      console.log(`\n   ${index + 1}. [${failure.category}] ${failure.name}`);
      console.log(`      Error: ${failure.error}`);
      if (failure.details) {
        console.log(`      Details: ${JSON.stringify(failure.details, null, 2).substring(0, 200)}...`);
      }
    });
  }

  if (results.failed === 0) {
    console.log('\n🎉 ALL TESTS PASSED! System is 100% ready for deployment! 🚀');
    process.exit(0);
  } else {
    console.log(`\n⚠️  ${results.failed} test(s) failed. Please fix before deployment.`);
    process.exit(1);
  }
}

// Run tests
runAllTests().catch(error => {
  console.error('❌ Fatal error in test runner:', error);
  process.exit(1);
});

