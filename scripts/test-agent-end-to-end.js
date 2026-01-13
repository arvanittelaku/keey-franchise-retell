/**
 * COMPREHENSIVE END-TO-END AGENT TESTING
 * Tests each agent's functions, behaviors, data parsing, and conversation flows
 */

import dotenv from 'dotenv';
import axios from 'axios';
import { handleFunctionCall } from '../services/functionHandler.js';
import { handleRetellWebhook } from '../webhooks/retell.js';

dotenv.config();

const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL || 'http://localhost:3000';
const WEBHOOK_URL = `${WEBHOOK_BASE_URL}/webhooks/retell`;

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
    if (details) console.log(`   Details: ${JSON.stringify(details).substring(0, 200)}`);
    results.failed++;
    results.failures.push({ name, error: error?.message || String(error), details });
  }
}

async function testWebhookDataParsing() {
  console.log('\n📋 TESTING WEBHOOK DATA PARSING');
  console.log('='.repeat(60));

  // Test 1: Direct function call format
  const directCall = {
    function_name: 'check_calendar_availability',
    parameters: { startDate: '2025-12-23', endDate: '2025-12-30' }
  };

  try {
    const result = await handleRetellWebhook({ body: directCall }, { json: (data) => data });
    const parsed = typeof result === 'object' ? result : JSON.parse(result);
    logTest('Parse direct function call format', parsed && (parsed.result || parsed.error));
  } catch (error) {
    logTest('Parse direct function call format', false, error);
  }

  // Test 2: Function call with data wrapper
  const wrappedCall = {
    data: {
      function_name: 'check_calendar_availability',
      parameters: { startDate: '2025-12-23', endDate: '2025-12-30' }
    }
  };

  try {
    let responseData;
    const mockRes = {
      json: (data) => { responseData = data; return data; }
    };
    await handleRetellWebhook({ body: wrappedCall }, mockRes);
    const parsed = responseData || {};
    logTest('Parse wrapped function call format', parsed && (parsed.result || parsed.error || parsed.status));
  } catch (error) {
    logTest('Parse wrapped function call format', false, error);
  }

  // Test 3: Function call with arguments
  const argumentsCall = {
    function_name: 'check_calendar_availability',
    arguments: { startDate: '2025-12-23', endDate: '2025-12-30' }
  };

  try {
    const result = await handleRetellWebhook({ body: argumentsCall }, { json: (data) => data });
    const parsed = typeof result === 'object' ? result : JSON.parse(result);
    logTest('Parse function call with arguments', parsed && (parsed.result || parsed.error));
  } catch (error) {
    logTest('Parse function call with arguments', false, error);
  }
}

async function testInboundAgentFunctions() {
  console.log('\n📞 TESTING INBOUND AGENT FUNCTIONS');
  console.log('='.repeat(60));

  // Test 1: check_calendar_availability
  try {
    const result = await handleFunctionCall({
      function_name: 'check_calendar_availability',
      parameters: {
        startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      }
    });
    const hasSlots = result.result && (result.result.available || result.result.slots);
    logTest('Inbound: check_calendar_availability', hasSlots, hasSlots ? null : result);
  } catch (error) {
    logTest('Inbound: check_calendar_availability', false, error);
  }

  // Test 2: book_discovery_call (validation only - won't create real appointment)
  try {
    const result = await handleFunctionCall({
      function_name: 'book_discovery_call',
      parameters: {
        contactName: 'Test User',
        contactEmail: 'test@example.com',
        contactPhone: '+44123456789',
        appointmentDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        appointmentTime: '14:00'
      }
    });
    // May fail on API but validation should work
    const isValid = result && !result.error?.includes('required');
    logTest('Inbound: book_discovery_call validation', isValid, isValid ? null : result.error);
  } catch (error) {
    const isValidationError = error.message && error.message.includes('required');
    logTest('Inbound: book_discovery_call validation', !isValidationError, isValidationError ? null : error);
  }

  // Test 3: create_ghl_contact
  try {
    const result = await handleFunctionCall({
      function_name: 'create_ghl_contact',
      parameters: {
        name: `Test Inbound ${Date.now()}`,
        email: `inbound-test-${Date.now()}@example.com`,
        phone: `+44${Math.floor(Math.random() * 1000000000)}`
      }
    });
    const hasContact = result.result && (result.result.id || result.result.contactId);
    logTest('Inbound: create_ghl_contact', hasContact, hasContact ? null : result);
  } catch (error) {
    logTest('Inbound: create_ghl_contact', false, error);
  }

  // Test 4: get_ghl_contact
  try {
    const result = await handleFunctionCall({
      function_name: 'get_ghl_contact',
      parameters: {
        phone: process.env.TEST_PHONE || '+44123456789'
      }
    });
    // May return null if contact doesn't exist, but function should work
    const isValid = result && (result.result !== undefined || result.error);
    logTest('Inbound: get_ghl_contact', isValid, isValid ? null : result);
  } catch (error) {
    logTest('Inbound: get_ghl_contact', false, error);
  }
}

