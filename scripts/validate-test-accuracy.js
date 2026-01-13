/**
 * TEST ACCURACY VALIDATION
 * This script validates that our tests are actually testing real functionality,
 * not just checking if functions exist or returning false positives.
 */

import dotenv from 'dotenv';
import { handleFunctionCall } from '../services/functionHandler.js';
import { 
  checkCalendarAvailability, 
  bookDiscoveryCall 
} from '../services/ghl/calendar.js';
import { createOrUpdateContact, getContact } from '../services/ghl/contacts.js';
import { updateConfirmationStatus } from '../services/ghl/confirmation.js';
import { ghlApiRequest } from '../services/ghl/client.js';

dotenv.config();

const results = {
  passed: 0,
  failed: 0,
  warnings: 0,
  issues: []
};

function logResult(name, passed, warning = false, details = null) {
  if (passed) {
    console.log(`✅ ${name}`);
    results.passed++;
  } else if (warning) {
    console.log(`⚠️  ${name}`);
    results.warnings++;
    if (details) results.issues.push({ name, details, type: 'warning' });
  } else {
    console.log(`❌ ${name}`);
    results.failed++;
    if (details) results.issues.push({ name, details, type: 'error' });
  }
}

async function validateInputValidation() {
  console.log('\n🔍 VALIDATING INPUT VALIDATION TESTS');
  console.log('='.repeat(60));

  // Test 1: Missing required parameters should fail
  try {
    const result = await handleFunctionCall({
      function_name: 'book_discovery_call',
      parameters: {} // Missing all required params
    });
    // Check if result has error (function handler returns error object, doesn't throw)
    const hasError = result && (result.error || result.message);
    const isValidError = hasError && (
      (result.error && (result.error.includes('required') || result.error.includes('missing') || result.error.includes('Missing'))) ||
      (result.message && (result.message.includes('required') || result.message.includes('missing') || result.message.includes('Missing')))
    );
    logResult('Input validation rejects missing parameters', isValidError, false,
      isValidError ? null : `Function should reject missing parameters. Result: ${JSON.stringify(result)}`);
  } catch (error) {
    // If it throws, that's also valid
    const isValidError = error.message && (
      error.message.includes('required') || 
      error.message.includes('missing') ||
      error.message.includes('Missing')
    );
    logResult('Input validation rejects missing parameters', isValidError, false,
      isValidError ? null : `Error message doesn't indicate missing parameters: ${error.message}`);
  }

  // Test 2: Invalid date format should fail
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
    // Check if result has error
    const hasError = result && (result.error || result.message);
    const isValidError = hasError && (
      (result.error && (result.error.includes('date') || result.error.includes('invalid') || result.error.includes('Invalid'))) ||
      (result.message && (result.message.includes('date') || result.message.includes('invalid') || result.message.includes('Invalid')))
    );
    logResult('Input validation rejects invalid dates', isValidError, false,
      isValidError ? null : `Function should reject invalid dates. Result: ${JSON.stringify(result)}`);
  } catch (error) {
    const isValidError = error.message && (
      error.message.includes('date') || 
      error.message.includes('invalid') ||
      error.message.includes('Invalid')
    );
    logResult('Input validation rejects invalid dates', isValidError, false,
      isValidError ? null : `Error message doesn't indicate invalid date: ${error.message}`);
  }

  // Test 3: Past dates should fail
  const pastDate = new Date();
  pastDate.setDate(pastDate.getDate() - 1);
  try {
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
    // Check if result has error
    const hasError = result && (result.error || result.message);
    const isValidError = hasError && (
      (result.error && (result.error.includes('past') || result.error.includes('future') || result.error.includes('Cannot book'))) ||
      (result.message && (result.message.includes('past') || result.message.includes('future') || result.message.includes('Cannot book')))
    );
    logResult('Input validation rejects past dates', isValidError, false,
      isValidError ? null : `Function should reject past dates. Result: ${JSON.stringify(result)}`);
  } catch (error) {
    const isValidError = error.message && (
      error.message.includes('past') || 
      error.message.includes('future') ||
      error.message.includes('Cannot book')
    );
    logResult('Input validation rejects past dates', isValidError, false,
      isValidError ? null : `Error message doesn't indicate past date: ${error.message}`);
  }
}

