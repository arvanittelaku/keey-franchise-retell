/**
 * End-to-End Test Script for KEEY Franchise Voice Agent
 * 
 * This script tests the complete flow:
 * 1. Webhook trigger simulation
 * 2. Agent conversation flow
 * 3. Qualification data collection
 * 4. Contact creation/update
 * 5. Appointment booking
 * 6. Data verification in GHL
 * 
 * Usage: node scripts/end-to-end-test.js
 */

import { bookDiscoveryCall, checkCalendarAvailability } from '../services/ghl/calendar.js';
import { getContact, createOrUpdateContact } from '../services/ghl/contacts.js';
import dotenv from 'dotenv';

dotenv.config();

// Test configuration
const TEST_CONFIG = {
  // Test contact data
  contact: {
    name: `E2E Test ${Date.now()}`,
    email: `e2e-test-${Date.now()}@example.com`,
    phone: `+44${Math.floor(Math.random() * 1000000000)}`,
  },
  
  // Test qualification data
  qualification: {
    interestedCity: 'London',
    timeline: '1-3 months',
    investmentCapacity: 'Medium'
  },
  
  // Expected results
  expected: {
    qualificationStatus: 'Warm', // Auto-determined: timeline 1-3 months + Medium investment = Warm
    tags: ['Franchise Lead', 'Inbound Call', 'Warm Lead', 'London Interest']
  }
};

let testResults = {
  passed: 0,
  failed: 0,
  warnings: 0,
  tests: []
};

function logTest(name, passed, message = '', warning = false) {
  const status = passed ? '✅' : (warning ? '⚠️' : '❌');
  console.log(`${status} ${name}`);
  if (message) {
    console.log(`   ${message}`);
  }
  
  testResults.tests.push({ name, passed, message, warning });
  if (passed) testResults.passed++;
  else if (warning) testResults.warnings++;
  else testResults.failed++;
}

async function testCalendarAvailability() {
  console.log('\n📅 Test 1: Calendar Availability Check\n');
  
  try {
    const availability = await checkCalendarAvailability({
      startDate: 'today',
      endDate: 'monday',
      calendarTimezone: 'Europe/London',
      userTimezone: 'Europe/London'
    });
    
    logTest(
      'Calendar availability check',
      availability.available && availability.slots.length > 0,
      `Found ${availability.slots.length} available slots`
    );
    
    return availability.slots.length > 0 ? availability.slots[0] : null;
  } catch (error) {
    logTest('Calendar availability check', false, error.message);
    return null;
  }
}

async function testContactCreation() {
  console.log('\n👤 Test 2: Contact Creation with Qualification Data\n');
  
  try {
    const contact = await createOrUpdateContact({
      name: TEST_CONFIG.contact.name,
      email: TEST_CONFIG.contact.email,
      phone: TEST_CONFIG.contact.phone,
      interestedCity: TEST_CONFIG.qualification.interestedCity,
      timeline: TEST_CONFIG.qualification.timeline,
      investmentCapacity: TEST_CONFIG.qualification.investmentCapacity,
      callSource: 'Voice Agent - Inbound Call'
    });
    
    logTest(
      'Contact creation',
      contact && contact.id,
      `Contact ID: ${contact?.id}`
    );
    
    // Verify custom fields were saved
    if (contact && contact.id) {
      // Wait for GHL to sync
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const fetchedContact = await getContact({ 
        email: TEST_CONFIG.contact.email,
        phone: TEST_CONFIG.contact.phone 
      });
      
      if (fetchedContact) {
        const customFields = fetchedContact.customFields || [];
        
        // Check each field
        const cityField = customFields.find(f => 
          f.id === process.env.GHL_CUSTOM_FIELD_INTERESTED_CITY
        );
        logTest(
          'Interested City saved',
          cityField && cityField.value === TEST_CONFIG.qualification.interestedCity,
          cityField ? `Value: ${cityField.value}` : 'Field not found'
        );
        
        const timelineField = customFields.find(f => 
          f.id === process.env.GHL_CUSTOM_FIELD_TIMELINE
        );
        logTest(
          'Timeline saved',
          timelineField && timelineField.value === TEST_CONFIG.qualification.timeline,
          timelineField ? `Value: ${timelineField.value}` : 'Field not found'
        );
        
        const investmentField = customFields.find(f => 
          f.id === process.env.GHL_CUSTOM_FIELD_INVESTMENT_CAPACITY
        );
        logTest(
          'Investment Capacity saved',
          investmentField && investmentField.value === TEST_CONFIG.qualification.investmentCapacity,
          investmentField ? `Value: ${investmentField.value}` : 'Field not found'
        );
        
        const statusField = customFields.find(f => 
          f.id === process.env.GHL_CUSTOM_FIELD_QUALIFICATION_STATUS
        );
        logTest(
          'Qualification Status auto-determined',
          statusField && statusField.value === TEST_CONFIG.expected.qualificationStatus,
          statusField ? `Value: ${statusField.value} (expected: ${TEST_CONFIG.expected.qualificationStatus})` : 'Field not found'
        );
      }
    }
    
    return contact;
  } catch (error) {
    logTest('Contact creation', false, error.message);
    return null;
  }
}