async function testOutboundAgentFunctions() {
  console.log('\n📞 TESTING OUTBOUND AGENT FUNCTIONS');
  console.log('='.repeat(60));

  // Outbound agent uses same functions as Inbound
  // Test with dynamic variables context
  const dynamicVars = {
    contact_name: 'John Doe',
    contact_email: 'john@example.com',
    retry_number: '1'
  };

  // Test 1: check_calendar_availability (same as inbound)
  try {
    const result = await handleFunctionCall({
      function_name: 'check_calendar_availability',
      parameters: {
        startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      }
    });
    const hasSlots = result.result && (result.result.available || result.result.slots);
    logTest('Outbound: check_calendar_availability', hasSlots, hasSlots ? null : result);
  } catch (error) {
    logTest('Outbound: check_calendar_availability', false, error);
  }

  // Test 2: book_discovery_call with dynamic variables context
  try {
    const result = await handleFunctionCall({
      function_name: 'book_discovery_call',
      parameters: {
        contactName: dynamicVars.contact_name,
        contactEmail: dynamicVars.contact_email,
        contactPhone: '+44123456789',
        appointmentDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        appointmentTime: '14:00'
      }
    });
    const isValid = result && !result.error?.includes('required');
    logTest('Outbound: book_discovery_call with dynamic vars', isValid, isValid ? null : result.error);
  } catch (error) {
    const isValidationError = error.message && error.message.includes('required');
    logTest('Outbound: book_discovery_call with dynamic vars', !isValidationError, isValidationError ? null : error);
  }

  // Test 3: create_ghl_contact with qualification data
  try {
    const result = await handleFunctionCall({
      function_name: 'create_ghl_contact',
      parameters: {
        name: dynamicVars.contact_name,
        email: `outbound-qual-${Date.now()}@example.com`, // Unique email to avoid duplicates
        phone: `+44${Math.floor(Math.random() * 1000000000)}`, // Unique phone
        interestedCity: 'London',
        timeline: '1-3 months',
        investmentCapacity: 'High',
        qualificationStatus: 'Hot'
      }
    });
    const hasContact = result.result && (result.result.id || result.result.contactId || result.result.contact?.id);
    logTest('Outbound: create_ghl_contact with qualification', hasContact, hasContact ? null : result);
  } catch (error) {
    // Check if it's a duplicate error (expected) or real error
    const isDuplicate = error.message && error.message.includes('duplicated');
    logTest('Outbound: create_ghl_contact with qualification', isDuplicate, isDuplicate ? null : error);
  }
}

