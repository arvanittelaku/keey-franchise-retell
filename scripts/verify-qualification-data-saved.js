/**
 * Verification Script: Check if Qualification Data is Saved to GHL
 * 
 * This script verifies that qualification data (city, timeline, investment)
 * is being saved to GHL custom fields when booking appointments.
 * 
 * Usage: node scripts/verify-qualification-data-saved.js
 */

import { getContact } from '../services/ghl/contacts.js';
import { bookDiscoveryCall, checkCalendarAvailability } from '../services/ghl/calendar.js';
import dotenv from 'dotenv';

dotenv.config();

// Test data
const TEST_CONTACT = {
  name: `Test Verification ${Date.now()}`,
  email: `test-verify-${Date.now()}@example.com`,
  phone: `+44${Math.floor(Math.random() * 1000000000)}`,
  appointmentDate: '2026-01-10',
  appointmentTime: '14:00',
  interestedCity: 'London',
  timeline: '1-3 months',
  investmentCapacity: 'Medium',
  timezone: 'Europe/London'
};

console.log('🧪 Qualification Data Verification Test\n');
console.log('Test Contact Data:');
console.log(JSON.stringify(TEST_CONTACT, null, 2));
console.log('\n');

async function verifyQualificationData() {
  try {
    console.log('📋 Step 1: Finding available slot...\n');
    
    // First, check availability to get a valid slot
    const availability = await checkCalendarAvailability({
      startDate: 'today',
      endDate: 'monday', // Check next week for more reliable slots
      calendarTimezone: 'Europe/London',
      userTimezone: 'Europe/London'
    });
    
    if (!availability.available || availability.slots.length === 0) {
      console.error('❌ No available slots found. Cannot test booking.');
      console.log('   But we can still verify contact creation...\n');
    } else {
      // Use first available slot
      const firstSlot = availability.slots[0];
      TEST_CONTACT.appointmentDate = firstSlot.date;
      TEST_CONTACT.appointmentTime = firstSlot.calendarTime;
      console.log(`✅ Found available slot: ${firstSlot.date} at ${firstSlot.calendarTime}`);
      console.log(`   Using this slot for test booking\n`);
    }
    
    console.log('📋 Step 2: Creating contact with qualification data...\n');
    
    // Map parameter names to match function signature
    const bookingParams = {
      contactName: TEST_CONTACT.name,
      contactEmail: TEST_CONTACT.email,
      contactPhone: TEST_CONTACT.phone,
      appointmentDate: TEST_CONTACT.appointmentDate,
      appointmentTime: TEST_CONTACT.appointmentTime,
      interestedCity: TEST_CONTACT.interestedCity,
      timeline: TEST_CONTACT.timeline,
      investmentCapacity: TEST_CONTACT.investmentCapacity,
      timezone: TEST_CONTACT.timezone
    };
    
    let bookingResult;
    let contactId = null;
    
    // Intercept console.log to capture contact ID from logs
    const originalLog = console.log;
    const logMessages = [];
    console.log = (...args) => {
      const message = args.join(' ');
      logMessages.push(message);
      // Look for "Contact ready: [ID]" pattern
      const contactMatch = message.match(/Contact ready:\s+([A-Za-z0-9]+)/);
      if (contactMatch) {
        contactId = contactMatch[1];
        console.log = originalLog; // Restore original
        originalLog(...args);
        console.log = (...args) => {
          logMessages.push(args.join(' '));
          originalLog(...args);
        };
      } else {
        originalLog(...args);
      }
    };
    
    try {
      bookingResult = await bookDiscoveryCall(bookingParams);
      console.log = originalLog; // Restore original
      
      if (bookingResult.success) {
        console.log('✅ Appointment booked successfully!');
        console.log(`   Appointment ID: ${bookingResult.appointmentId}`);
        if (contactId) {
          console.log(`   Contact ID: ${contactId}`);
        }
      } else {
        console.log('⚠️  Appointment booking failed, but contact may have been created.');
      }
    } catch (error) {
      console.log = originalLog; // Restore original
      console.log('⚠️  Appointment booking error:', error.message);
      console.log('   This is OK - contact is created BEFORE booking, so we can still verify data.\n');
    }
    
    console.log('✅ Contact should be created/updated with qualification data');
    if (contactId) {
      console.log(`   Captured Contact ID: ${contactId}\n`);
    } else {
      console.log('   (Contact ID not captured from logs - will search by email/phone)\n');
    }
    
    // Wait a moment for GHL to sync
    console.log('⏳ Waiting 2 seconds for GHL to sync...\n');
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    console.log('📋 Step 3: Fetching contact from GHL to verify data...\n');
    
    // Wait a bit longer for GHL to fully sync
    console.log('⏳ Waiting 3 seconds for GHL to fully sync...\n');
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    let contact;
    
    // Try to fetch by ID first if we captured it
    if (contactId) {
      console.log(`   Trying to fetch contact by ID: ${contactId}\n`);
      try {
        const { ghlApiRequest } = await import('../services/ghl/client.js');
        const response = await ghlApiRequest('GET', `/contacts/${contactId}`);
        contact = response.contact || response;
        if (contact && contact.id) {
          console.log(`✅ Found contact by ID!\n`);
        } else {
          contact = null;
        }
      } catch (error) {
        console.log(`⚠️  Could not fetch by ID (${error.message}), trying search...\n`);
        contact = null;
      }
    }
    
    // If not found by ID, search by email/phone
    if (!contact) {
      console.log(`   Searching for contact by email/phone...\n`);
      console.log(`   Email: ${TEST_CONTACT.email}`);
      console.log(`   Phone: ${TEST_CONTACT.phone}\n`);
      
      contact = await getContact({ 
        email: TEST_CONTACT.email, 
        phone: TEST_CONTACT.phone 
      });
    }
    
    if (!contact) {
      console.error('❌ Contact not found in GHL!');
      console.log('\n   Possible reasons:');
      console.log('   1. GHL API sync delay - contacts may take a few seconds to appear');
      console.log('   2. Contact creation may have failed silently');
      console.log('   3. Phone/email format mismatch');
      if (contactId) {
        console.log(`\n   💡 Contact ID was: ${contactId}`);
        console.log('   Try fetching it directly in GHL dashboard or via API');
      }
      console.log('\n   💡 Try running the script again in 10 seconds, or check GHL dashboard manually');
      console.log(`   📧 Search for email: ${TEST_CONTACT.email}`);
      console.log(`   📞 Search for phone: ${TEST_CONTACT.phone}`);
      return;
    }
    
    console.log('✅ Contact found in GHL!');
    console.log(`   Contact ID: ${contact.id}`);
    console.log(`   Name: ${contact.firstName} ${contact.lastName}`);
    console.log(`   Email: ${contact.email}`);
    console.log(`   Phone: ${contact.phone}\n`);
    
    // Debug: Show full contact structure
    console.log('🔍 Full contact response structure:');
    console.log(JSON.stringify(contact, null, 2));
    console.log('\n');
    
    // Check custom fields - GHL API might return them in different formats
    const customFields = contact.customFields || contact.customField || [];
    console.log('📋 Step 4: Checking custom fields for qualification data...\n');
    
    if (customFields.length === 0) {
      console.warn('⚠️  No custom fields found on contact!');
      console.log('\n   Debugging info:');
      console.log(`   - contact.customFields: ${JSON.stringify(contact.customFields)}`);
      console.log(`   - contact.customField: ${JSON.stringify(contact.customField)}`);
      console.log(`   - contact keys: ${Object.keys(contact).join(', ')}\n`);
      console.log('   Possible reasons:');
      console.log('   1. Custom field IDs are not configured in .env');
      console.log('   2. GHL API permissions issue');
      console.log('   3. Custom fields not being saved');
      console.log('   4. Custom fields in different response structure\n');
      
      // Check if custom field IDs are configured
      const CITY_FIELD_ID = process.env.GHL_CUSTOM_FIELD_INTERESTED_CITY;
      const TIMELINE_FIELD_ID = process.env.GHL_CUSTOM_FIELD_TIMELINE;
      const INVESTMENT_FIELD_ID = process.env.GHL_CUSTOM_FIELD_INVESTMENT_CAPACITY;
      
      console.log('   Environment variables:');
      console.log(`   - GHL_CUSTOM_FIELD_INTERESTED_CITY: ${CITY_FIELD_ID || 'NOT SET'}`);
      console.log(`   - GHL_CUSTOM_FIELD_TIMELINE: ${TIMELINE_FIELD_ID || 'NOT SET'}`);
      console.log(`   - GHL_CUSTOM_FIELD_INVESTMENT_CAPACITY: ${INVESTMENT_FIELD_ID || 'NOT SET'}\n`);
      
      return;
    }
    
    console.log(`✅ Found ${customFields.length} custom field(s):\n`);
    
    // Get custom field IDs from env
    const CITY_FIELD_ID = process.env.GHL_CUSTOM_FIELD_INTERESTED_CITY;
    const TIMELINE_FIELD_ID = process.env.GHL_CUSTOM_FIELD_TIMELINE;
    const INVESTMENT_FIELD_ID = process.env.GHL_CUSTOM_FIELD_INVESTMENT_CAPACITY;
    const STATUS_FIELD_ID = process.env.GHL_CUSTOM_FIELD_QUALIFICATION_STATUS;
    
    let allPassed = true;
    
    // Check city
    if (CITY_FIELD_ID) {
      const cityField = customFields.find(f => f.id === CITY_FIELD_ID);
      if (cityField) {
        const matches = cityField.value === TEST_CONTACT.interestedCity;
        console.log(`${matches ? '✅' : '❌'} City Field: ${cityField.value || '(empty)'}`);
        console.log(`   Expected: ${TEST_CONTACT.interestedCity}`);
        if (!matches) allPassed = false;
      } else {
        console.log('❌ City Field: NOT FOUND');
        console.log(`   Field ID: ${CITY_FIELD_ID}`);
        allPassed = false;
      }
    } else {
      console.log('⚠️  City Field: Not configured (GHL_CUSTOM_FIELD_INTERESTED_CITY missing)');
    }
    
    // Check timeline
    if (TIMELINE_FIELD_ID) {
      const timelineField = customFields.find(f => f.id === TIMELINE_FIELD_ID);
      if (timelineField) {
        const matches = timelineField.value === TEST_CONTACT.timeline;
        console.log(`${matches ? '✅' : '❌'} Timeline Field: ${timelineField.value || '(empty)'}`);
        console.log(`   Expected: ${TEST_CONTACT.timeline}`);
        if (!matches) allPassed = false;
      } else {
        console.log('❌ Timeline Field: NOT FOUND');
        console.log(`   Field ID: ${TIMELINE_FIELD_ID}`);
        allPassed = false;
      }
    } else {
      console.log('⚠️  Timeline Field: Not configured (GHL_CUSTOM_FIELD_TIMELINE missing)');
    }
    
    // Check investment
    if (INVESTMENT_FIELD_ID) {
      const investmentField = customFields.find(f => f.id === INVESTMENT_FIELD_ID);
      if (investmentField) {
        const matches = investmentField.value === TEST_CONTACT.investmentCapacity;
        console.log(`${matches ? '✅' : '❌'} Investment Field: ${investmentField.value || '(empty)'}`);
        console.log(`   Expected: ${TEST_CONTACT.investmentCapacity}`);
        if (!matches) allPassed = false;
      } else {
        console.log('❌ Investment Field: NOT FOUND');
        console.log(`   Field ID: ${INVESTMENT_FIELD_ID}`);
        allPassed = false;
      }
    } else {
      console.log('⚠️  Investment Field: Not configured (GHL_CUSTOM_FIELD_INVESTMENT_CAPACITY missing)');
    }
    
    // Check qualification status (auto-determined)
    if (STATUS_FIELD_ID) {
      const statusField = customFields.find(f => f.id === STATUS_FIELD_ID);
      if (statusField) {
        console.log(`✅ Qualification Status: ${statusField.value || '(empty)'}`);
        console.log(`   (Auto-determined based on timeline + investment)`);
      } else {
        console.log('⚠️  Qualification Status: NOT FOUND');
        console.log(`   Field ID: ${STATUS_FIELD_ID}`);
      }
    } else {
      console.log('⚠️  Qualification Status: Not configured (GHL_CUSTOM_FIELD_QUALIFICATION_STATUS missing)');
    }
    
    console.log('\n');
    console.log('📋 All Custom Fields on Contact:');
    customFields.forEach(field => {
      console.log(`   - ${field.id}: ${field.value || '(empty)'}`);
    });
    
    console.log('\n');
    if (allPassed) {
      console.log('🎉 SUCCESS! All qualification data is being saved correctly!');
    } else {
      console.log('⚠️  WARNING: Some qualification data is missing or incorrect.');
      console.log('   Check:');
      console.log('   1. Custom field IDs in .env file');
      console.log('   2. GHL API permissions');
      console.log('   3. Server logs for errors');
    }
    
    console.log('\n');
    console.log('📝 Next Steps:');
    console.log('   1. Check GHL dashboard to verify custom fields manually');
    console.log('   2. Test with a real call to confirm end-to-end');
    console.log('   3. Monitor production logs for any issues');
    
  } catch (error) {
    console.error('❌ Verification failed:', error);
    console.error('Error details:', error.message);
    if (error.stack) {
      console.error('Stack trace:', error.stack);
    }
  }
}

// Run verification
verifyQualificationData();