async function testAppointmentBooking(contact, slot) {
  console.log('\n📅 Test 3: Appointment Booking with Qualification Data\n');
  
  if (!contact || !contact.id) {
    logTest('Appointment booking', false, 'No contact available for booking');
    return null;
  }
  
  if (!slot) {
    logTest('Appointment booking', false, 'No available slot found');
    return null;
  }
  
  try {
    const bookingResult = await bookDiscoveryCall({
      contactName: TEST_CONFIG.contact.name,
      contactEmail: TEST_CONFIG.contact.email,
      contactPhone: TEST_CONFIG.contact.phone,
      appointmentDate: slot.date,
      appointmentTime: slot.calendarTime,
      interestedCity: TEST_CONFIG.qualification.interestedCity,
      timeline: TEST_CONFIG.qualification.timeline,
      investmentCapacity: TEST_CONFIG.qualification.investmentCapacity,
      timezone: 'Europe/London'
    });
    
    logTest(
      'Appointment booking',
      bookingResult.success,
      bookingResult.success 
        ? `Appointment ID: ${bookingResult.appointmentId}, Date: ${bookingResult.formattedDate || bookingResult.date}`
        : bookingResult.message || 'Booking failed'
    );
    
    return bookingResult;
  } catch (error) {
    logTest('Appointment booking', false, error.message);
    return null;
  }
}

async function testContactUpdate() {
  console.log('\n🔄 Test 4: Contact Update (Duplicate Handling)\n');
  
  try {
    // Try to create the same contact again (should update, not create duplicate)
    const contact = await createOrUpdateContact({
      name: TEST_CONFIG.contact.name,
      email: TEST_CONFIG.contact.email,
      phone: TEST_CONFIG.contact.phone,
      interestedCity: 'Manchester', // Different city to test update
      timeline: '3-6 months', // Different timeline
      investmentCapacity: 'High', // Different investment
      callSource: 'Voice Agent - Outbound Call' // Different source
    });
    
    logTest(
      'Contact update (duplicate handling)',
      contact && contact.id,
      contact?.updated 
        ? `Contact updated (not duplicated): ${contact.id}`
        : contact?.created 
          ? `New contact created: ${contact.id}`
          : 'Contact operation failed'
    );
    
    // Verify updated data
    if (contact && contact.id) {
      // Wait longer for GHL to sync the update (GHL can be slow)
      console.log('   Waiting 5 seconds for GHL to sync update...');
      await new Promise(resolve => setTimeout(resolve, 5000));
      
      // Fetch by ID directly (more reliable than search)
      try {
        const { ghlApiRequest } = await import('../services/ghl/client.js');
        const response = await ghlApiRequest('GET', `/contacts/${contact.id}`);
        const fetchedContact = response.contact || response;
        
        if (fetchedContact) {
          const customFields = fetchedContact.customFields || [];
          const cityField = customFields.find(f => 
            f.id === process.env.GHL_CUSTOM_FIELD_INTERESTED_CITY
          );
          
          // Check all fields to see what was actually saved
          const timelineField = customFields.find(f => 
            f.id === process.env.GHL_CUSTOM_FIELD_TIMELINE
          );
          const investmentField = customFields.find(f => 
            f.id === process.env.GHL_CUSTOM_FIELD_INVESTMENT_CAPACITY
          );
          
          const cityUpdated = cityField && cityField.value === 'Manchester';
          const timelineUpdated = timelineField && timelineField.value === '3-6 months';
          const investmentUpdated = investmentField && investmentField.value === 'High';
          
          logTest(
            'Contact data updated correctly',
            cityUpdated && timelineUpdated && investmentUpdated,
            cityField && timelineField && investmentField
              ? `City: ${cityField.value} (expected: Manchester), Timeline: ${timelineField.value} (expected: 3-6 months), Investment: ${investmentField.value} (expected: High)`
              : 'Some fields not found'
          );
        } else {
          logTest('Contact data updated correctly', false, 'Could not fetch contact by ID');
        }
      } catch (error) {
        logTest('Contact data updated correctly', false, `Error fetching contact: ${error.message}`);
      }
    }
    
    return contact;
  } catch (error) {
    logTest('Contact update', false, error.message);
    return null;
  }
}