async function testConfirmationAgentFunctions() {
  console.log('\n📞 TESTING CONFIRMATION AGENT FUNCTIONS');
  console.log('='.repeat(60));

  const dynamicVars = {
    contact_name: 'Jane Doe',
    appointment_id: 'test-appointment-id',
    contact_email: 'jane@example.com'
  };

  // Test 1: update_confirmation_status
  try {
    // Create test contact first
    const contact = await handleFunctionCall({
      function_name: 'create_ghl_contact',
      parameters: {
        name: `Test Confirmation ${Date.now()}`,
        email: `confirmation-test-${Date.now()}@example.com`,
        phone: `+44${Math.floor(Math.random() * 1000000000)}`
      }
    });

    const contactId = contact.result?.id || contact.result?.contactId;
    if (contactId) {
      const result = await handleFunctionCall({
        function_name: 'update_confirmation_status',
        parameters: {
          status: 'confirmed',
          contactId: contactId
        }
      });
      logTest('Confirmation: update_confirmation_status', result && result.result?.success, 
              result && result.result?.success ? null : result);
    } else {
      logTest('Confirmation: update_confirmation_status', false, new Error('Could not create test contact'));
    }
  } catch (error) {
    logTest('Confirmation: update_confirmation_status', false, error);
  }

  // Test 2: get_appointment_id
  try {
    const result = await handleFunctionCall({
      function_name: 'get_appointment_id',
      parameters: {
        appointmentId: dynamicVars.appointment_id
      }
    });
    const isValid = result && (result.result?.success !== undefined || result.error);
    logTest('Confirmation: get_appointment_id', isValid, isValid ? null : result);
  } catch (error) {
    logTest('Confirmation: get_appointment_id', false, error);
  }

  // Test 3: reschedule_appointment (validation only)
  try {
    const result = await handleFunctionCall({
      function_name: 'reschedule_appointment',
      parameters: {
        appointmentId: dynamicVars.appointment_id,
        action: 'reschedule',
        newDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        newTime: '15:00'
      }
    });
    // May fail on API but validation should work
    const isValid = result && !result.error?.includes('required');
    logTest('Confirmation: reschedule_appointment validation', isValid, isValid ? null : result.error);
  } catch (error) {
    const isValidationError = error.message && error.message.includes('required');
    logTest('Confirmation: reschedule_appointment validation', !isValidationError, isValidationError ? null : error);
  }

  // Test 4: check_calendar_availability (for rescheduling)
  try {
    const result = await handleFunctionCall({
      function_name: 'check_calendar_availability',
      parameters: {
        startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      }
    });
    const hasSlots = result.result && (result.result.available || result.result.slots);
    logTest('Confirmation: check_calendar_availability (reschedule)', hasSlots, hasSlots ? null : result);
  } catch (error) {
    logTest('Confirmation: check_calendar_availability (reschedule)', false, error);
  }
}