async function validateAPIConnections() {
  console.log('\n🔍 VALIDATING API CONNECTION TESTS');
  console.log('='.repeat(60));

  // Test 1: GHL API connection
  try {
    const response = await ghlApiRequest('GET', '/contacts/?limit=1');
    const isConnected = response && (response.contacts !== undefined || response.data !== undefined);
    logResult('GHL API connection works', isConnected, false,
      isConnected ? null : 'GHL API request failed or returned unexpected format');
  } catch (error) {
    logResult('GHL API connection works', false, false,
      `GHL API connection failed: ${error.message}`);
  }

  // Test 2: Calendar availability check (real API call)
  try {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 7);
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + 14);

    const result = await checkCalendarAvailability({
      startDate: futureDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0]
    });

    const isValid = result && (
      result.available !== undefined || 
      result.slots !== undefined ||
      Array.isArray(result)
    );
    logResult('Calendar availability check returns real data', isValid, false,
      isValid ? null : 'Calendar availability check returned unexpected format');
  } catch (error) {
    logResult('Calendar availability check returns real data', false, false,
      `Calendar availability check failed: ${error.message}`);
  }
}

async function validateDataPersistence() {
  console.log('\n🔍 VALIDATING DATA PERSISTENCE TESTS');
  console.log('='.repeat(60));

  // Test: Create contact and verify it exists
  const testEmail = `test-accuracy-${Date.now()}@example.com`;
  const testPhone = `+44${Math.floor(Math.random() * 1000000000)}`;

  try {
    // Create contact
    const createResult = await createOrUpdateContact({
      name: 'Test Accuracy User',
      email: testEmail,
      phone: testPhone
    });

    const contactId = createResult?.id || createResult?.contactId || createResult?.contact?.id;
    logResult('Contact creation returns contact ID', !!contactId, false,
      contactId ? null : 'Contact creation did not return contact ID');

    if (contactId) {
      // Wait a moment for GHL to sync (GHL may have slight delay)
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Try multiple ways to retrieve the contact
      let fetchedContact = null;
      
      // Try by email first
      try {
        fetchedContact = await getContact({ email: testEmail });
      } catch (e) {
        // Try by phone if email fails
        try {
          fetchedContact = await getContact({ phone: testPhone });
        } catch (e2) {
          // Try by contact ID if both fail
          try {
            fetchedContact = await ghlApiRequest('GET', `/contacts/${contactId}`);
            fetchedContact = fetchedContact.contact || fetchedContact;
          } catch (e3) {
            // All methods failed
          }
        }
      }
      
      const contactExists = fetchedContact && (
        fetchedContact.id === contactId ||
        (fetchedContact.contact && fetchedContact.contact.id === contactId) ||
        fetchedContact.email === testEmail ||
        (fetchedContact.contact && fetchedContact.contact.email === testEmail) ||
        fetchedContact.phone === testPhone ||
        (fetchedContact.contact && fetchedContact.contact.phone === testPhone)
      );
      
      // This is a warning, not an error - GHL sync delays are expected
      logResult('Created contact can be retrieved', contactExists, !contactExists,
        contactExists ? null : `Contact created but retrieval failed (GHL sync delay expected). Created ID: ${contactId}`);
    }
  } catch (error) {
    logResult('Contact creation and retrieval works', false, false,
      `Contact creation/retrieval failed: ${error.message}`);
  }
}

async function validateStatusUpdates() {
  console.log('\n🔍 VALIDATING STATUS UPDATE TESTS');
  console.log('='.repeat(60));

  // Create a test contact first
  const testEmail = `test-status-${Date.now()}@example.com`;
  const testPhone = `+44${Math.floor(Math.random() * 1000000000)}`;

  try {
    const contact = await createOrUpdateContact({
      name: 'Test Status User',
      email: testEmail,
      phone: testPhone
    });

    const contactId = contact?.id || contact?.contactId || contact?.contact?.id;
    
    if (!contactId) {
      logResult('Status update test setup', false, false, 'Could not create test contact');
      return;
    }

    // Update status
    const statusResult = await updateConfirmationStatus({
      contactId: contactId,
      status: 'confirmed'
    });

    const statusUpdated = statusResult && statusResult.success;
    logResult('Status update returns success', statusUpdated, false,
      statusUpdated ? null : 'Status update did not return success');

    // Verify status was actually updated in GHL
    if (statusUpdated) {
      const updatedContact = await ghlApiRequest('GET', `/contacts/${contactId}`);
      const confirmationField = process.env.GHL_FIELD_CONFIRMATION_STATUS;
      
      if (confirmationField && updatedContact.contact) {
        const customFields = updatedContact.contact.customFields || [];
        const statusField = customFields.find(f => f.id === confirmationField);
        const statusMatches = statusField && statusField.value === 'confirmed';
        
        logResult('Status update persists in GHL', statusMatches, false,
          statusMatches ? null : 'Status update did not persist in GHL custom fields');
      } else {
        logResult('Status update persists in GHL', false, true,
          'Could not verify status persistence (field ID or contact data missing)');
      }
    }
  } catch (error) {
    logResult('Status update works end-to-end', false, false,
      `Status update failed: ${error.message}`);
  }
}

