/**
 * TEST WITH REAL DATA
 * 
 * This test uses a real contact from GHL to verify the system works end-to-end
 * 
 * Usage: 
 * 1. Set TEST_PHONE in .env to a real phone number from GHL
 * 2. node scripts/test-with-real-data.js
 */

import dotenv from 'dotenv';
import axios from 'axios';
import { getContact } from '../services/ghl/contacts.js';

dotenv.config();

const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL || 'http://localhost:3000';
const TEST_PHONE = process.env.TEST_PHONE;

if (!TEST_PHONE) {
  console.error('❌ TEST_PHONE not set in .env');
  console.log('💡 Set TEST_PHONE to a real phone number from GHL (e.g., +447123456789)');
  process.exit(1);
}

console.log('\n' + '='.repeat(80));
console.log('🧪 TESTING WITH REAL DATA');
console.log('='.repeat(80));
console.log(`📞 Test Phone: ${TEST_PHONE}`);
console.log(`🌐 Webhook URL: ${WEBHOOK_BASE_URL}\n`);

async function testRealContact() {
  console.log('1️⃣ Checking if contact exists in GHL...');
  try {
    const contact = await getContact({ phone: TEST_PHONE });
    if (contact) {
      console.log(`✅ Contact found: ${contact.firstName || ''} ${contact.lastName || ''} (ID: ${contact.id})`);
      return contact;
    } else {
      console.log(`⚠️  Contact not found for ${TEST_PHONE}`);
      console.log('💡 Create a contact in GHL with this phone number first');
      return null;
    }
  } catch (error) {
    console.error('❌ Error checking contact:', error.message);
    return null;
  }
}

async function testCalendarAvailability() {
  console.log('\n2️⃣ Testing calendar availability...');
  try {
    const response = await axios.post(
      `${WEBHOOK_BASE_URL}/webhooks/retell`,
      {
        function_name: 'check_calendar_availability',
        parameters: {
          startDate: 'today',
          endDate: 'friday',
          userTimezone: 'Europe/London'
        },
        from_number: '+12136931521',
        to_number: TEST_PHONE
      },
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 15000
      }
    );
    
    if (response.status === 200 && response.data.result) {
      const result = response.data.result;
      if (result.available && result.count > 0) {
        console.log(`✅ Calendar has ${result.count} available slots`);
        console.log(`   First slot: ${result.slots[0]?.calendarTime || 'N/A'}`);
        return true;
      } else {
        console.log(`⚠️  No slots available: ${result.message || 'No slots found'}`);
        return false;
      }
    } else {
      console.log(`❌ Error: ${JSON.stringify(response.data)}`);
      return false;
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
    return false;
  }
}

async function testGHLWebhook() {
  console.log('\n3️⃣ Testing GHL webhook (outbound call)...');
  try {
    const payload = {
      contact_id: 'test_' + Date.now(),
      customer: {
        number: TEST_PHONE,
        firstName: 'Test',
        lastName: 'User',
        email: 'test@example.com'
      },
      assistantOverrides: {
        variableValues: {
          contact_id: 'test_' + Date.now(),
          first_name: 'Test',
          phone: TEST_PHONE,
          call_type: 'outbound'
        }
      }
    };
    
    const response = await axios.post(
      `${WEBHOOK_BASE_URL}/webhooks/ghl`,
      payload,
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 15000,
        validateStatus: () => true
      }
    );
    
    if (response.status === 200 && response.data.success) {
      console.log(`✅ Outbound call triggered: ${response.data.call_id}`);
      return true;
    } else if (response.status === 400 && response.data.message?.includes('not a valid number')) {
      console.log(`⚠️  Phone number rejected by Retell: ${response.data.message}`);
      console.log('💡 This might be expected - verify phone number is valid and in E.164 format');
      return false;
    } else {
      console.log(`❌ Error: Status ${response.status}, ${JSON.stringify(response.data)}`);
      return false;
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
    return false;
  }
}

async function runTests() {
  const contact = await testRealContact();
  const calendarOk = await testCalendarAvailability();
  const webhookOk = await testGHLWebhook();
  
  console.log('\n' + '='.repeat(80));
  console.log('📊 TEST RESULTS');
  console.log('='.repeat(80));
  console.log(`Contact Found: ${contact ? '✅' : '❌'}`);
  console.log(`Calendar Available: ${calendarOk ? '✅' : '⚠️'}`);
  console.log(`Webhook Working: ${webhookOk ? '✅' : '⚠️'}`);
  console.log('='.repeat(80));
  
  if (contact && calendarOk && webhookOk) {
    console.log('\n🎉 All tests passed! System is working correctly.');
  } else {
    console.log('\n⚠️  Some tests failed. Review issues above.');
  }
}

runTests().catch(error => {
  console.error('\n❌ FATAL ERROR:', error);
  process.exit(1);
});