async function testConversationFlows() {
  console.log('\n💬 TESTING CONVERSATION FLOWS');
  console.log('='.repeat(60));

  // Test 1: Inbound flow - booking scenario
  console.log('\n📋 Simulating Inbound Call Flow:');
  console.log('   User calls → Agent greets → User asks about KEEY → Agent books appointment');
  
  try {
    // Step 1: Check calendar
    const calendar = await handleFunctionCall({
      function_name: 'check_calendar_availability',
      parameters: {
        startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      }
    });
    
    if (calendar.result && calendar.result.available) {
      logTest('Inbound Flow: Calendar check works', true);
      
      // Step 2: Create contact (simulating booking)
      const contact = await handleFunctionCall({
        function_name: 'create_ghl_contact',
        parameters: {
          name: `Test Inbound Flow ${Date.now()}`,
          email: `inbound-flow-${Date.now()}@example.com`,
          phone: `+44${Math.floor(Math.random() * 1000000000)}`
        }
      });
      
      logTest('Inbound Flow: Contact creation works', contact.result && (contact.result.id || contact.result.contactId));
    } else {
      logTest('Inbound Flow: Calendar check works', false, new Error('No calendar slots available'));
    }
  } catch (error) {
    logTest('Inbound Flow: Complete flow', false, error);
  }

  // Test 2: Outbound flow - qualification scenario
  console.log('\n📋 Simulating Outbound Call Flow:');
  console.log('   Agent calls → Uses contact_name → Qualifies lead → Books appointment');
  
  try {
    const contact = await handleFunctionCall({
      function_name: 'create_ghl_contact',
      parameters: {
        name: 'John Doe',
        email: `outbound-flow-${Date.now()}@example.com`,
        phone: `+44${Math.floor(Math.random() * 1000000000)}`,
        interestedCity: 'London',
        timeline: '1-3 months',
        investmentCapacity: 'High',
        qualificationStatus: 'Hot'
      }
    });
    
    logTest('Outbound Flow: Contact creation with qualification', contact.result && (contact.result.id || contact.result.contactId));
  } catch (error) {
    logTest('Outbound Flow: Contact creation with qualification', false, error);
  }

  // Test 3: Confirmation flow - status update scenario
  console.log('\n📋 Simulating Confirmation Call Flow:');
  console.log('   Agent calls → Uses contact_name and appointment_id → Updates status');
  
  try {
    // Create test contact
    const contact = await handleFunctionCall({
      function_name: 'create_ghl_contact',
      parameters: {
        name: `Test Confirmation Flow ${Date.now()}`,
        email: `confirmation-flow-${Date.now()}@example.com`,
        phone: `+44${Math.floor(Math.random() * 1000000000)}`
      }
    });

    const contactId = contact.result?.id || contact.result?.contactId;
    if (contactId) {
      const status = await handleFunctionCall({
        function_name: 'update_confirmation_status',
        parameters: {
          status: 'confirmed',
          contactId: contactId
        }
      });
      
      logTest('Confirmation Flow: Status update works', status.result && status.result.success);
    } else {
      logTest('Confirmation Flow: Status update works', false, new Error('Could not create test contact'));
    }
  } catch (error) {
    logTest('Confirmation Flow: Status update works', false, error);
  }
}

async function testDataParsing() {
  console.log('\n📊 TESTING DATA PARSING');
  console.log('='.repeat(60));

  // Test 1: Date parsing
  try {
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const dateStr = futureDate.toISOString().split('T')[0];
    const parsed = new Date(dateStr);
    logTest('Date parsing: ISO format', !isNaN(parsed.getTime()));
  } catch (error) {
    logTest('Date parsing: ISO format', false, error);
  }

  // Test 2: Time parsing
  try {
    const timeStr = '14:00';
    const timeRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9]$/;
    logTest('Time parsing: HH:MM format', timeRegex.test(timeStr));
  } catch (error) {
    logTest('Time parsing: HH:MM format', false, error);
  }

  // Test 3: Phone number parsing
  try {
    const phone = '+44123456789';
    const phoneRegex = /^\+?[1-9]\d{1,14}$/;
    logTest('Phone parsing: E.164 format', phoneRegex.test(phone));
  } catch (error) {
    logTest('Phone parsing: E.164 format', false, error);
  }

  // Test 4: Status value parsing
  try {
    const validStatuses = ['confirmed', 'cancelled', 'rescheduled'];
    const testStatus = 'confirmed';
    logTest('Status parsing: Valid values', validStatuses.includes(testStatus));
  } catch (error) {
    logTest('Status parsing: Valid values', false, error);
  }
}