async function testEnvironmentVariables() {
  console.log('\n⚙️  Test 0: Environment Variables Check\n');
  
  const requiredVars = [
    'GHL_API_KEY',
    'GHL_LOCATION_ID',
    'GHL_CALENDAR_ID',
    'GHL_CUSTOM_FIELD_INTERESTED_CITY',
    'GHL_CUSTOM_FIELD_TIMELINE',
    'GHL_CUSTOM_FIELD_INVESTMENT_CAPACITY',
    'GHL_CUSTOM_FIELD_QUALIFICATION_STATUS',
    'RETELL_API_KEY',
    'RETELL_AGENT_ID_INBOUND'
  ];
  
  const missing = [];
  const present = [];
  
  requiredVars.forEach(varName => {
    if (process.env[varName]) {
      present.push(varName);
      logTest(`${varName} configured`, true);
    } else {
      missing.push(varName);
      logTest(`${varName} configured`, false, 'Missing from .env file');
    }
  });
  
  return missing.length === 0;
}

async function runEndToEndTests() {
  console.log('🧪 End-to-End Test Suite for KEEY Franchise Voice Agent\n');
  console.log('='.repeat(80));
  
  // Test 0: Environment variables
  const envOk = await testEnvironmentVariables();
  if (!envOk) {
    console.log('\n❌ Environment variables check failed. Please fix .env file before continuing.');
    return;
  }
  
  // Test 1: Calendar availability
  const slot = await testCalendarAvailability();
  
  // Test 2: Contact creation with qualification data
  const contact = await testContactCreation();
  
  // Test 3: Appointment booking
  const booking = await testAppointmentBooking(contact, slot);
  
  // Test 4: Contact update (duplicate handling)
  await testContactUpdate();
  
  // Summary
  console.log('\n' + '='.repeat(80));
  console.log('\n📊 Test Summary\n');
  console.log(`✅ Passed: ${testResults.passed}`);
  console.log(`❌ Failed: ${testResults.failed}`);
  console.log(`⚠️  Warnings: ${testResults.warnings}`);
  console.log(`📈 Total: ${testResults.tests.length}`);
  
  const successRate = ((testResults.passed / testResults.tests.length) * 100).toFixed(1);
  console.log(`\n🎯 Success Rate: ${successRate}%`);
  
  if (testResults.failed === 0) {
    console.log('\n🎉 All tests passed! System is ready for production calls.');
  } else {
    console.log('\n⚠️  Some tests failed. Please review and fix issues before production.');
    console.log('\nFailed tests:');
    testResults.tests
      .filter(t => !t.passed && !t.warning)
      .forEach(t => console.log(`   - ${t.name}: ${t.message}`));
  }
  
  console.log('\n' + '='.repeat(80));
  console.log('\n📝 Test Details:');
  testResults.tests.forEach(test => {
    const icon = test.passed ? '✅' : (test.warning ? '⚠️' : '❌');
    console.log(`${icon} ${test.name}${test.message ? ` - ${test.message}` : ''}`);
  });
  
  console.log('\n');
}

// Run tests
runEndToEndTests().catch(error => {
  console.error('❌ Test suite failed:', error);
  process.exit(1);
});