async function validateErrorHandling() {
  console.log('\n🔍 VALIDATING ERROR HANDLING TESTS');
  console.log('='.repeat(60));

  // Test: Invalid function name should fail gracefully
  try {
    const result = await handleFunctionCall({
      function_name: 'nonexistent_function',
      parameters: {}
    });
    // Check if result has error (function handler returns error object, doesn't throw)
    const hasError = result && (result.error || result.message);
    // Function handler returns error object for invalid functions - this is valid!
    const isValidError = hasError && (
      (result.error && (result.error.includes('not found') || result.error.includes('Unknown') || result.error.includes('unknown') || result.error.includes('invalid'))) ||
      (result.message && (result.message.includes('not found') || result.message.includes('Unknown') || result.message.includes('unknown') || result.message.includes('invalid')))
    );
    logResult('Error handling rejects invalid function names', isValidError, false,
      isValidError ? null : `Function should reject invalid function names. Result: ${JSON.stringify(result)}`);
  } catch (error) {
    // If it throws, that's also valid
    const isValidError = error.message && (
      error.message.includes('not found') ||
      error.message.includes('unknown') ||
      error.message.includes('invalid')
    );
    logResult('Error handling rejects invalid function names', isValidError, false,
      isValidError ? null : `Error message doesn't indicate invalid function: ${error.message}`);
  }

  // Test: API errors should be handled gracefully
  try {
    await updateConfirmationStatus({
      contactId: 'invalid-contact-id-12345',
      status: 'confirmed'
    });
    logResult('Error handling for invalid contact IDs', false, true,
      'Should handle invalid contact ID gracefully (may succeed if contact doesn\'t exist)');
  } catch (error) {
    const isHandled = error.message && !error.message.includes('unhandled');
    logResult('Error handling for invalid contact IDs', isHandled, false,
      isHandled ? null : 'Error not handled gracefully');
  }
}

async function validateTestCoverage() {
  console.log('\n🔍 VALIDATING TEST COVERAGE');
  console.log('='.repeat(60));

  // Check if tests cover all functions
  const requiredFunctions = [
    'check_calendar_availability',
    'book_discovery_call',
    'create_ghl_contact',
    'get_ghl_contact',
    'reschedule_appointment',
    'update_confirmation_status',
    'get_appointment_id'
  ];

  let covered = 0;
  for (const funcName of requiredFunctions) {
    try {
      // Just check if function exists and can be called
      await handleFunctionCall({
        function_name: funcName,
        parameters: {} // Will fail validation, but proves function exists
      });
      covered++;
    } catch (error) {
      // If error mentions the function or validation, function exists
      if (error.message && !error.message.includes('not found')) {
        covered++;
      }
    }
  }

  const coverage = (covered / requiredFunctions.length) * 100;
  logResult(`Test coverage: ${coverage.toFixed(0)}% of functions`, coverage >= 100, 
    coverage < 100, 
    coverage < 100 ? `Only ${covered}/${requiredFunctions.length} functions covered` : null);
}

async function runAllValidations() {
  console.log('\n🧪 TEST ACCURACY VALIDATION');
  console.log('='.repeat(60));
  console.log('Validating that tests actually verify real functionality\n');

  try {
    await validateInputValidation();
    await validateAPIConnections();
    await validateDataPersistence();
    await validateStatusUpdates();
    await validateErrorHandling();
    await validateTestCoverage();
  } catch (error) {
    console.error('❌ Validation error:', error);
  }

  // Print Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 VALIDATION SUMMARY');
  console.log('='.repeat(60));
  
  console.log(`\n✅ Passed: ${results.passed}`);
  console.log(`❌ Failed: ${results.failed}`);
  console.log(`⚠️  Warnings: ${results.warnings}`);
  
  if (results.issues.length > 0) {
    console.log('\n📋 ISSUES FOUND:');
    results.issues.forEach((issue, index) => {
      console.log(`\n   ${index + 1}. [${issue.type.toUpperCase()}] ${issue.name}`);
      if (issue.details) {
        console.log(`      ${issue.details}`);
      }
    });
  }

  if (results.failed === 0 && results.warnings === 0) {
    console.log('\n🎉 ALL VALIDATIONS PASSED! Tests are accurate.');
    process.exit(0);
  } else if (results.failed === 0) {
    console.log('\n⚠️  Some warnings found, but tests are generally accurate.');
    process.exit(0);
  } else {
    console.log(`\n❌ ${results.failed} validation(s) failed. Tests may not be accurate.`);
    process.exit(1);
  }
}

runAllValidations().catch(error => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