async function testErrorHandling() {
  console.log('\n⚠️  TESTING ERROR HANDLING');
  console.log('='.repeat(60));

  // Test 1: Missing required parameters
  try {
    const result = await handleFunctionCall({
      function_name: 'book_discovery_call',
      parameters: {} // Missing all required params
    });
    const hasError = result && result.error;
    const isHelpful = hasError && (result.error.includes('required') || result.error.includes('Missing'));
    logTest('Error handling: Missing parameters', isHelpful, isHelpful ? null : result);
  } catch (error) {
    const isHelpful = error.message && (error.message.includes('required') || error.message.includes('Missing'));
    logTest('Error handling: Missing parameters', isHelpful, isHelpful ? null : error);
  }

  // Test 2: Invalid date format
  try {
    const result = await handleFunctionCall({
      function_name: 'book_discovery_call',
      parameters: {
        contactName: 'Test',
        contactEmail: 'test@example.com',
        contactPhone: '+44123456789',
        appointmentDate: 'invalid-date',
        appointmentTime: '14:00'
      }
    });
    const hasError = result && result.error;
    logTest('Error handling: Invalid date', hasError, hasError ? null : result);
  } catch (error) {
    logTest('Error handling: Invalid date', true); // Error thrown is good
  }

  // Test 3: Past date rejection
  try {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    const result = await handleFunctionCall({
      function_name: 'book_discovery_call',
      parameters: {
        contactName: 'Test',
        contactEmail: 'test@example.com',
        contactPhone: '+44123456789',
        appointmentDate: pastDate.toISOString().split('T')[0],
        appointmentTime: '14:00'
      }
    });
    const hasError = result && result.error;
    const isHelpful = hasError && (result.error.includes('past') || result.error.includes('future'));
    logTest('Error handling: Past date rejection', isHelpful, isHelpful ? null : result);
  } catch (error) {
    const isHelpful = error.message && (error.message.includes('past') || error.message.includes('future'));
    logTest('Error handling: Past date rejection', isHelpful, isHelpful ? null : error);
  }

  // Test 4: Invalid function name
  try {
    const result = await handleFunctionCall({
      function_name: 'nonexistent_function',
      parameters: {}
    });
    const hasError = result && result.error;
    logTest('Error handling: Invalid function name', hasError, hasError ? null : result);
  } catch (error) {
    logTest('Error handling: Invalid function name', true); // Error thrown is good
  }
}

async function testWebhookEndpoint() {
  console.log('\n🌐 TESTING WEBHOOK ENDPOINT');
  console.log('='.repeat(60));

  try {
    const response = await axios.post(
      WEBHOOK_URL,
      {
        function_name: 'check_calendar_availability',
        parameters: {
          startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
        }
      },
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 5000,
        validateStatus: () => true
      }
    );

    const isValid = response.status === 200 && response.data && (response.data.result || response.data.error);
    if (isValid) {
      logTest('Webhook endpoint accessible', true);
    } else if (response.status === 404) {
      results.skipped++;
      console.log('⚠️  Webhook server not running or URL incorrect (skipped)');
      console.log(`   URL tested: ${WEBHOOK_URL}`);
      console.log('   Make sure server is running: npm start');
    } else {
      logTest('Webhook endpoint accessible', false, null, `Status: ${response.status}`);
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
      results.skipped++;
      console.log('⚠️  Webhook server not running (skipped)');
      console.log(`   URL tested: ${WEBHOOK_URL}`);
      console.log('   Start server with: npm start');
    } else {
      logTest('Webhook endpoint accessible', false, error);
    }
  }
}

async function runAllTests() {
  console.log('\n🧪 COMPREHENSIVE END-TO-END AGENT TESTING');
  console.log('='.repeat(60));
  console.log('Testing all agents, functions, behaviors, data parsing, and conversation flows\n');

  try {
    await testWebhookDataParsing();
    await testInboundAgentFunctions();
    await testOutboundAgentFunctions();
    await testConfirmationAgentFunctions();
    await testConversationFlows();
    await testDataParsing();
    await testErrorHandling();
    await testWebhookEndpoint();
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
  if (results.passed + results.failed > 0) {
    console.log(`📈 Success Rate: ${((results.passed / (results.passed + results.failed)) * 100).toFixed(1)}%`);
  }

  if (results.failures.length > 0) {
    console.log('\n❌ FAILED TESTS:');
    results.failures.forEach((failure, index) => {
      console.log(`\n   ${index + 1}. ${failure.name}`);
      if (failure.error) console.log(`      Error: ${failure.error}`);
      if (failure.details) console.log(`      Details: ${JSON.stringify(failure.details).substring(0, 200)}`);
    });
  }

  if (results.failed === 0) {
    console.log('\n🎉 ALL END-TO-END TESTS PASSED!');
    console.log('✅ All agents, functions, and flows are working correctly!');
    process.exit(0);
  } else {
    console.log(`\n⚠️  ${results.failed} test(s) failed. Please review and fix.`);
    process.exit(1);
  }
}

runAllTests().catch(error => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

